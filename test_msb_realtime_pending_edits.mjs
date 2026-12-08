// Ejecuta el código real de index.html (cloudDownloadTasks + cloudRefreshTasksOnly)
// con un cliente Supabase simulado para comprobar que una actualización ligera
// disparada por Realtime nunca sobrescribe ediciones locales aún no subidas.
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

const hasLightRefresh = html.includes("async function cloudRefreshTasksOnly()");
if (!hasLightRefresh) {
  console.log("MSB Realtime pending-edit protection: SKIPPED (no lightweight task refresh in this build)");
  process.exit(0);
}

const syncStateHelpers = slice("const msbSyncStateKey = ", "async function ensureCloudProfile(", "el estado de sincronización pendiente");
const pagingHelper = slice("async function msbSelectAllRows(", "\n// Actualiza una fila", "la lectura paginada");
const cloudKeyHelpers = slice("const msbWasCloudSynced = ", "\n// Lee todas las filas", "las huellas de contenido sincronizado");
const download = slice("async function cloudDownloadTasks(", "\nasync function cloudSyncExtendedData(", "la descarga de tareas");
const refresh = slice("async function cloudRefreshTasksOnly()", "\nwindow.addEventListener(\"online\"", "la actualización ligera de tareas");

function makeContext({ remoteRows, localTasks, pending, timerArmed = false }) {
  const store = new Map();
  const events = [];
  const ctx = {
    console, JSON, Map, Set, Promise, String, Number, Date,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    setTimeout: (fn) => { events.push("timer"); return 1; },
    clearTimeout: () => {},
    cloudUser: { id: "user-A" },
    msbAccountContextGeneration: 1,
    cloudSyncBusy: false,
    cloudTaskRefreshBusy: false,
    cloudTaskRefreshQueued: false,
    cloudSyncQueued: false,
    cloudSyncTimer: timerArmed ? 99 : null,
    applyingCloudChanges: false,
    tasks: [],
    db: { msb_tasks: JSON.parse(JSON.stringify(localTasks)) },
    readForUser: (key, fallback) => JSON.parse(JSON.stringify(ctx.db[key] ?? fallback)),
    writeForUser: (key, value) => { ctx.db[key] = JSON.parse(JSON.stringify(value)); },
    isTaskTombstoned: () => false,
    getTaskUid: t => t.client_uid,
    cloudRestoreTaskEvidence: async () => {},
    renderTasks: () => {},
    cloudStatus: (...a) => events.push(["status", ...a]),
    cloudMessage: m => events.push(["message", m]),
    scheduleCloudSync: d => events.push(["fullSync", d]),
    cloudSyncAll: () => events.push(["fullSyncNow"]),
    cloudClient: {
      from(table) {
        const rows = table === "tasks" ? remoteRows : [{ id: "s1", name: "Historia" }];
        const q = { select: () => q, eq: () => q, order: () => q, range: () => q, then: (res) => res({ data: rows, error: null, count: rows.length }) };
        return q;
      }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(syncStateHelpers + "\n" + cloudKeyHelpers + "\n" + pagingHelper + "\n" + download + "\n" + refresh, ctx, { filename: "index.html#realtime-pending" });
  if (pending) vm.runInContext("msbMarkSyncPending('user-A')", ctx);
  return { ctx, events };
}

const remoteRows = [{ id: 10, client_uid: "uid-1", subject_id: "s1", title: "Ensayo", description: "", task_type: "Tarea", due_at: "2026-12-10T00:00:00Z", status: "pendiente" }];
const localEdited = [{ id: "cloud-10", cloudId: 10, client_uid: "uid-1", name: "Ensayo", subject: "Historia", date: "2026-12-10", type: "Tarea", done: true, evidenceName: "", evidence: null }];

// 1. Edición local pendiente de subir (tarea marcada como completada en este dispositivo).
{
  const { ctx, events } = makeContext({ remoteRows, localTasks: localEdited, pending: true });
  await vm.runInContext("cloudRefreshTasksOnly()", ctx);
  assert.equal(ctx.db.msb_tasks[0].done, true, "La actualización ligera no debe revertir una edición local pendiente de subir");
  assert.ok(events.some(e => Array.isArray(e) && (e[0] === "fullSync" || e[0] === "fullSyncNow")),
    "Con cambios locales pendientes debe delegar en la sincronización completa (sube antes de descargar)");
}

// 2. Sincronización completa programada (temporizador armado) también cuenta como pendiente.
{
  const { ctx } = makeContext({ remoteRows, localTasks: localEdited, pending: false, timerArmed: true });
  await vm.runInContext("cloudRefreshTasksOnly()", ctx);
  assert.equal(ctx.db.msb_tasks[0].done, true, "Con una sincronización completa en espera no debe sobrescribir el estado local");
}

// 3. Sin cambios pendientes: la ruta ligera sí aplica el cambio remoto.
{
  const { ctx } = makeContext({ remoteRows, localTasks: localEdited, pending: false });
  const ok = await vm.runInContext("cloudRefreshTasksOnly()", ctx);
  assert.equal(ok, true, "Sin cambios locales pendientes la actualización ligera debe completarse");
  assert.equal(ctx.db.msb_tasks[0].done, false, "Sin cambios locales pendientes debe aplicar el estado remoto");
}

// 4. El temporizador de sincronización completa se libera al dispararse; si no,
//    la guarda anterior bloquearía para siempre la ruta ligera.
const schedule = slice("function scheduleCloudSync(", "\nfunction scheduleCloudTaskRefresh(", "la programación de sincronización");
assert.match(schedule, /cloudSyncTimer = setTimeout\(\(\) => \{\s*cloudSyncTimer = null;/, "El temporizador debe liberarse al ejecutarse");

// 5. Guardar originales en Biblioteca debe esperar también a la ruta ligera; de lo
//    contrario cloudSyncAll() devuelve false y se muestra un fallo falso al usuario.
const waits = html.match(/msbRunCloudSyncWhenIdle\(\{isBusy:\(\)=>[^,]+,/g) || [];
assert.equal(waits.length, 2, "Deben existir las dos esperas de Biblioteca");
for (const w of waits) assert.match(w, /cloudSyncBusy\|\|cloudTaskRefreshBusy/, "La espera debe considerar la actualización ligera de tareas");

console.log("MSB Realtime pending-edit protection: OK");
