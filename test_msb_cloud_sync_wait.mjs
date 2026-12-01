import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const helperStart = html.indexOf("async function msbRunCloudSyncWhenIdle(");
const helperEndMarker = html.indexOf("$('saveOriginalFiles').onclick", helperStart);
const helperEnd = html.lastIndexOf("\n}", helperEndMarker);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "Debe existir el helper de espera de sincronización");
const helperSource = html.slice(helperStart, helperEnd + 2);
const runCloudSyncWhenIdle = vm.runInNewContext("(" + helperSource + ")");

{
  let busy = false;
  let calls = 0;
  const result = await runCloudSyncWhenIdle({
    isBusy: () => busy,
    runSync: async () => { calls++; busy = true; await Promise.resolve(); busy = false; },
    isCurrent: () => true,
    wait: async () => {},
    now: () => 0,
    timeoutMs: 1000
  });
  assert.equal(result, true, "Debe completar una sincronización cuando está libre");
  assert.equal(calls, 1, "Debe ejecutar una sola sincronización");
}

{
  let busy = true;
  let waits = 0;
  let calls = 0;
  let now = 0;
  const result = await runCloudSyncWhenIdle({
    isBusy: () => busy,
    runSync: async () => {
      assert.equal(busy, false, "No debe iniciar la sincronización mientras otra está ocupada");
      calls++;
      busy = true;
      await Promise.resolve();
      busy = false;
    },
    isCurrent: () => true,
    wait: async () => { waits++; busy = false; now += 100; },
    now: () => now,
    timeoutMs: 1000
  });
  assert.equal(result, true);
  assert.equal(waits, 1, "Debe esperar a que termine la sincronización previa");
  assert.equal(calls, 1, "Debe ejecutar la sincronización solicitada después de quedar libre");
}

{
  let busy = true;
  let current = true;
  let calls = 0;
  let now = 0;
  const result = await runCloudSyncWhenIdle({
    isBusy: () => busy,
    runSync: async () => { calls++; },
    isCurrent: () => current,
    wait: async () => { current = false; busy = false; now += 100; },
    now: () => now,
    timeoutMs: 1000
  });
  assert.equal(result, false, "Debe cancelar la espera si cambia la cuenta activa");
  assert.equal(calls, 0, "No debe sincronizar con un contexto de cuenta obsoleto");
}

{
  let now = 0;
  await assert.rejects(
    runCloudSyncWhenIdle({
      isBusy: () => true,
      runSync: async () => { throw new Error("No debería ejecutarse"); },
      isCurrent: () => true,
      wait: async () => { now += 100; },
      now: () => now,
      timeoutMs: 250
    }),
    /no terminó a tiempo/,
    "Debe fallar con un mensaje claro si la sincronización previa no termina"
  );
}

{
  const originalStart = html.indexOf("$('saveOriginalFiles').onclick=async()=>{");
  const originalEnd = html.indexOf("\n};\n$('masterDestination').onchange", originalStart);
  const originalBlock = html.slice(originalStart, originalEnd);
  assert.ok(originalStart >= 0 && originalEnd > originalStart, "Debe existir el flujo para guardar originales");
  assert.match(originalBlock, /if\(!ownerId\)/, "Debe evitar guardar metadatos de Biblioteca sin una cuenta activa");
  assert.match(originalBlock, /msbRunCloudSyncWhenIdle/, "Debe esperar a que la sincronización esté libre");
  assert.match(originalBlock, /savedIdSet/, "Debe verificar solo los originales recién guardados");
  assert.match(originalBlock, /storage_path/, "Debe confirmar la ruta de almacenamiento remoto");

  const masterStart = html.indexOf("$('saveMasterContent').onclick=async()=>{");
  const masterEnd = html.indexOf("\n};\nrenderMSBLibrary();", masterStart);
  const masterBlock = html.slice(masterStart, masterEnd);
  assert.ok(masterStart >= 0 && masterEnd > masterStart, "Debe existir el flujo para guardar contenido analizado");
  assert.match(masterBlock, /if\(!saveOwner\)/, "Debe evitar guardar contenido sin una cuenta activa");
  assert.match(masterBlock, /msbRunCloudSyncWhenIdle/, "Debe esperar a la sincronización antes de confirmar el guardado");
  assert.match(masterBlock, /savedIdSet/, "Debe verificar solo los originales asociados a este análisis");
  assert.match(masterBlock, /storage_path/, "Debe confirmar la ruta remota de los originales");
}

console.log("MSB original library cloud sync wait and confirmation checks: OK");
