import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");

function section(startMarker, endMarker, label) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Debe existir el bloque " + label);
  return html.slice(start, end);
}

const taskDeletes = section(
  "async function cloudProcessDeletions(userId)",
  "function msbNewUid()",
  "de eliminación de tareas"
);
assert.match(taskDeletes, /else throw new Error\(["']La eliminación pendiente no tiene un identificador verificable/,
  "Una tombstone de tarea sin ID no debe descartarse silenciosamente");
assert.match(taskDeletes, /catch\s*\(e\)\s*\{\s*remaining\.push\(item\)/,
  "La tombstone inválida debe permanecer en la cola para revisión/reintento");
assert.match(taskDeletes, /if\(remaining\.length\)throw new Error/,
  "La sincronización debe informar que quedan eliminaciones sin confirmar");

const academic = section(
  "async function cloudSyncAcademicData(userId)",
  "async function cloudSyncExtendedData(userId)",
  "de eliminación académica"
);
assert.match(academic, /else throw new Error\(["']La eliminación pendiente de horario no tiene un identificador verificable/,
  "Una tombstone de horario sin ID no debe descartarse silenciosamente");
assert.match(academic, /catch\(e\)\{if\(!isCurrent\(\)\)return;remaining\.push\(item\)\}/,
  "La tombstone de horario inválida debe permanecer en la cola");
assert.match(academic, /if\(remaining\.length\)throw new Error/,
  "La sincronización académica debe informar eliminaciones pendientes");

console.log("MSB deletion queue invalid-identifier regression checks: OK");
