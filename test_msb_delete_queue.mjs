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
const extended = section("async function cloudSyncExtendedData(userId)", "function msbMergeAcademicRecords", "eliminación de archivos y datos extendidos");
const fileUidValidation = extended.indexOf("if(!item?.client_uid)throw new Error(\"La eliminación pendiente de archivo no tiene un identificador verificable.\")");
const storageRemoval = extended.indexOf("cloudClient.storage.from('msb-files').remove([storagePath])");
assert.ok(fileUidValidation >= 0 && storageRemoval > fileUidValidation,
  "La identidad de la tombstone debe validarse antes de eliminar el original de Storage");
const recordings = section("async function loadCloudRecordings", '$("uploadExistingAudio").addEventListener', "eliminación de grabaciones de voz");
const recordingStorageRemoval = recordings.indexOf('cloudClient.storage.from("voice-recordings").remove([rec.file_path])');
const recordingMetadataDeletion = recordings.indexOf('cloudClient.from("voice_recordings").delete()');
assert.ok(recordingStorageRemoval >= 0 && recordingMetadataDeletion > recordingStorageRemoval,
  "La eliminación debe retirar primero el objeto de Storage y conservar metadatos si falla");
assert.ok(recordings.includes('.eq("user_id",userId)'),
  "La eliminación de metadatos debe usar el usuario capturado al cargar la lista, no el usuario global actual");
assert.ok(recordings.includes("if(!isCurrent())return"),
  "La eliminación debe detenerse si cambia la cuenta durante la confirmación o las operaciones remotas");
const academic = section("async function cloudSyncAcademicData(userId)", "async function cloudSyncExtendedData(userId)", "eliminación académica");
assert.match(academic, /else throw new Error\(["']La eliminación pendiente de horario no tiene un identificador verificable/,
  "Una tombstone de horario sin ID no debe descartarse silenciosamente");
assert.match(academic, /catch\(e\)\{if\(!isCurrent\(\)\)return;remaining\.push\(item\)\}/,
  "La tombstone de horario inválida debe permanecer en la cola");
assert.match(academic, /if\(remaining\.length\)throw new Error/,
  "La sincronización debe informar las eliminaciones pendientes");
console.log("MSB deletion queue tombstone retention checks: OK");
