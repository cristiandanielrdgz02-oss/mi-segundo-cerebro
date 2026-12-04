import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html=fs.readFileSync(new URL("./index.html",import.meta.url),"utf8");
const declaration=html.match(/function msbPersistDeletionTombstones\(key, items, userId, storage=localStorage, keyForUser=localStorageKeyForUser\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(declaration,"Debe existir el guardado verificable de tombstones");
const persist=vm.runInNewContext("("+declaration+")");
function storage(initial={},fail=false){
  const values=new Map(Object.entries(initial));
  return {
    getItem:key=>values.has(key)?values.get(key):null,
    setItem(key,value){if(fail)throw new Error("QuotaExceededError");values.set(key,String(value));},
    snapshot:()=>Object.fromEntries(values)
  };
}
const keyForUser=(key,userId)=>key+"::"+userId;
{
  const store=storage({"msb_task_deletions::user-A":JSON.stringify([{client_uid:"old"}])});
  assert.equal(persist("msb_task_deletions",[{client_uid:"new"}],"user-A",store,keyForUser),true);
  assert.deepEqual(JSON.parse(store.getItem("msb_task_deletions::user-A")).map(x=>x.client_uid),["old","new"]);
  persist("msb_task_deletions",[{client_uid:"new"}],"user-A",store,keyForUser);
  assert.equal(JSON.parse(store.getItem("msb_task_deletions::user-A")).length,2,"No debe duplicar tombstones");
}
{
  const initial={"msb_file_deletions::user-A":JSON.stringify([{client_uid:"existing"}])};
  const store=storage(initial,true);
  assert.throws(()=>persist("msb_file_deletions",[{client_uid:"new"}],"user-A",store,keyForUser),/No se pudo guardar y verificar/);
  assert.deepEqual(store.snapshot(),initial,"Una cuota agotada debe conservar intacta la cola anterior");
}
assert.throws(()=>persist("msb_task_deletions",[{client_uid:"x"}],null,storage(),keyForUser),/Inicia sesión/);
assert.throws(()=>persist("msb_task_deletions",[{client_uid:"x"}],"user-A",storage(),()=>{throw new Error("bad key")}),/bad key/);

{
  const store=storage({"msb_task_deletions::user-A":"[null,{\"client_uid\":\"old\"}]"});
  assert.equal(persist("msb_task_deletions",[{client_uid:"new"}],"user-A",store,keyForUser),true,
    "Una entrada histórica nula no debe romper la deduplicación");
  assert.deepEqual(JSON.parse(store.getItem("msb_task_deletions::user-A")).map(x=>x?.client_uid||null),[null,"old","new"]);
}
assert.throws(()=>persist("msb_task_deletions",[{}],"user-A",storage(),keyForUser),/identificador verificable/,
  "Debe rechazar tombstones sin identificador");
{
  const values=new Map();
  const mismatch={getItem:()=>values.get("key")||null,setItem:(key,value)=>values.set(key,"[]")};
  assert.throws(()=>persist("msb_task_deletions",[{client_uid:"new"}],"user-A",mismatch,()=> "key"),/no coincide/,
    "Debe detectar escrituras que no persisten el valor completo");
}
assert.throws(()=>persist("msb_task_deletions",[{client_uid:"x"}],"user-A",storage({"msb_task_deletions::user-A":"{"}),keyForUser),/No se pudo leer/,
  "Debe abortar ante una cola JSON corrupta sin sobrescribirla");

for(const [label,marker,after] of [
  ["tareas","msbPersistDeletionTombstones('msb_task_deletions'","tasks=tasks.filter"],
  ["horarios","msbPersistDeletionTombstones('msb_class_deletions'","classes=classes.filter"],
  ["exámenes",'msbPersistDeletionTombstones("msb_quiz_deletions"',"quizzes=quizzes.filter"],
  ["Biblioteca","msbPersistDeletionTombstones('msb_file_deletions'","await deleteMSBOriginal"]
]){
  const start=html.indexOf(marker),end=html.indexOf(after,start);
  assert.ok(start>=0&&end>start,"La cola de "+label+" debe verificarse antes de quitar el registro local");
}
const accountGuards=(html.match(/if\(\(cloudUser\?\.id\|\|null\)!==deletionUserId\)/g)||[]);
assert.equal(accountGuards.length,4,"Los cuatro flujos deben abortar si la cuenta cambia mientras se confirma la eliminación");
console.log("MSB deletion tombstone persistence checks: OK");
