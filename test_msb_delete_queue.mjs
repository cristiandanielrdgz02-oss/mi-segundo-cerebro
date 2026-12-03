import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
function section(startMarker, endMarker, label) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Debe existir el bloque " + label);
  return html.slice(start, end);
}
const tasks = section("async function cloudProcessDeletions(userId)", "function msbNewUid()", "eliminación de tareas");
assert.match(tasks, /else throw new Error\(["']La eliminación pendiente no tiene un identificador verificable/,
  "Una tombstone de tarea sin ID no debe descartarse silenciosamente");
assert.match(tasks, /catch\s*\(e\)\s*\{\s*if\(!isCurrent\(\)\)return;\s*remaining\.push\(item\)/,
  "La tombstone de tarea inválida debe permanecer en la cola");
const academic = section("async function cloudSyncAcademicData(userId)", "async function cloudSyncExtendedData(userId)", "eliminación académica");
assert.match(academic, /else throw new Error\(["']La eliminación pendiente de horario no tiene un identificador verificable/,
  "Una tombstone de horario sin ID no debe descartarse silenciosamente");
assert.match(academic, /catch\(e\)\{if\(!isCurrent\(\)\)return;remaining\.push\(item\)\}/,
  "La tombstone de horario inválida debe permanecer en la cola");
assert.match(academic, /if\(remaining\.length\)throw new Error/,
  "La sincronización debe informar las eliminaciones pendientes");
const fileDeletes = section("const fileDeletes=readForUser('msb_file_deletions'", "writeForUser('msb_file_deletions'", "eliminación de archivos");
const fileUidValidation = fileDeletes.indexOf('if(!item?.client_uid)throw new Error("La eliminación pendiente de archivo no tiene un identificador verificable.")');
assert.ok(fileUidValidation >= 0 && fileUidValidation < fileDeletes.indexOf("cloudClient.storage.from('msb-files').remove"),
  "Una tombstone de archivo sin client_uid debe rechazarse antes de eliminar el original de Storage");

console.log("MSB deletion queue tombstone retention checks: OK");
