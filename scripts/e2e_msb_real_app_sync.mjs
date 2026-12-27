// E2E de la APLICACIÓN REAL (index.html publicado en dist/) en Chromium contra un
// Supabase LOCAL y desechable (Auth + PostgREST + Realtime + Storage).
//
// Nunca toca producción:
//   - index.html se sirve con SUPABASE_URL y la clave publicable reemplazadas por
//     las del Supabase local (se exige un único reemplazo y que no quede supabase.co);
//   - toda petición a un host que no sea 127.0.0.1/localhost se bloquea y se
//     registra (supabase-js se sirve desde node_modules y Turnstile con un stub,
//     porque el captcha está desactivado en el Supabase local);
//   - los service workers están bloqueados para no cachear la versión de prueba.
//
// Escenarios (Etapa 1):
//   1. Misma cuenta en dos dispositivos: alta, edición y horario llegan en vivo.
//   2. Pérdida de red, cambios simultáneos y reconexión sin pérdida.
//   3. Eliminaciones (tarea y horario) que no reaparecen, incluida la edición sin
//      conexión de un registro eliminado en el otro dispositivo.
//   4. Dos cuentas independientes: aislamiento en UI, Realtime y API (RLS).
//   5. Cambio de cuenta en el mismo navegador sin mezclar datos.
//   6. Persistencia tras recargar.
//
// Variables: MSB_E2E_SUPABASE_URL, MSB_E2E_ANON_KEY, MSB_E2E_SERVICE_ROLE_KEY,
// MSB_E2E_DIST (por defecto ./dist), MSB_E2E_SUPABASE_UMD (bundle UMD de supabase-js).
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { chromium } = require("playwright");
const { createClient } = require("@supabase/supabase-js");

const env = name => { const v = process.env[name]; if (!v) throw new Error("Falta " + name); return v; };
const SUPABASE_URL = env("MSB_E2E_SUPABASE_URL").replace(/\/$/, "");
const ANON_KEY = env("MSB_E2E_ANON_KEY");
const SERVICE_KEY = env("MSB_E2E_SERVICE_ROLE_KEY");
const DIST = path.resolve(process.env.MSB_E2E_DIST || "dist");
const UMD = path.resolve(process.env.MSB_E2E_SUPABASE_UMD || require.resolve("@supabase/supabase-js").replace(/dist[\\/].*$/, "dist/umd/supabase.js"));
assert.match(SUPABASE_URL, /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/, "El E2E solo puede usar un Supabase local");

const results = [];
const latencies = {};
const log = (...a) => console.log("[e2e]", ...a);
const step = async (name, fn) => {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); log("PASS", name, (Date.now() - t) + "ms"); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t, error: e.message }); log("FAIL", name, e.message); throw e; }
};
async function waitFor(fn, { timeout = 20000, interval = 200, label = "condición" } = {}) {
  const start = Date.now(); let last;
  while (Date.now() - start < timeout) {
    try { last = await fn(); if (last) return { value: last, ms: Date.now() - start }; } catch (e) { last = e; }
    await new Promise(r => setTimeout(r, interval));
  }
  throw new Error("Tiempo agotado esperando " + label + (last instanceof Error ? ": " + last.message : ""));
}

// ---------- App servida con configuración local ----------
const PROD_URL = "https://wgkduvgciqzbvsvwxbvo.supabase.co";
let html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const urlDecl = /const SUPABASE_URL = "[^"]+";/g, keyDecl = /const SUPABASE_PUBLISHABLE_KEY = "[^"]+";/g;
assert.equal((html.match(urlDecl) || []).length, 1, "Debe existir una sola declaración de SUPABASE_URL");
assert.equal((html.match(keyDecl) || []).length, 1, "Debe existir una sola declaración de la clave publicable");
html = html.replace(urlDecl, `const SUPABASE_URL = ${JSON.stringify(SUPABASE_URL)};`)
           .replace(keyDecl, `const SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(ANON_KEY)};`);
assert.ok(!html.includes(PROD_URL) && !/[a-z0-9]{20}\.supabase\.co/.test(html), "La app de prueba no debe contener la URL de producción");
// La CSP publicada (dist/_headers) se aplica tal cual, cambiando solo el origen de
// Supabase de producción por el local, para probar la app real con la política activa.
const headerBlock = fs.readFileSync(path.join(DIST, "_headers"), "utf8").split(/\n(?=\S)/).find(b => b.startsWith("/*")) || "";
const cspLine = headerBlock.split("\n").find(l => /^\s+Content-Security-Policy:/.test(l));
assert.ok(cspLine, "dist/_headers debe publicar Content-Security-Policy");
const localOrigin = new URL(SUPABASE_URL);
const CSP = cspLine.replace(/^\s+Content-Security-Policy:\s*/, "")
  .replaceAll("wss://wgkduvgciqzbvsvwxbvo.supabase.co", "ws://" + localOrigin.host)
  .replaceAll(PROD_URL, localOrigin.origin)
  .replace(/;\s*upgrade-insecure-requests/, "");
assert.ok(!CSP.includes("supabase.co"), "La CSP de prueba no debe apuntar a producción");
const mime = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/" || p === "/index.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": CSP }); return res.end(html); }
  const file = path.join(DIST, path.normalize(p).replace(/^(\.\.[\/\\])+/, ""));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const APP = "http://127.0.0.1:" + server.address().port + "/";

// ---------- Cuentas sintéticas en el Supabase local ----------
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const stamp = Date.now();
const users = {};
for (const who of ["alice", "bob"]) {
  const email = `msb-e2e-${who}-${stamp}@example.test`, password = "E2e!" + Math.random().toString(36).slice(2) + "Aa9";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: who === "alice" ? "Alice Prueba" : "Bob Prueba" } });
  if (error) throw error;
  users[who] = { id: data.user.id, email, password };
}
const dbRows = async (table, userId) => {
  const { data, error } = await admin.from(table).select("*").eq("user_id", userId);
  if (error) throw error; return data;
};

// ---------- Navegador ----------
const UMD_SOURCE = fs.readFileSync(UMD, "utf8");
// La página exige integridad (SRI) al cargar supabase-js: el bundle local servido en su
// lugar debe ser byte a byte la versión fijada, o el navegador lo rechazará.
{
  const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const m = html.match(/supabase-js@[\d.]+\/dist\/umd\/supabase\.js" integrity="(sha384-[^"]+)"/);
  assert.ok(m, "index.html debe cargar supabase-js fijado con integridad SRI");
  const { createHash } = await import("node:crypto");
  const local = "sha384-" + createHash("sha384").update(fs.readFileSync(UMD)).digest("base64");
  assert.equal(local, m[1], "El bundle UMD local no coincide con la versión fijada en index.html");
}
const TURNSTILE_STUB = `window.turnstile={_w:{},_n:0,
 render(el,o){const id=++this._n;this._w[id]=o;setTimeout(()=>o.callback('e2e-local-token'),10);return id;},
 reset(id){const o=this._w[id];if(o)setTimeout(()=>o.callback('e2e-local-token'),10);},
 remove(){},getResponse(){return 'e2e-local-token'}};`;
const blockedHosts = new Map();
const pageErrors = [];
const cspViolations = [];
// Micrófono simulado de Chromium (tono sintético) para probar la grabación de voz real.
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
async function device(label, options = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 900 }, locale: "es-HN", ...options });
  await context.route("**/*", route => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1" || u.hostname === "localhost") return route.continue();
    if (u.hostname === "cdn.jsdelivr.net" && u.pathname.startsWith("/npm/@supabase/supabase-js")) return route.fulfill({ status: 200, contentType: "text/javascript", body: UMD_SOURCE });
    if (u.hostname === "challenges.cloudflare.com" && u.pathname.startsWith("/turnstile/")) return route.fulfill({ status: 200, contentType: "text/javascript", body: TURNSTILE_STUB });
    blockedHosts.set(u.hostname, (blockedHosts.get(u.hostname) || 0) + 1);
    return route.abort("blockedbyclient");
  });
  const page = await context.newPage();
  page.on("pageerror", e => pageErrors.push(label + ": " + e.message));
  page.on("console", m => { if (/Content Security Policy/i.test(m.text())) cspViolations.push(label + ": " + m.text().replace(/([?&](?:apikey|access_token|token)=)[^&'"\s]+/gi, "$1[REDACTED]").replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[REDACTED_JWT]").slice(0, 240)); });
  const writes = [];
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/rest/v1/") && ["POST", "PATCH", "DELETE"].includes(r.method())) writes.push({ at: Date.now(), method: r.method(), path: u.pathname });
  });
  page.on("dialog", d => d.dismiss());
  return { label, context, page, writes };
}
const ev = (d, fn, arg) => d.page.evaluate(fn, arg);
const localTasks = d => ev(d, () => (typeof tasks !== "undefined" ? tasks : []).map(t => ({ uid: t.client_uid, name: t.name, done: !!t.done, cloudId: t.cloudId || null })));
const localClasses = d => ev(d, () => (typeof classes !== "undefined" ? classes : []).map(c => ({ uid: c.client_uid, name: c.name, day: c.day, cloudId: c.cloudId || null })));
const uiTaskNames = d => d.page.$$eval("#taskList .task .taskname", els => els.map(e => e.textContent.trim()));
const syncIdle = d => ev(d, () => !cloudSyncBusy && !cloudTaskRefreshBusy && !cloudSyncTimer && !(msbReadSyncState(cloudUser?.id)?.pending));
const realtimeJoined = d => ev(d, () => taskRealtimeChannel?.state === "joined");
async function tab(d, name) { await d.page.click(`button[data-tab="${name}"]`); }
async function confirmDialog(d) {
  await d.page.waitForSelector("#msbActionDialog.open", { timeout: 5000 });
  await d.page.click("#msbActionAccept");
}
async function dismissWelcome(d) {
  const open = await d.page.$("#msbWelcome.open");
  if (open) await d.page.click("#msbWelcomeSkip");
}
async function signIn(d, who) {
  const u = users[who];
  await d.page.goto(APP, { waitUntil: "domcontentloaded" });
  if (!(await d.page.isVisible("#cloudEmail"))) await d.page.click("#authChooseLogin");
  await d.page.fill("#cloudEmail", u.email);
  await d.page.fill("#cloudPassword", u.password);
  await d.page.click("#cloudSignIn");
  await d.page.waitForSelector("body.authenticated", { timeout: 30000 });
  await waitFor(() => ev(d, () => cloudUser?.id), { label: "sesión de " + who });
  assert.equal(await ev(d, () => cloudUser.id), u.id, "La sesión debe corresponder a " + who);
  await d.page.waitForTimeout(500);
  await dismissWelcome(d);
  await waitFor(() => realtimeJoined(d), { label: "Realtime SUBSCRIBED en " + d.label, timeout: 30000 });
  await waitFor(() => syncIdle(d), { label: "sincronización inicial en " + d.label, timeout: 30000 });
}
async function signOut(d) {
  await dismissWelcome(d);
  await tab(d, "account");
  await d.page.click("#cloudSignOut");
  await d.page.waitForFunction(() => !document.body.classList.contains("authenticated"), null, { timeout: 15000 });
}
async function addTask(d, name) {
  await tab(d, "tasks");
  await d.page.fill("#taskName", name);
  await d.page.fill("#taskSubject", "Historia");
  await d.page.click("#addTask");
}
async function taskRow(d, name) {
  await tab(d, "tasks");
  return d.page.locator("#taskList .task", { has: d.page.locator(".taskname", { hasText: name }) });
}
async function toggleTask(d, name) { const row = await taskRow(d, name); await row.locator("input[type=checkbox]:not(.task-select)").click(); }
async function deleteTask(d, name) { const row = await taskRow(d, name); await row.locator("button.danger").click(); await confirmDialog(d); }
async function addClass(d, name, day) {
  await tab(d, "agenda");
  await d.page.fill("#className", name);
  await d.page.check(`input[name="classDays"][value="${day}"]`);
  await d.page.fill("#classStart", "08:00");
  await d.page.fill("#classEnd", "09:00");
  await d.page.click("#addClass");
}
async function deleteClass(d, name) {
  await tab(d, "agenda");
  const card = d.page.locator("#classList .card", { has: d.page.locator("strong", { hasText: name }) });
  await card.locator("button.danger", { hasText: "Eliminar materia" }).click();
  await confirmDialog(d);
}

let exitCode = 0;
try {
  const A1 = await device("alice-dispositivo-1");
  const A2 = await device("alice-dispositivo-2");
  const B1 = await device("bob-dispositivo-1");

  await step("Inicio de sesión real (Turnstile local, Auth, perfil, Realtime) en dos dispositivos de la misma cuenta", async () => {
    await signIn(A1, "alice");
    await signIn(A2, "alice");
  });

  await step("Alta de tarea en el dispositivo 1 aparece en vivo en el dispositivo 2 (sin recargar)", async () => {
    const t0 = Date.now();
    await addTask(A1, "E2E tarea 1");
    await waitFor(async () => (await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E tarea 1"), { label: "tarea en la nube" });
    latencies.alta_hasta_nube_ms = Date.now() - t0;
    await tab(A2, "tasks");
    await waitFor(async () => (await uiTaskNames(A2)).includes("E2E tarea 1"), { label: "tarea en el dispositivo 2" });
    latencies.alta_hasta_otro_dispositivo_ms = Date.now() - t0;
  });

  await step("Edición (completar) en el dispositivo 2 aparece en vivo en el dispositivo 1", async () => {
    const t0 = Date.now();
    await toggleTask(A2, "E2E tarea 1");
    await waitFor(async () => (await localTasks(A1)).find(t => t.name === "E2E tarea 1")?.done === true, { label: "estado completado en el dispositivo 1" });
    latencies.edicion_hasta_otro_dispositivo_ms = Date.now() - t0;
    assert.equal((await dbRows("tasks", users.alice.id)).find(r => r.title === "E2E tarea 1").status, "completada");
  });

  await step("Horario creado en el dispositivo 1 aparece en vivo en el dispositivo 2", async () => {
    const t0 = Date.now();
    await addClass(A1, "Química E2E", "Lunes");
    await waitFor(async () => (await localClasses(A2)).some(c => c.name === "Química E2E"), { label: "horario en el dispositivo 2", timeout: 30000 });
    latencies.horario_hasta_otro_dispositivo_ms = Date.now() - t0;
  });

  await step("Sin conexión: cambios en ambos dispositivos y reconexión sin pérdida", async () => {
    await addTask(A1, "E2E a eliminar");
    await waitFor(async () => (await localTasks(A2)).some(t => t.name === "E2E a eliminar" && t.cloudId), { label: "tarea a eliminar en el dispositivo 2" });
    await waitFor(() => syncIdle(A2), { label: "dispositivo 2 en reposo" });
    await A2.context.setOffline(true);
    await addTask(A2, "E2E creada sin conexión");
    await toggleTask(A2, "E2E a eliminar"); // edición sin conexión de un registro que el otro dispositivo eliminará
    await addTask(A1, "E2E simultánea en línea");
    await waitFor(async () => (await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E simultánea en línea"), { label: "tarea simultánea en la nube" });
    assert.ok(!(await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E creada sin conexión"), "Sin conexión no debe haber subido nada");
    assert.ok((await uiTaskNames(A2)).includes("E2E creada sin conexión"), "La tarea creada sin conexión debe verse localmente");
  });

  await step("Eliminación en el dispositivo 1 mientras el 2 está sin conexión con una edición pendiente", async () => {
    await deleteTask(A1, "E2E a eliminar");
    await waitFor(async () => !(await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E a eliminar"), { label: "eliminación en la nube" });
    await deleteClass(A1, "Química E2E");
    await waitFor(async () => !(await dbRows("class_schedule", users.alice.id)).length, { label: "eliminación del horario en la nube" });
    assert.ok((await localClasses(A2)).some(c => c.name === "Química E2E"), "El dispositivo 2 (sin conexión) aún conserva su copia del horario");
  });

  await step("Reconexión: lo creado sin conexión sube, lo eliminado no reaparece y ambos convergen", async () => {
    const t0 = Date.now();
    await A2.context.setOffline(false);
    await A2.page.evaluate(() => window.dispatchEvent(new Event("online")));
    await waitFor(async () => (await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E creada sin conexión"), { label: "subida tras reconectar", timeout: 30000 });
    latencies.reconexion_hasta_nube_ms = Date.now() - t0;
    await waitFor(() => syncIdle(A2), { label: "dispositivo 2 en reposo tras reconectar", timeout: 30000 });
    const cloudTitles = (await dbRows("tasks", users.alice.id)).map(r => r.title).sort();
    assert.deepEqual(cloudTitles, ["E2E creada sin conexión", "E2E simultánea en línea", "E2E tarea 1"], "La nube no debe resucitar la tarea eliminada ni perder cambios");
    assert.equal((await dbRows("class_schedule", users.alice.id)).length, 0, "El horario eliminado no debe reaparecer en la nube");
    await waitFor(async () => !(await localTasks(A2)).some(t => t.name === "E2E a eliminar"), { label: "retirada de la tarea eliminada en el dispositivo 2" });
    await waitFor(async () => !(await localClasses(A2)).some(c => c.name === "Química E2E"), { label: "retirada del horario eliminado en el dispositivo 2" });
    await waitFor(async () => (await localTasks(A1)).some(t => t.name === "E2E creada sin conexión"), { label: "tarea offline en el dispositivo 1", timeout: 40000 });
    latencies.reconexion_hasta_otro_dispositivo_ms = Date.now() - t0;
    const n1 = (await localTasks(A1)).map(t => t.name).sort(), n2 = (await localTasks(A2)).map(t => t.name).sort();
    assert.deepEqual(n1, cloudTitles, "El dispositivo 1 debe coincidir con la nube");
    assert.deepEqual(n2, cloudTitles, "El dispositivo 2 debe coincidir con la nube");
  });

  await step("Eliminación con ambos dispositivos en línea se propaga sin acción del usuario", async () => {
    const t0 = Date.now();
    await deleteTask(A2, "E2E simultánea en línea");
    await waitFor(async () => !(await localTasks(A1)).some(t => t.name === "E2E simultánea en línea"), { label: "eliminación en el dispositivo 1", timeout: 45000 });
    latencies.eliminacion_hasta_otro_dispositivo_ms = Date.now() - t0;
    assert.ok(!(await dbRows("tasks", users.alice.id)).some(r => r.title === "E2E simultánea en línea"));
  });

  await step("Eliminar el ÚLTIMO horario se propaga en vivo (aviso privado de eliminaciones)", async () => {
    // Sin el aviso privado, ningún otro registro de horario cambia y Postgres Changes
    // no entrega DELETE: el otro dispositivo solo lo vería en la sincronización periódica (~30 s).
    await addClass(A1, "Física E2E", "Martes");
    await waitFor(async () => (await localClasses(A2)).some(c => c.name === "Física E2E" && c.cloudId), { label: "horario en el dispositivo 2", timeout: 30000 });
    await waitFor(() => syncIdle(A2), { label: "dispositivo 2 en reposo" });
    const t0 = Date.now();
    await deleteClass(A1, "Física E2E");
    await waitFor(async () => !(await localClasses(A2)).some(c => c.name === "Física E2E"), { label: "eliminación del último horario en el dispositivo 2", timeout: 45000 });
    latencies.eliminacion_ultimo_horario_hasta_otro_dispositivo_ms = Date.now() - t0;
    assert.ok(latencies.eliminacion_ultimo_horario_hasta_otro_dispositivo_ms < 10000,
      "La eliminación debe llegar en vivo (< 10 s), no esperar a la sincronización periódica: " + latencies.eliminacion_ultimo_horario_hasta_otro_dispositivo_ms + " ms");
  });

  await step("Segunda cuenta independiente: aislamiento en interfaz, Realtime y API (RLS)", async () => {
    await signIn(B1, "bob");
    assert.deepEqual(await localTasks(B1), [], "Bob no debe ver datos de Alice");
    await addTask(B1, "E2E secreto de Bob");
    await waitFor(async () => (await dbRows("tasks", users.bob.id)).some(r => r.title === "E2E secreto de Bob"), { label: "tarea de Bob en la nube" });
    await A1.page.waitForTimeout(3000);
    for (const d of [A1, A2]) {
      assert.ok(!(await localTasks(d)).some(t => t.name === "E2E secreto de Bob"), "Alice no debe recibir datos de Bob en " + d.label);
      assert.ok(!(await uiTaskNames(d)).includes("E2E secreto de Bob"));
    }
    const api = await ev(B1, async ({ aliceId }) => {
      const own = await cloudClient.from("tasks").select("user_id");
      const forged = await cloudClient.from("tasks").insert({ user_id: aliceId, title: "forjada", client_uid: crypto.randomUUID() });
      const aliceTask = await cloudClient.from("tasks").select("id").eq("user_id", aliceId);
      return { ownUsers: [...new Set((own.data || []).map(r => r.user_id))], forgedError: !!forged.error, aliceVisible: (aliceTask.data || []).length };
    }, { aliceId: users.alice.id });
    assert.deepEqual(api.ownUsers, [users.bob.id], "La API solo debe devolver filas propias");
    assert.equal(api.forgedError, true, "RLS debe rechazar escribir en nombre de otra cuenta");
    assert.equal(api.aliceVisible, 0, "Bob no debe poder leer tareas de Alice");
    const aliceTaskId = (await dbRows("tasks", users.alice.id))[0].id;
    const tamper = await ev(B1, async id => {
      const u = await cloudClient.from("tasks").update({ title: "alterada" }).eq("id", id).select("id");
      const d = await cloudClient.from("tasks").delete().eq("id", id).select("id");
      return { updated: (u.data || []).length, deleted: (d.data || []).length };
    }, aliceTaskId);
    assert.deepEqual(tamper, { updated: 0, deleted: 0 }, "Bob no debe poder modificar ni borrar datos de Alice");
    // Bob intenta escuchar el tema privado de avisos de Alice: debe ser rechazado y no recibir nada.
    await ev(B1, aliceId => {
      window.__spy = { status: [], messages: 0 };
      window.__spyChannel = cloudClient.channel("msb-user:" + aliceId, { config: { private: true } })
        .on("broadcast", { event: "change" }, () => { window.__spy.messages++; })
        .subscribe(status => window.__spy.status.push(status));
    }, users.alice.id);
    await B1.page.waitForTimeout(3000);
    await addTask(A1, "E2E señal privada de Alice");
    await waitFor(async () => (await localTasks(A2)).some(t => t.name === "E2E señal privada de Alice"), { label: "aviso propio de Alice" });
    await B1.page.waitForTimeout(2000);
    const spy = await ev(B1, () => window.__spy);
    assert.equal(spy.messages, 0, "Bob no debe recibir avisos del tema privado de Alice");
    assert.ok(!spy.status.includes("SUBSCRIBED"), "Realtime Authorization debe rechazar el tema privado ajeno: " + spy.status.join(","));
    await ev(B1, () => cloudClient.removeChannel(window.__spyChannel));
    assert.ok((await dbRows("tasks", users.alice.id)).every(r => r.title !== "alterada"));
    assert.ok(!(await dbRows("tasks", users.alice.id)).some(r => r.title === "forjada"));
  });

  await step("Cambio de cuenta en el mismo navegador no mezcla datos", async () => {
    const aliceBefore = (await dbRows("tasks", users.alice.id)).map(r => r.title).sort();
    await signOut(A2);
    assert.deepEqual(await localTasks(A2), [], "Tras cerrar sesión no deben quedar datos visibles");
    await signIn(A2, "bob");
    assert.deepEqual((await localTasks(A2)).map(t => t.name), ["E2E secreto de Bob"], "Bob solo ve sus datos en un navegador usado por Alice");
    await A2.page.waitForTimeout(2000);
    assert.deepEqual((await dbRows("tasks", users.bob.id)).map(r => r.title), ["E2E secreto de Bob"], "La sesión de Bob no debe subir datos locales de Alice");
    assert.deepEqual((await dbRows("tasks", users.alice.id)).map(r => r.title).sort(), aliceBefore, "Los datos de Alice no deben cambiar");
    await signOut(A2);
    await signIn(A2, "alice");
    assert.deepEqual((await localTasks(A2)).map(t => t.name).sort(), aliceBefore, "Alice recupera sus datos al volver");
  });

  await step("Persistencia tras recargar la aplicación", async () => {
    const before = (await localTasks(A1)).map(t => t.name).sort();
    await A1.page.reload({ waitUntil: "domcontentloaded" });
    await A1.page.waitForSelector("body.authenticated", { timeout: 30000 });
    await waitFor(() => realtimeJoined(A1), { label: "Realtime tras recargar" });
    await waitFor(() => syncIdle(A1), { label: "sincronización tras recargar" });
    assert.deepEqual((await localTasks(A1)).map(t => t.name).sort(), before);
  });

  await step("En reposo no hay bucle de sincronización (sin escrituras sin acción del usuario)", async () => {
    // Si cada sincronización reescribe filas sin cambios y esos eventos disparan otra
    // sincronización (también en el propio dispositivo), se crea un bucle de escrituras.
    for (const d of [A1, A2]) await waitFor(() => syncIdle(d), { label: "reposo en " + d.label, timeout: 30000 });
    await A1.page.waitForTimeout(3000);
    const since = Date.now();
    await A1.page.waitForTimeout(20000);
    const quiet = {};
    for (const d of [A1, A2]) quiet[d.label] = d.writes.filter(w => w.at >= since).map(w => w.method + " " + w.path);
    latencies.escrituras_en_20s_de_reposo = Object.fromEntries(Object.entries(quiet).map(([k, v]) => [k, v.length]));
    for (const [label, list] of Object.entries(quiet)) {
      assert.equal(list.length, 0, label + " escribió " + list.length + " veces sin acción del usuario: " + JSON.stringify(list.slice(0, 8)));
    }
  });

  await step("Grabación de voz: se guarda en Storage privado con bitrate de voz y su registro", async () => {
    const before = (await dbRows("voice_recordings", users.alice.id)).length;
    await A1.context.grantPermissions(["microphone"]);
    await tab(A1, "voice");
    await A1.page.click("#recordStart");
    await waitFor(() => ev(A1, () => typeof recorder !== "undefined" && recorder?.state === "recording"), { label: "grabación iniciada" });
    const bitrate = await ev(A1, () => recorder.audioBitsPerSecond);
    await A1.page.waitForTimeout(10000);
    await A1.page.click("#recordStop");
    const { value: rows } = await waitFor(async () => { const r = await dbRows("voice_recordings", users.alice.id); return r.length > before && r; }, { timeout: 40000, label: "registro de la grabación" });
    const row = rows.find(r => r.file_path.startsWith(users.alice.id + "/"));
    assert.ok(row, "La grabación debe guardarse en la carpeta del propio usuario");
    const folder = row.file_path.split("/")[0], name = row.file_path.split("/").slice(1).join("/");
    const { data: list, error } = await admin.storage.from("voice-recordings").list(folder, { search: name });
    if (error) throw error;
    const size = list.find(f => f.name === name)?.metadata?.size;
    assert.ok(size > 0, "El objeto de audio debe existir en Storage");
    const kbps = Math.round(size * 8 / Math.max(1, row.duration_seconds) / 1000);
    latencies.grabacion_voz = { bitrate_solicitado: bitrate, segundos: row.duration_seconds, bytes: size, kbps_medidos: kbps };
    assert.ok(kbps <= 48, "La grabación debe usar bitrate de voz (≤48 kbps), midió " + kbps + " kbps");
    const { error: foreignErr } = await ev(A1, async (bobId) => {
      const { error } = await cloudClient.storage.from("voice-recordings").upload(bobId + "/forjada.webm", new Blob([new Uint8Array(16)], { type: "audio/webm" }), { contentType: "audio/webm" });
      return { error: error ? String(error.message || error) : null };
    }, users.bob.id);
    assert.ok(foreignErr, "Un usuario no puede escribir en la carpeta de voz de otro");
  });

  await step("Bienvenida guiada: solo tras el primer inicio de sesión, accesible con teclado, con dos primeras acciones útiles y repetible desde Ayuda (móvil)", async () => {
    const email = `msb-e2e-carol-${stamp}@example.test`, password = "E2e!" + Math.random().toString(36).slice(2) + "Aa9";
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Carol Prueba" } });
    if (error) throw error;
    const M = await device("Móvil nuevo", { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    try {
      await M.page.goto(APP, { waitUntil: "domcontentloaded" });
      await M.page.waitForSelector("#authChooseRegister", { state: "visible", timeout: 15000 });
      assert.ok(await M.page.isHidden("#msbWelcome"), "La bienvenida no debe verse antes de iniciar sesión");
      assert.ok(await M.page.isHidden("#msbHelpFab"), "La ayuda no debe verse antes de iniciar sesión");
      await M.page.click("#authChooseLogin");
      await M.page.fill("#cloudEmail", email);
      await M.page.fill("#cloudPassword", password);
      await M.page.click("#cloudSignIn");
      await M.page.waitForSelector("body.authenticated", { timeout: 30000 });
      await M.page.waitForSelector("#msbWelcome.open", { state: "visible", timeout: 10000 });
      const guide = await M.page.locator("#msbWelcome").innerText();
      for (const s of ["Pendientes", "Agenda", "Estudio", "Memoria de voz", "Captur", "Tu primer paso"]) assert.ok(guide.includes(s), "La bienvenida debe incluir «" + s + "»");
      const fit = await ev(M, () => ({ sw: document.documentElement.scrollWidth, w: innerWidth, h: Math.min(...[...document.querySelectorAll("#msbWelcome button")].map(b => b.getBoundingClientRect().height)) }));
      assert.ok(fit.sw <= fit.w + 1, "La bienvenida desborda en móvil");
      assert.ok(fit.h >= 44, "Los botones de la bienvenida deben medir al menos 44 px (" + fit.h + ")");
      // Accesibilidad: el foco entra en el diálogo, Tab no sale de él y el foco del teclado es visible.
      await waitFor(() => ev(M, () => document.activeElement?.id === "msbWelcomeTitle"), { label: "foco en el título de la bienvenida", timeout: 3000 });
      const names = await ev(M, () => [...document.querySelectorAll("#msbWelcome button")].map(b => (b.getAttribute("aria-label") || b.innerText).trim()));
      assert.ok(names.every(n => n.length >= 5), "Todos los botones de la bienvenida tienen nombre accesible: " + JSON.stringify(names));
      const visited = new Set();
      for (let i = 0; i < 8; i++) {
        await M.page.keyboard.press("Tab");
        const f = await ev(M, () => { const a = document.activeElement; const cs = getComputedStyle(a); return { id: a.id, inside: !!a.closest("#msbWelcome"), outline: parseFloat(cs.outlineWidth) || 0, style: cs.outlineStyle }; });
        assert.ok(f.inside, "Tab no debe sacar el foco de la bienvenida (paso " + (i + 1) + ": " + f.id + ")");
        assert.ok(f.outline >= 2 && f.style !== "none", "El foco del teclado debe verse en #" + f.id);
        visited.add(f.id);
      }
      for (const id of ["msbWelcomeFirstTask", "msbWelcomeFirstClass", "msbWelcomeSkip", "msbWelcomeStart"]) assert.ok(visited.has(id), "Tab debe recorrer #" + id);
      await M.page.click("#msbWelcomeFirstTask");
      assert.ok(await M.page.isHidden("#msbWelcome"), "La primera acción debe cerrar la guía");
      await waitFor(() => ev(M, () => document.getElementById("tasks").classList.contains("active") && document.activeElement?.id === "taskName"), { label: "sección de pendientes con el campo enfocado", timeout: 5000 });
      await M.page.click("#msbHelpFab");
      await M.page.waitForSelector("#msbHelp.open", { state: "visible" });
      await M.page.click("#msbReplayWelcome");
      await M.page.waitForSelector("#msbWelcome.open", { state: "visible" });
      assert.ok(await M.page.isHidden("#msbHelp"), "Al volver a ver la bienvenida se cierra la ayuda");
      await waitFor(() => ev(M, () => document.activeElement?.id === "msbWelcomeTitle"), { label: "foco en la bienvenida al reabrirla", timeout: 3000 });
      await M.page.click("#msbWelcomeSkip");
      assert.ok(await M.page.isHidden("#msbWelcome"), "«Saltar» debe cerrar la guía");
      assert.equal(await ev(M, () => document.activeElement?.id), "msbHelpFab", "Al cerrar, el foco vuelve al botón de Ayuda y no queda detrás del overlay");
      // Escape cierra la ayuda y devuelve el foco.
      await M.page.click("#msbHelpFab");
      await M.page.waitForSelector("#msbHelp.open", { state: "visible" });
      await waitFor(() => ev(M, () => document.activeElement?.id === "msbHelpTitle"), { label: "foco en la ayuda", timeout: 3000 });
      await M.page.keyboard.press("Escape");
      assert.ok(await M.page.isHidden("#msbHelp"), "Escape debe cerrar la ayuda");
      assert.equal(await ev(M, () => document.activeElement?.id), "msbHelpFab", "Tras Escape, el foco vuelve al botón de Ayuda");
      // Segunda primera acción: «Añadir una clase a mi agenda».
      await M.page.click("#msbHelpFab");
      await M.page.waitForSelector("#msbHelp.open", { state: "visible" });
      await M.page.click("#msbReplayWelcome");
      await M.page.waitForSelector("#msbWelcome.open", { state: "visible" });
      await M.page.click("#msbWelcomeFirstClass");
      assert.ok(await M.page.isHidden("#msbWelcome"), "«Añadir una clase a mi agenda» debe cerrar la guía");
      await waitFor(() => ev(M, () => document.getElementById("agenda").classList.contains("active") && document.activeElement?.id === "className"), { label: "sección Agenda con #className enfocado", timeout: 5000 });
      assert.equal(await ev(M, () => document.querySelector('nav button[data-tab="agenda"]')?.classList.contains("active")), true, "La pestaña Agenda queda marcada como activa");
      await M.page.reload({ waitUntil: "domcontentloaded" });
      await M.page.waitForSelector("body.authenticated", { timeout: 30000 });
      await M.page.waitForTimeout(1500);
      assert.ok(await M.page.isHidden("#msbWelcome"), "La bienvenida no debe reaparecer sola en cada inicio");
    } finally {
      await M.context.close();
      await admin.auth.admin.deleteUser(data.user.id);
    }
  });

  await step("La política CSP publicada no bloqueó ningún recurso de la app", async () => {
    assert.equal(cspViolations.length, 0, "Violaciones CSP: " + JSON.stringify(cspViolations.slice(0, 10)));
  });

  await step("Ninguna petición salió hacia producción", async () => {
    for (const host of blockedHosts.keys()) {
      assert.ok(!/supabase\.co$/.test(host), "Se intentó contactar Supabase de producción: " + host);
    }
  });
} catch (e) {
  exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  server.close();
  for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id).catch(() => {});
  console.log("\n=== MSB E2E aplicación real: resumen ===");
  for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.name + " (" + r.ms + " ms)" + (r.error ? " → " + r.error : ""));
  console.log("Latencias medidas (ms):", JSON.stringify(latencies));
  console.log("Hosts externos bloqueados:", JSON.stringify(Object.fromEntries(blockedHosts)));
  if (pageErrors.length) console.log("Errores de página:", JSON.stringify(pageErrors.slice(0, 20)));
  if (cspViolations.length) console.log("Violaciones CSP:", JSON.stringify(cspViolations.slice(0, 20)));
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "## MSB E2E aplicación real\n\n| Escenario | Resultado | ms |\n|---|---|---|\n" +
      results.map(r => `| ${r.name} | ${r.ok ? "✅" : "❌ " + (r.error || "")} | ${r.ms} |`).join("\n") +
      "\n\n**Latencias (ms):** `" + JSON.stringify(latencies) + "`\n");
  }
  process.exit(exitCode || (results.every(r => r.ok) ? 0 : 1));
}
