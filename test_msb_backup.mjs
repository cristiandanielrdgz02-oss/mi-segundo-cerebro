import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
function declaration(name) {
  const start = html.indexOf("function " + name + "(");
  const end = html.indexOf("\n}", start);
  assert.ok(start >= 0 && end > start, "Debe existir " + name);
  return html.slice(start, end + 2);
}
const source = [
  declaration("msbBackupRecordKey"),
  declaration("msbMergeBackupRecords"),
  declaration("msbValidateBackupPayload"),
  declaration("msbBackupPendingOriginalCount")
].join("\n");
const api = vm.runInNewContext("(() => { " + source + "; return { msbMergeBackupRecords, msbValidateBackupPayload, msbBackupPendingOriginalCount }; })()");
const keys = ["msb_tasks", "msb_classes", "msb_topics", "msb_quizzes", "msb_voice_transcripts", "msb_file_library", "msb_task_deletions"];

{
  const current = [
    { client_uid: "task-1", name: "Tarea actualizada" },
    { client_uid: "task-2", name: "Tarea existente" }
  ];
  const imported = [
    { client_uid: "task-1", name: "Versión antigua del respaldo" },
    { client_uid: "task-3", name: "Tarea recuperada" },
    { client_uid: "task-3", name: "Duplicado del mismo respaldo" }
  ];
  const merged = api.msbMergeBackupRecords(current, imported);
  assert.equal(merged.length, 3, "Debe añadir solo los registros que falten");
  assert.equal(merged[0].name, "Tarea actualizada", "Restaurar no debe sobrescribir los datos actuales");
  assert.equal(merged[2].name, "Tarea recuperada", "Debe añadir la primera copia de un registro ausente");
}

{
  const current = [{ client_uid: "task-delete-1" }];
  const imported = [{ client_uid: "task-delete-2" }];
  const merged = api.msbMergeBackupRecords(current, imported);
  assert.deepEqual(Array.from(merged, x => x.client_uid), ["task-delete-1", "task-delete-2"], "Debe conservar y combinar colas de borrado");
}

{
  const valid = {
    format: "msb-backup",
    version: 1,
    userId: "user-A",
    data: Object.fromEntries(keys.map(key => [key, []]))
  };
  const accepted = api.msbValidateBackupPayload(valid, "user-A", keys);
  assert.equal(accepted.ok, true, "Debe aceptar un respaldo válido de la misma cuenta");
  assert.deepEqual(Object.keys(accepted.data), keys, "Debe recuperar todas las listas permitidas");
  assert.equal(api.msbValidateBackupPayload(valid, "user-B", keys).ok, false, "Debe rechazar respaldos de otra cuenta");
  assert.equal(api.msbValidateBackupPayload({ ...valid, version: 99 }, "user-A", keys).ok, false, "Debe rechazar versiones desconocidas");
  const incomplete = { ...valid, data: { ...valid.data } };
  delete incomplete.data.msb_topics;
  assert.equal(api.msbValidateBackupPayload(incomplete, "user-A", keys).ok, false, "Debe rechazar respaldos incompletos");
  assert.equal(api.msbValidateBackupPayload({ ...valid, format: "other" }, "user-A", keys).ok, false, "Debe rechazar formatos ajenos a MSB");
}


{
  const pending = api.msbBackupPendingOriginalCount([
    { id: "local-only", name: "Pendiente.pdf" },
    { id: "cloud-ready", name: "Subido.pdf", storage_path: "user-A/cloud-ready/Subido.pdf" },
    { id: "also-local", name: "Otro.pdf", storage_path: "" }
  ]);
  assert.equal(pending, 2, "Debe identificar originales que aún no tienen una ruta de almacenamiento remoto");
  assert.equal(api.msbBackupPendingOriginalCount([]), 0, "Una biblioteca vacía no debe advertir archivos pendientes");
}
console.log("MSB backup and restore behavior checks: OK");
