// Ejecuta el código real de sincronización de index.html en dos "dispositivos"
// (dos contextos aislados con su propio almacenamiento local) que comparten una
// nube simulada en memoria. Comprueba el criterio de la Etapa 1 "las eliminaciones
// no reaparecen": lo que se elimina en un dispositivo no vuelve a la nube ni queda
// como copia fantasma en el otro, para tareas, horarios, temarios, exámenes,
// transcripciones y archivos de Biblioteca. También comprueba que la lectura es
// paginada y que una restauración de respaldo sí recrea lo que falta.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const slice = (startMarker, endMarker, label) => {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, "Debe existir " + label);
  return html.slice(start, end);
};
const uidHelper = slice("const getTaskUid = ", "\nconst accountScopedKeys", "getTaskUid");
const syncCore = slice("const readDeletionQueue = ", "\nasync function cloudSyncAll()", "el núcleo de sincronización");
const backupHelpers = slice("function msbBackupRecordKey(", "\nfunction msbValidateBackupPayload(", "la fusión de respaldos");

// ---------- Nube simulada (PostgREST + Storage en memoria) ----------
const PAGE_LIMIT = 3; // límite de filas por respuesta, como max_rows de PostgREST
function makeCloud() {
  const tables = new Map();
  const storage = new Map();
  let nextId = 100;
  const stats = { pagedReads: 0, writes: [] };
  const rowsOf = t => { if (!tables.has(t)) tables.set(t, []); return tables.get(t); };
  const from = table => {
    const st = { op: "select", filters: [], returning: false, single: false, maybe: false, limit: null, range: null, count: false };
    const match = r => st.filters.every(f => f(r));
    const q = {
      select(cols, opts) { if (st.op === "select") st.count = opts?.count === "exact"; else st.returning = true; return q; },
      insert(row) { st.op = "insert"; st.row = row; return q; },
      update(row) { st.op = "update"; st.row = row; return q; },
      upsert(row, opts) { st.op = "upsert"; st.row = row; st.conflict = (opts?.onConflict || "").split(","); return q; },
      delete() { st.op = "delete"; return q; },
      eq(c, v) { st.filters.push(r => String(r[c]) === String(v)); return q; },
      is(c, v) { st.filters.push(r => (r[c] ?? null) === v); return q; },
      not(c, op, v) { st.filters.push(r => (r[c] ?? null) !== v); return q; },
      order() { return q; },
      limit(n) { st.limit = n; return q; },
      range(a, b) { st.range = [a, b]; return q; },
      single() { st.single = true; return q; },
      maybeSingle() { st.maybe = true; return q; },
      then(resolve, reject) { try { resolve(run()); } catch (e) { reject(e); } }
    };
    const out = data => {
      if (st.single) return { data: data?.[0] ?? null, error: data?.length ? null : { message: "no rows" } };
      if (st.maybe) return { data: data?.[0] ?? null, error: null };
      return { data, error: null };
    };
    const run = () => {
      const rows = rowsOf(table);
      if (st.op !== "select") stats.writes.push(st.op + " " + table);
      if (st.op === "select") {
        const all = rows.filter(match);
        let page = all;
        if (st.range) { stats.pagedReads++; page = all.slice(st.range[0], st.range[1] + 1); }
        page = page.slice(0, st.limit ?? PAGE_LIMIT); // la nube nunca devuelve más de PAGE_LIMIT
        return { ...out(page.map(r => ({ ...r }))), count: st.count ? all.length : null };
      }
      if (st.op === "insert") { const r = { id: nextId++, ...st.row }; rows.push(r); return out([{ ...r }]); }
      if (st.op === "update") {
        const hit = rows.filter(match); hit.forEach(r => Object.assign(r, st.row));
        return st.returning ? out(hit.map(r => ({ ...r }))) : { data: null, error: null };
      }
      if (st.op === "upsert") {
        let r = rows.find(x => st.conflict.every(c => String(x[c]) === String(st.row[c])));
        if (r) Object.assign(r, st.row); else { r = { id: nextId++, ...st.row }; rows.push(r); }
        return st.returning ? out([{ ...r }]) : { data: null, error: null };
      }
      if (st.op === "delete") { tables.set(table, rows.filter(r => !match(r))); return { data: null, error: null }; }
      throw new Error("op " + st.op);
    };
    return q;
  };
  const bucket = () => ({
    upload: async (path, blob) => { storage.set(path, blob); return { error: null }; },
    remove: async paths => { paths.forEach(p => storage.delete(p)); return { error: null }; },
    createSignedUrl: async path => storage.has(path) ? { data: { signedUrl: "mem://" + path }, error: null } : { data: null, error: { message: "not found" } }
  });
  return { from, storage: { from: bucket }, tables, rowsOf, files: storage, stats };
}

// ---------- Dispositivo: contexto aislado con almacenamiento propio ----------
function makeDevice(cloud, userId = "user-A") {
  const local = new Map();      // localStorage por cuenta
  const idb = new Map();        // originales en IndexedDB
  const ctx = {
    console, JSON, Map, Set, Promise, String, Number, Date, Math, Array, Object, Boolean, Error,
    crypto: { randomUUID: (() => { let n = 0; return () => userId + "-uid-" + (++n) + "-" + Math.random().toString(16).slice(2, 8); })() },
    cloudUser: { id: userId },
    msbAccountContextGeneration: 1,
    applyingCloudChanges: false,
    tasks: [], classes: [], topics: [], quizzes: [],
    cloudClient: cloud,
    readForUser: (key, fallback) => JSON.parse(JSON.stringify(local.has(key) ? local.get(key) : fallback)),
    writeForUser: (key, value) => { local.set(key, JSON.parse(JSON.stringify(value))); },
    renderTasks() {}, renderClasses() {}, renderTopics() {}, renderQuizList() {}, renderMSBLibrary() {},
    classKind: c => c.type || c.modality || "Por confirmar",
    getMSBOriginal: async id => idb.get(id) || null,
    saveMSBOriginal: async (file, meta) => { idb.set(meta.id, { id: meta.id, blob: file.blob, owner: meta.owner || null }); return true; },
    deleteMSBOriginal: async id => { idb.delete(id); return true; },
    fetch: async url => ({ ok: true, status: 200, blob: async () => cloud.files.get(String(url).replace("mem://", "")) }),
    File: function (parts, name) { this.blob = parts[0]; this.name = name; },
    FileReader: function () {}
  };
  vm.createContext(ctx);
  vm.runInContext(uidHelper + "\n" + syncCore + "\n" + backupHelpers, ctx, { filename: "index.html#sync-core" });
  const sync = () => vm.runInContext(`(async () => {
    const uid = cloudUser.id;
    await cloudProcessDeletions(uid);
    const snapshot = readForUser("msb_tasks", [], uid).map(t => ({ ...t }));
    await cloudUploadTasks(uid, snapshot);
    await cloudDownloadTasks(uid, snapshot);
    await cloudSyncAcademicData(uid);
    await cloudSyncExtendedData(uid);
  })()`, ctx);
  return { ctx, local, idb, sync, get: k => ctx.readForUser(k, []), set: (k, v) => ctx.writeForUser(k, v), userId };
}

const cloud = makeCloud();
const A = makeDevice(cloud);
const B = makeDevice(cloud);

// 1. El dispositivo A crea datos de todos los módulos y sincroniza.
A.set("msb_tasks", [1, 2, 3, 4].map(n => ({ id: "t" + n, client_uid: "task-" + n, name: "Tarea " + n, subject: "Historia", date: "2026-12-1" + n, type: "Tarea", done: false })));
A.set("msb_classes", [{ id: "c1", client_uid: "class-1", name: "Química", day: "Lunes", start: "07:00", end: "08:00", type: "Presencial" },
                      { id: "c2", client_uid: "class-2", name: "Física", day: "Martes", start: "09:00", end: "10:00", type: "Virtual" }]);
A.set("msb_topics", [{ id: "p1", client_uid: "topic-1", subject: "Química", topic: "Enlaces", progress: 10 },
                     { id: "p2", client_uid: "topic-2", subject: "Física", topic: "Ondas", progress: 0 }]);
A.set("msb_quizzes", [{ id: "quiz-1", client_uid: "quiz-1", title: "Parcial 1", questions: [] }, { id: "quiz-2", client_uid: "quiz-2", title: "Parcial 2", questions: [] }]);
A.set("msb_voice_transcripts", [{ client_uid: "voice-1", text: "Nota uno" }, { client_uid: "voice-2", text: "Nota dos" }]);
A.set("msb_file_library", [{ id: "doc-1", client_uid: "doc-1", name: "guia.pdf", size: 3 }, { id: "doc-2", client_uid: "doc-2", name: "apuntes.pdf", size: 3 }]);
A.idb.set("doc-1", { id: "doc-1", blob: { size: 3, tag: "pdf1" }, owner: "user-A" });
A.idb.set("doc-2", { id: "doc-2", blob: { size: 3, tag: "pdf2" }, owner: "user-A" });
await A.sync();
assert.equal(cloud.rowsOf("tasks").length, 4, "Las cuatro tareas deben subir a la nube");
assert.ok(A.get("msb_tasks").every(t => t.cloudId), "Tras sincronizar, cada tarea conoce su id remoto");
assert.ok(cloud.stats.pagedReads > 0, "Las descargas deben ser paginadas");

// 2. El dispositivo B descarga todo (4 tareas > límite de 3 filas por respuesta).
await B.sync();
assert.equal(B.get("msb_tasks").length, 4, "La paginación debe traer todas las tareas aunque superen el límite por respuesta");
assert.equal(B.get("msb_classes").length, 2);
assert.equal(B.get("msb_topics").length, 2);
assert.equal(B.get("msb_quizzes").length, 2);
assert.equal(B.get("msb_voice_transcripts").length, 2);
assert.equal(B.get("msb_file_library").length, 2);
assert.equal(B.idb.get("doc-1")?.blob?.tag, "pdf1", "B debe guardar el original descargado");
assert.ok(B.get("msb_quizzes").every(q => q.cloudSynced) && B.get("msb_file_library").every(d => d.cloudSynced),
  "Los registros confirmados en la nube deben quedar marcados como sincronizados");

// 3. A elimina con la interfaz (tombstones) y sincroniza; B todavía conserva su copia.
const taskToDelete = A.get("msb_tasks").find(t => t.client_uid === "task-1");
A.set("msb_task_deletions", [{ cloudId: taskToDelete.cloudId, client_uid: "task-1" }]);
A.set("msb_tasks", A.get("msb_tasks").filter(t => t.client_uid !== "task-1"));
const classToDelete = A.get("msb_classes").find(c => c.client_uid === "class-1");
A.set("msb_class_deletions", [{ cloudId: classToDelete.cloudId, client_uid: "class-1" }]);
A.set("msb_classes", A.get("msb_classes").filter(c => c.client_uid !== "class-1"));
A.set("msb_quiz_deletions", [{ client_uid: "quiz-1" }]);
A.set("msb_quizzes", A.get("msb_quizzes").filter(q => q.client_uid !== "quiz-1"));
A.set("msb_file_deletions", [{ client_uid: "doc-1", storage_path: A.get("msb_file_library").find(d => d.client_uid === "doc-1").storage_path }]);
A.set("msb_file_library", A.get("msb_file_library").filter(d => d.client_uid !== "doc-1"));
await A.sync();
// Temarios y transcripciones no tienen botón de eliminar; simulamos su borrado en la nube
// (p. ej. desde otro cliente) para cubrir también esos módulos.
cloud.tables.set("study_topics", cloud.rowsOf("study_topics").filter(r => r.client_uid !== "topic-1"));
cloud.tables.set("msb_voice_transcripts", cloud.rowsOf("msb_voice_transcripts").filter(r => r.client_uid !== "voice-1"));
assert.equal(cloud.rowsOf("tasks").length, 3);
assert.ok(!cloud.files.has("user-A/doc-1/guia.pdf"), "El original eliminado debe salir del Storage");

// 4. B edita localmente una de las tareas eliminadas (caso más difícil: cambio pendiente)
//    y sincroniza. La eliminación gana: nada reaparece en la nube ni en B.
const bTasks = B.get("msb_tasks").map(t => t.client_uid === "task-1" ? { ...t, done: true } : t);
B.set("msb_tasks", bTasks);
await B.sync();
const cloudUids = t => cloud.rowsOf(t).map(r => r.client_uid).sort();
assert.deepEqual(cloudUids("tasks"), ["task-2", "task-3", "task-4"], "B no debe recrear en la nube la tarea eliminada en A");
assert.deepEqual(cloudUids("class_schedule"), ["class-2"], "B no debe recrear el horario eliminado en A");
assert.deepEqual(cloudUids("study_topics"), ["topic-2"], "B no debe recrear el temario eliminado");
assert.deepEqual(cloudUids("msb_quizzes"), ["quiz-2"], "B no debe recrear el examen eliminado en A");
assert.deepEqual(cloudUids("msb_voice_transcripts"), ["voice-2"], "B no debe recrear la transcripción eliminada");
assert.deepEqual(cloudUids("msb_files"), ["doc-2"], "B no debe recrear el archivo quitado en A");
assert.deepEqual(B.get("msb_tasks").map(t => t.client_uid).sort(), ["task-2", "task-3", "task-4"], "B no debe conservar tareas fantasma");
assert.deepEqual(B.get("msb_classes").map(c => c.client_uid), ["class-2"]);
assert.deepEqual(B.get("msb_topics").map(t => t.client_uid), ["topic-2"]);
assert.deepEqual(B.get("msb_quizzes").map(q => q.client_uid), ["quiz-2"]);
assert.deepEqual(B.get("msb_voice_transcripts").map(v => v.client_uid), ["voice-2"]);
assert.deepEqual(B.get("msb_file_library").map(d => d.client_uid), ["doc-2"]);
assert.equal(B.idb.has("doc-1"), false, "B debe liberar la copia local del original quitado en A");
assert.equal(B.idb.get("doc-2")?.blob?.tag, "pdf2", "Los originales vigentes deben conservarse");

// 5. Lo creado sin conexión en B (nunca estuvo en la nube) sí se sube.
B.set("msb_tasks", [...B.get("msb_tasks"), { id: "t-new", client_uid: "task-new", name: "Nueva offline", subject: "Historia", date: "", type: "Tarea", done: false }]);
B.set("msb_classes", [...B.get("msb_classes"), { id: "c-new", client_uid: "class-new", name: "Arte", day: "Viernes", start: "11:00", end: "12:00", type: "Presencial" }]);
await B.sync();
assert.ok(cloudUids("tasks").includes("task-new"), "Una tarea nueva creada sin conexión debe subirse");
assert.ok(cloudUids("class_schedule").includes("class-new"), "Un horario nuevo debe subirse");

// 6. A, que no tenía las novedades, las recibe y no pierde nada.
await A.sync();
assert.deepEqual(A.get("msb_tasks").map(t => t.client_uid).sort(), ["task-2", "task-3", "task-4", "task-new"]);
assert.deepEqual(A.get("msb_classes").map(c => c.client_uid).sort(), ["class-2", "class-new"]);
assert.deepEqual(A.get("msb_topics").map(t => t.client_uid), ["topic-2"], "A también debe retirar el temario eliminado en la nube");

// 6b. Sin cambios, una sincronización no escribe nada (evita el bucle de eventos
//     Realtime y la reescritura de todas las filas). Una edición escribe una sola fila.
for (const d of [A, B]) await d.sync();
cloud.stats.writes.length = 0;
await A.sync();
await B.sync();
assert.deepEqual(cloud.stats.writes, [], "Una sincronización sin cambios no debe escribir en la nube");
A.set("msb_classes", A.get("msb_classes").map(c => c.client_uid === "class-2" ? { ...c, start: "09:30" } : c));
await A.sync();
assert.deepEqual(cloud.stats.writes, ["update class_schedule"], "Una edición debe escribir exactamente una fila");
cloud.stats.writes.length = 0;
await B.sync();
assert.equal(B.get("msb_classes").find(c => c.client_uid === "class-2").start, "09:30", "El otro dispositivo recibe la edición");
assert.deepEqual(cloud.stats.writes, [], "Recibir una edición no debe provocar escrituras de vuelta");

// 7. Restaurar un respaldo antiguo SÍ recrea lo que falta (no se confunde con una eliminación remota).
const oldBackupTask = { ...taskToDelete };
assert.ok(oldBackupTask.cloudId, "El respaldo antiguo conserva el id remoto de la tarea");
const restored = vm.runInContext("msbMergeBackupRecords", A.ctx)(A.get("msb_tasks"), [oldBackupTask].map(vm.runInContext("msbDetachBackupRecordFromCloud", A.ctx)));
assert.equal(restored.find(t => t.client_uid === "task-1").cloudId, undefined, "La restauración debe quitar el id remoto antiguo");
A.set("msb_tasks", restored);
await A.sync();
assert.ok(cloudUids("tasks").includes("task-1"), "La tarea restaurada desde respaldo debe volver a la nube");
await B.sync();
assert.ok(B.get("msb_tasks").some(t => t.client_uid === "task-1"), "La restauración debe llegar al otro dispositivo");

// 8. Una lista remota incompleta nunca provoca eliminaciones locales.
{
  const C = makeDevice(cloud);
  await C.sync();
  const before = C.get("msb_tasks").length;
  const realFrom = cloud.from;
  cloud.from = table => { const q = realFrom(table); if (table !== "tasks") return q;
    const realThen = q.then; q.then = (res, rej) => realThen.call(q, r => res(r.count ? { ...r, count: r.count + 5 } : r), rej); return q; };
  await assert.rejects(() => vm.runInContext("cloudDownloadTasks(cloudUser.id)", C.ctx), /incompleta/, "Debe rechazar una lista truncada");
  cloud.from = realFrom;
  assert.equal(C.get("msb_tasks").length, before, "Con una lista truncada no debe borrar nada localmente");
}

console.log("MSB cross-device deletions: OK (tareas, horarios, temarios, exámenes, transcripciones y Biblioteca; paginación; respaldo; lista incompleta)");
