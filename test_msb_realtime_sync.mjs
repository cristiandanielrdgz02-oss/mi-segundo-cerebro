import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const functionBlock = (startMarker, endMarker, label) => {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Debe existir " + label);
  return html.slice(start, end);
};

const refresh = functionBlock("async function cloudRefreshTasksOnly()", "\nwindow.addEventListener(\"online\"", "la actualización ligera de tareas");
assert.match(refresh, /const userId = cloudUser\?\.id/, "Debe capturar la cuenta al iniciar");
assert.match(refresh, /msbAccountContextGeneration/, "Debe invalidar resultados si cambia el contexto de cuenta");
assert.match(refresh, /cloudDownloadTasks\(userId, snapshot\)/, "Debe descargar y reconciliar tareas sin recorrer los demás módulos");
assert.doesNotMatch(refresh, /cloudUploadTasks|cloudSyncAcademicData|cloudSyncExtendedData|loadCloudRecordings/, "La ruta ligera no debe subir ni sincronizar otros módulos");
assert.match(refresh, /cloudSyncBusy \|\| cloudTaskRefreshBusy/, "Debe evitar solaparse con otra sincronización");
assert.match(refresh, /cloudTaskRefreshQueued = true/, "Debe encolar cambios si hay otra sincronización activa");
assert.match(refresh, /scheduleCloudSync\(1000\)/, "Debe recurrir a sincronización completa si falla la ruta ligera");
assert.match(refresh, /finally/, "Debe liberar el bloqueo incluso si falla la descarga");

const realtime = functionBlock("function setupTaskRealtime()", "const $=id=>", "la suscripción Realtime");
assert.match(realtime, /table: "tasks"[\s\S]*?onTaskChange/, "Los cambios de tareas deben usar la ruta ligera");
assert.match(realtime, /table: "class_schedule"[\s\S]*?onOtherDataChange/, "Los horarios deben conservar la sincronización completa");
assert.match(realtime, /filter: "user_id=eq\." \+ subscribedUserId/, "Cada suscripción debe quedar limitada al UUID de la sesión");
assert.match(realtime, /status === "SUBSCRIBED"/, "Debe reconciliar tras conectar o reconectar");
assert.match(realtime, /CHANNEL_ERROR[\s\S]*TIMED_OUT[\s\S]*CLOSED/, "Debe registrar estados de error del canal");
assert.doesNotMatch(realtime, /setTimeout\(\(\) => \{[\s\S]*setupTaskRealtime/, "No debe duplicar los reintentos nativos de Supabase Realtime");

const sync = functionBlock("async function cloudSyncAll()", "\nfunction scheduleCloudSync", "la sincronización completa");
assert.match(sync, /if \(cloudTaskRefreshBusy\)/, "La sincronización completa debe esperar a la ruta ligera");
assert.match(sync, /else if \(cloudTaskRefreshQueued\)/, "Debe ejecutar cambios recibidos durante la sincronización después de liberar el bloqueo");

console.log("MSB lightweight Realtime task refresh and reconnect checks: OK");
