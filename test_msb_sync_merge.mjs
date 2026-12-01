import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const declaration = html.match(/function msbMergeAcademicRecords\(remoteRecords, localRecords, syncSnapshot\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(declaration, "Debe existir la función de fusión de registros académicos");
const mergeAcademicRecords = vm.runInNewContext("(" + declaration + ")");

{
  const baseline = [{ id: "local-class-1", client_uid: "class-1", name: "Biología", day: "Lunes", start: "07:00", end: "08:00", type: "Presencial" }];
  const localNow = [{ ...baseline[0], start: "08:30", type: "Virtual" }];
  const remote = [{ id: "remote-class-1", cloudId: "remote-class-1", client_uid: "class-1", name: "Biología", day: "Lunes", start: "07:00", end: "08:00", type: "Presencial" }];
  const merged = mergeAcademicRecords(remote, localNow, baseline);
  assert.equal(merged.length, 1, "No debe duplicar una clase editada durante la sincronización");
  assert.equal(merged[0].start, "08:30", "Debe conservar la hora local más reciente");
  assert.equal(merged[0].type, "Virtual", "Debe conservar el tipo local más reciente");
  assert.equal(merged[0].cloudId, "remote-class-1", "Debe conservar el identificador remoto para futuras actualizaciones");
  assert.equal(merged[0].id, "local-class-1", "Debe conservar el identificador local estable");
}

{
  const baseline = [{ id: "local-topic-1", client_uid: "topic-1", topic: "Unidad 1", progress: 10 }];
  const localNow = [{ ...baseline[0], progress: 45, outline: "Notas nuevas" }];
  const remote = [{ id: "remote-topic-1", cloudId: "remote-topic-1", client_uid: "topic-1", topic: "Unidad 1", progress: 10 }];
  const merged = mergeAcademicRecords(remote, localNow, baseline);
  assert.equal(merged.length, 1, "No debe duplicar un temario editado durante la sincronización");
  assert.equal(merged[0].progress, 45, "Debe preservar el progreso editado localmente");
  assert.equal(merged[0].outline, "Notas nuevas", "Debe preservar las notas locales recientes");
  assert.equal(merged[0].cloudId, "remote-topic-1", "Debe mantener la referencia remota del temario");
}

{
  const baseline = [{ client_uid: "class-2", name: "Química", start: "09:00" }];
  const localNow = [{ ...baseline[0] }];
  const remote = [{ id: "remote-class-2", cloudId: "remote-class-2", client_uid: "class-2", name: "Química", start: "09:30" }];
  const merged = mergeAcademicRecords(remote, localNow, baseline);
  assert.equal(merged.length, 1, "Un registro remoto actualizado no debe producir duplicados");
  assert.equal(merged[0].start, "09:30", "Si el usuario no editó localmente, debe aceptarse la versión remota");
}

{
  const localNow = [
    { id: "local-new-1", client_uid: "class-new-1", name: "Historia" },
    { id: "local-legacy-1", name: "Registro local antiguo" }
  ];
  const merged = mergeAcademicRecords([], localNow, []);
  assert.equal(merged.length, 2, "Debe conservar los registros locales creados durante la sincronización, incluso los registros legacy sin UID");
  assert.equal(merged[0].client_uid, "class-new-1");
  assert.equal(merged[1].name, "Registro local antiguo");
}

console.log("MSB account isolation and academic sync merge checks: OK");
