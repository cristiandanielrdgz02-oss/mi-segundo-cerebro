import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = [
  "index.html",
  "js/msb-manifest.js",
  "js/msb-brand.js",
  "js/msb-app.js",
  "js/msb-pwa.js",
  "js/msb-responsive.js",
  "js/msb-security-ui.js"
].map(path => fs.readFileSync(new URL("./" + path, import.meta.url), "utf8")).join("\\n");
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
  declaration("msbBackupPendingOriginalCount"),
  declaration("msbWriteBackupAtomically")
].join("\n");
const api = vm.runInNewContext("(() => { " + source + "; return { msbMergeBackupRecords, msbValidateBackupPayload, msbBackupPendingOriginalCount, msbWriteBackupAtomically }; })()");
const keys = ["msb_tasks", "msb_classes", "msb_topics", "msb_task_deletions", "msb_class_deletions", "msb_voice_transcripts", "msb_quizzes", "msb_file_library", "msb_quiz_deletions", "msb_file_deletions"];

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
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_tasks: [null] } }, "user-A", keys).ok, false, "Debe rechazar registros nulos");
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_tasks: ["texto"] } }, "user-A", keys).ok, false, "Debe rechazar registros que no sean objetos");
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_tasks: [[{ id: 1 }]] } }, "user-A", keys).ok, false, "Debe rechazar registros anidados como listas");
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_tasks: Array.from({ length: 50001 }, () => ({})) } }, "user-A", keys).ok, false, "Debe limitar listas excesivamente grandes");
  const validQuiz={id:"quiz-1",title:"Repaso",questions:[{question:"¿Cuál es la respuesta?",options:["A","B"],answer:"A",explanation:"Fuente"}]};
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_quizzes:[validQuiz] } }, "user-A", keys).ok, true, "Debe aceptar exámenes estructurados correctamente");
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_quizzes:[{id:"quiz-2",questions:null}] } }, "user-A", keys).ok, false, "Debe rechazar exámenes sin lista de preguntas");
  assert.equal(api.msbValidateBackupPayload({ ...valid, data: { ...valid.data, msb_quizzes:[{id:"quiz-3",questions:[{question:"Pregunta",options:["A","B"],answer:"C"}]}] } }, "user-A", keys).ok, false, "Debe rechazar respuestas que no coincidan con las opciones");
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
function makeStorage(initial={},failKey=null){
  const values=new Map(Object.entries(initial));
  let shouldFail=Boolean(failKey);
  return {
    getItem(key){return values.has(key)?values.get(key):null;},
    setItem(key,value){
      if(shouldFail&&key===failKey){shouldFail=false;throw new Error("QuotaExceededError");}
      values.set(key,String(value));
    },
    removeItem(key){values.delete(key);},
    snapshot(){return Object.fromEntries(values);}
  };
}

{
  const restored={
    msb_tasks:[{client_uid:"task-1",name:"Tarea actual"},{client_uid:"task-2",name:"Tarea recuperada"}],
    msb_classes:[{client_uid:"class-1",name:"Clase recuperada"}]
  };
  const storage=makeStorage({"msb_tasks::user-A":JSON.stringify([{client_uid:"task-1",name:"Tarea actual"}])});
  assert.equal(api.msbWriteBackupAtomically(restored,"user-A",["msb_tasks","msb_classes"],storage,(key,id)=>key+"::"+id),true);
  assert.deepEqual(JSON.parse(storage.getItem("msb_tasks::user-A")),restored.msb_tasks,"Debe escribir y verificar la lista fusionada");
  assert.deepEqual(JSON.parse(storage.getItem("msb_classes::user-A")),restored.msb_classes,"Debe guardar todas las listas de la cuenta");
}

{
  const initial={
    "msb_tasks::user-A":JSON.stringify([{client_uid:"task-old"}]),
    "msb_classes::user-A":JSON.stringify([{client_uid:"class-old"}])
  };
  const storage=makeStorage(initial,"msb_classes::user-A");
  const restored={msb_tasks:[{client_uid:"task-new"}],msb_classes:[{client_uid:"class-new"}]};
  assert.throws(
    ()=>api.msbWriteBackupAtomically(restored,"user-A",["msb_tasks","msb_classes"],storage,(key,id)=>key+"::"+id),
    /restauración se canceló/,
    "Una cuota agotada no debe presentarse como restauración exitosa"
  );
  assert.deepEqual(storage.snapshot(),initial,"Si falla una escritura, debe revertir las anteriores y conservar los datos previos");
}

console.log("MSB backup and restore behavior checks: OK");
