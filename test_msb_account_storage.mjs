import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const app = fs.readFileSync(new URL("./js/msb-app.js", import.meta.url), "utf8");
const start = app.indexOf("const accountScopedKeys = new Set(");
const endMarker = "const readDeletionQueue";
const end = app.indexOf(endMarker, start);
assert.ok(start >= 0 && end > start, "Deben existir los helpers de almacenamiento aislado por cuenta");
const helpers = app.slice(start, end);

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    snapshot() { return Object.fromEntries(values); }
  };
}

const storage = makeStorage();
const api = vm.runInNewContext(`(() => {
  const localStorage = storage;
  ${helpers}
  return { accountScopedKeys, localStorageKeyForUser, readForUser, writeForUser };
})()`, { storage });

assert.equal(api.localStorageKeyForUser("msb_tasks", "user-A"), "msb_tasks::user-A");
assert.equal(api.localStorageKeyForUser("msb_tasks", "user-B"), "msb_tasks::user-B");
assert.equal(api.localStorageKeyForUser("msb_theme", "user-A"), "msb_theme", "Las preferencias globales no deben cambiar de clave");

api.writeForUser("msb_tasks", [{ client_uid: "task-A", title: "Cuenta A" }], "user-A");
api.writeForUser("msb_tasks", [{ client_uid: "task-B", title: "Cuenta B" }], "user-B");
assert.equal(api.readForUser("msb_tasks", [], "user-A")[0].client_uid, "task-A");
assert.equal(api.readForUser("msb_tasks", [], "user-B")[0].client_uid, "task-B");
assert.deepEqual(Array.from(api.readForUser("msb_tasks", [], null)), [], "Una sesión cerrada no debe leer tareas privadas");
api.writeForUser("msb_tasks", [{ client_uid: "anonymous" }], null);
assert.deepEqual(Array.from(api.readForUser("msb_tasks", [], "user-A"), x => x.client_uid), ["task-A"], "Una escritura sin sesión no debe contaminar la cuenta A");
assert.deepEqual(Array.from(api.readForUser("msb_tasks", [], "user-B"), x => x.client_uid), ["task-B"], "Una escritura sin sesión no debe contaminar la cuenta B");

const snapshot = storage.snapshot();
assert.ok(snapshot["msb_tasks::user-A"]);
assert.ok(snapshot["msb_tasks::user-B"]);
assert.equal(snapshot.msb_tasks, undefined, "No debe existir una lista compartida de tareas para cuentas autenticadas");

const refresh = app.slice(app.indexOf("async function cloudRefreshSession()"), app.indexOf("// SINCRONIZACIÓN SEGURA POR CUENTA."));
assert.ok(refresh.includes("msbAccountContextGeneration++"), "Cada cambio de cuenta debe invalidar operaciones asíncronas previas");
assert.ok(refresh.includes("msbClearAccountTransientState()"), "El cambio de cuenta debe limpiar estado transitorio visible");
assert.ok(refresh.includes("tasks = [];"), "Al cerrar sesión, la lista privada en memoria debe vaciarse");
assert.ok(refresh.includes("clearTimeout(cloudSyncTimer)"), "El cambio de usuario debe cancelar la sincronización programada");

console.log("MSB account-scoped storage and session-boundary checks: OK");
