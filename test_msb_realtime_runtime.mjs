import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const start = html.indexOf("function scheduleCloudTaskRefresh(");
const end = html.indexOf("\nconst $=id=>", start);
assert.ok(start >= 0 && end > start, "Debe existir el bloque ejecutable de sincronización Realtime");
const source = html.slice(start, end);

let nextTimer = 1;
const timers = new Map();
const setTimeoutFake = (fn, delay = 0) => {
  const id = nextTimer++;
  timers.set(id, { fn, delay: Number(delay) || 0 });
  return id;
};
const clearTimeoutFake = id => timers.delete(id);
const runTimers = async () => {
  let rounds = 0;
  while (timers.size) {
    assert.ok(++rounds <= 10, "Los temporizadores no deben crear un bucle infinito");
    const batch = [...timers.entries()].sort((a, b) => a[1].delay - b[1].delay);
    timers.clear();
    for (const [, timer] of batch) {
      timer.fn();
      await Promise.resolve();
      await Promise.resolve();
    }
  }
};

const channels = [];
const listeners = {};
const syncCalls = [];
const downloads = [];
let downloadImpl = async () => {};
let cloudUser = { id: "user-A" };
let msbAccountContextGeneration = 1;
let cloudSyncBusy = false;
let cloudTaskRefreshBusy = false;
let cloudTaskRefreshQueued = false;
let cloudSyncQueued = false;
let cloudTaskRefreshTimer = null;
let taskRealtimeChannel = null;
let accountChangeChannel = null;
let taskRealtimeGeneration = 0;
let cloudClient = {
  realtime: { setAuth: () => Promise.resolve() },
  channel(name, options) {
    const channel = {
      name, options, registrations: [], statusCallback: null, removed: false,
      on(type, config, callback) { this.registrations.push({ type, config, callback }); return this; },
      subscribe(callback) { this.statusCallback = callback; return this; }
    };
    channels.push(channel);
    return channel;
  },
  removeChannel(channel) { channel.removed = true; return Promise.resolve("ok"); }
};
const context = {
  console, Promise, Map, JSON,
  setTimeout: setTimeoutFake, clearTimeout: clearTimeoutFake,
  window: { addEventListener(type, callback) { listeners["window:" + type] = callback; } },
  document: { addEventListener(type, callback) { listeners["document:" + type] = callback; }, visibilityState: "visible" },
  cloudUser, cloudClient,
  get msbAccountContextGeneration() { return msbAccountContextGeneration; },
  get cloudSyncBusy() { return cloudSyncBusy; },
  set cloudSyncBusy(v) { cloudSyncBusy = v; },
  get cloudTaskRefreshBusy() { return cloudTaskRefreshBusy; },
  set cloudTaskRefreshBusy(v) { cloudTaskRefreshBusy = v; },
  get cloudTaskRefreshQueued() { return cloudTaskRefreshQueued; },
  set cloudTaskRefreshQueued(v) { cloudTaskRefreshQueued = v; },
  get cloudSyncQueued() { return cloudSyncQueued; },
  set cloudSyncQueued(v) { cloudSyncQueued = v; },
  get cloudTaskRefreshTimer() { return cloudTaskRefreshTimer; },
  set cloudTaskRefreshTimer(v) { cloudTaskRefreshTimer = v; },
  get taskRealtimeChannel() { return taskRealtimeChannel; },
  set taskRealtimeChannel(v) { taskRealtimeChannel = v; },
  get accountChangeChannel() { return accountChangeChannel; },
  set accountChangeChannel(v) { accountChangeChannel = v; },
  // Réplica de msbRemoveRealtimeChannels (definida fuera del bloque extraído).
  msbRemoveRealtimeChannels() {
    const list = [taskRealtimeChannel, accountChangeChannel].filter(Boolean);
    taskRealtimeChannel = null; accountChangeChannel = null;
    return Promise.all(list.map(c => cloudClient.removeChannel(c)));
  },
  get taskRealtimeGeneration() { return taskRealtimeGeneration; },
  set taskRealtimeGeneration(v) { taskRealtimeGeneration = v; },
  // Estado estable: sin sincronización completa programada ni cambios locales pendientes.
  cloudSyncTimer: null,
  msbReadSyncState: () => null,
  readForUser: () => [{ id: "local-task", client_uid: "uid-1" }],
  cloudDownloadTasks: async (...args) => { downloads.push(args); return downloadImpl(...args); },
  cloudSyncAll: () => { syncCalls.push("full"); },
  scheduleCloudSync: delay => { syncCalls.push(delay); },
  cloudStatus: (...args) => { syncCalls.push(["status", ...args]); },
  cloudMessage: message => { syncCalls.push(["message", message]); },
  applyingCloudChanges: false
};
vm.createContext(context);
vm.runInContext(source, context, { filename: "index.html#realtime-runtime" });

const channelA = () => channels.filter(c => c.name.startsWith("msb-data-")).at(-1);
const privateChannel = () => channels.filter(c => c.name.startsWith("msb-user:")).at(-1);
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
context.setupTaskRealtime();
await flush();
assert.equal(channels.length, 2, "Debe crear el canal de Postgres Changes y el aviso privado");
assert.equal(privateChannel().name, "msb-user:user-A", "El aviso privado debe usar el tema de la propia cuenta");
assert.equal(privateChannel().options?.config?.private, true, "El aviso de cambios debe ser un canal privado (Realtime Authorization)");
assert.deepEqual(privateChannel().registrations.map(r => [r.type, r.config.event]), [["broadcast", "change"]]);
assert.equal(channelA().registrations.length, 6, "Debe registrar seis tablas");
for (const entry of channelA().registrations) {
  assert.equal(entry.type, "postgres_changes");
  assert.equal(entry.config.filter, "user_id=eq.user-A", "Cada tabla debe filtrar por la cuenta actual");
}
const taskListenerA = channelA().registrations.find(x => x.config.table === "tasks").callback;
const otherListenerA = channelA().registrations.find(x => x.config.table === "class_schedule").callback;
channelA().statusCallback("SUBSCRIBED");
assert.ok(syncCalls.includes(250), "SUBSCRIBED debe programar reconciliación");

syncCalls.length = 0;
taskListenerA();
await runTimers();
assert.equal(downloads.length, 1, "Un cambio remoto de tareas debe ejecutar una descarga");
assert.deepEqual(syncCalls.filter(x => x === "full"), [], "El evento tasks no debe disparar sincronización completa");
otherListenerA();
assert.ok(syncCalls.includes(500), "Los otros módulos deben conservar sincronización completa");


let resolveFirst;
downloadImpl = () => new Promise(resolve => { resolveFirst = resolve; });
taskListenerA();
await runTimers();
assert.equal(downloads.length, 2, "Debe iniciar la primera descarga concurrente");
taskListenerA();
await runTimers();
assert.equal(cloudTaskRefreshQueued, true, "Los eventos durante una descarga deben quedar en cola");
resolveFirst();
downloadImpl = async () => {};
await new Promise(resolve => setImmediate(resolve));
await runTimers();
for (let i = 0; i < 5 && cloudTaskRefreshBusy; i++) {
  await new Promise(resolve => setImmediate(resolve));
}
assert.equal(downloads.length, 3, "La cola debe producir una segunda reconciliación tras liberar el bloqueo");
assert.equal(cloudTaskRefreshBusy, false, "La reconciliación encolada debe liberar el bloqueo");

// Aviso privado: una ELIMINACIÓN de tarea en otro dispositivo refresca tareas; otros módulos, sincronización completa.
const privateA = privateChannel();
const downloadsBeforePrivate = downloads.length;
syncCalls.length = 0;
privateA.registrations[0].callback({ event: "change", payload: { table: "tasks", op: "DELETE" } });
await runTimers();
assert.equal(downloads.length, downloadsBeforePrivate + 1, "Una eliminación remota de tareas debe refrescar la lista");
privateA.registrations[0].callback({ event: "change", payload: { table: "class_schedule", op: "DELETE" } });
assert.ok(syncCalls.includes(500), "Una eliminación remota de horario debe disparar sincronización completa");
await runTimers();
syncCalls.length = 0;
const oldChannel = channelA();
const oldPrivate = privateChannel();
cloudUser = { id: "user-B" };
msbAccountContextGeneration++;
context.cloudUser = cloudUser;
context.setupTaskRealtime();
await flush();
const newChannel = channelA();
assert.equal(oldChannel.removed, true, "Al cambiar de cuenta debe retirarse el canal anterior");
assert.equal(oldPrivate.removed, true, "Al cambiar de cuenta debe retirarse el aviso privado anterior");
assert.equal(privateChannel().name, "msb-user:user-B", "La nueva cuenta solo escucha su propio tema privado");
const callsBeforeStalePrivate = syncCalls.length;
oldPrivate.registrations[0].callback({ event: "change", payload: { table: "tasks", op: "DELETE" } });
await runTimers();
assert.equal(syncCalls.length, callsBeforeStalePrivate, "Los avisos privados de la cuenta anterior deben ignorarse");
assert.equal(newChannel.registrations[0].config.filter, "user_id=eq.user-B");
const callsBeforeStale = syncCalls.length;
oldChannel.statusCallback("SUBSCRIBED");
oldChannel.registrations.find(x => x.config.table === "tasks").callback();
await runTimers();
assert.equal(syncCalls.length, callsBeforeStale, "Los callbacks de la cuenta anterior deben ignorarse");

downloadImpl = async () => { throw new Error("simulated read failure"); };
newChannel.registrations.find(x => x.config.table === "tasks").callback();
await runTimers();
await new Promise(resolve => setImmediate(resolve));
assert.ok(syncCalls.includes(1000), "Si falla la ruta ligera debe programar sincronización completa de respaldo");
assert.ok(syncCalls.some(x => Array.isArray(x) && x[0] === "message"), "El fallo debe informar al usuario");

const channelsBeforeOnline = channels.length;
listeners["window:online"]();
await flush();
assert.equal(channels.length, channelsBeforeOnline + 2, "Al recuperar red debe restablecer ambas suscripciones");
assert.ok(syncCalls.includes(250), "Al recuperar red debe programar reconciliación");

console.log("MSB Realtime runtime behavior: PASS (filters, private account-change channel incl. deletions, lightweight refresh, queue, account switch, stale callbacks, fallback, online recovery)");
