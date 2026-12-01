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
    runSync: async () => { calls++; busy = true; await Promise.resolve(); busy = false; return true; },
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
      return true;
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
  assert.match(helperSource, /syncResult!==true/, "Debe exigir confirmación explícita de éxito de cloudSyncAll");
  assert.match(originalBlock, /if\(!ownerId\)/, "Debe evitar guardar metadatos de Biblioteca sin una cuenta activa");
  assert.match(originalBlock, /msbRunCloudSyncWhenIdle/, "Debe esperar a que la sincronización esté libre");
  assert.match(originalBlock, /msbPendingOriginalIds\(savedIds/, "Debe verificar todos los originales recién guardados, incluidos los que falten de la lista local");
  assert.match(originalBlock, /storage_path/, "Debe confirmar la ruta de almacenamiento remoto");
  assert.match(originalBlock, /msbMissingOriginalIds/, "Debe comprobar que los metadatos locales realmente se guardaron");
  assert.match(originalBlock, /msbPendingOriginalIds/, "Debe detectar IDs esperados ausentes al verificar la nube");

  const masterStart = html.indexOf("$('saveMasterContent').onclick=async()=>{");
  const masterEnd = html.indexOf("\n};\nrenderMSBLibrary();", masterStart);
  const masterBlock = html.slice(masterStart, masterEnd);
  assert.ok(masterStart >= 0 && masterEnd > masterStart, "Debe existir el flujo para guardar contenido analizado");
  assert.match(masterBlock, /if\(!saveOwner\)/, "Debe evitar guardar contenido sin una cuenta activa");
  assert.match(masterBlock, /msbRunCloudSyncWhenIdle/, "Debe esperar a la sincronización antes de confirmar el guardado");
  assert.match(masterBlock, /msbPendingOriginalIds\(expectedOriginalIds/, "Debe verificar todos los originales asociados al análisis, incluidos los que falten de la lista local");
  assert.match(masterBlock, /storage_path/, "Debe confirmar la ruta remota de los originales");
}


{
  await assert.rejects(
    runCloudSyncWhenIdle({
      isBusy: () => false,
      runSync: async () => false,
      isCurrent: () => true,
      wait: async () => {},
      now: () => 0,
      timeoutMs: 1000
    }),
    /no confirmó un resultado correcto/,
    "No debe aceptar una sincronización que devolvió fallo"
  );
}

{
  let current = true;
  const result = await runCloudSyncWhenIdle({
    isBusy: () => false,
    runSync: async () => { current = false; return true; },
    isCurrent: () => current,
    wait: async () => {},
    now: () => 0,
    timeoutMs: 1000
  });
  assert.equal(result, false, "Debe cancelar si la cuenta cambia durante la sincronización");
}

function declaration(name) {
  const start = html.indexOf("function " + name + "(");
  const end = html.indexOf("\n}", start);
  assert.ok(start >= 0 && end > start, "Debe existir " + name);
  return html.slice(start, end + 2);
}
const originalDocApi = vm.runInNewContext("(() => { " + [
  declaration("msbOriginalDocsById"),
  declaration("msbMissingOriginalIds"),
  declaration("msbPendingOriginalIds")
].join("\n") + "; return { msbMissingOriginalIds, msbPendingOriginalIds }; })()");
assert.equal(
  JSON.stringify(originalDocApi.msbMissingOriginalIds(["one", "two"], [{ id: "one", client_uid: "one" }])),
  JSON.stringify(["two"]),
  "Debe detectar referencias locales que no se guardaron, aunque falte por completo el registro"
);
assert.equal(
  JSON.stringify(originalDocApi.msbPendingOriginalIds(["one", "two"], [
    { id: "one", storage_path: "user-A/one/file.pdf" },
    { client_uid: "two" }
  ])),
  JSON.stringify(["two"]),
  "Debe detectar IDs esperados sin ruta remota"
);
assert.equal(
  JSON.stringify(originalDocApi.msbPendingOriginalIds(["missing"], [])),
  JSON.stringify(["missing"]),
  "Un ID que desapareció de la lista local no debe contarse como sincronizado"
);

const syncStart = html.indexOf("async function cloudSyncAll()");
const syncEnd = html.indexOf("\nfunction scheduleCloudSync", syncStart);
const syncBlock = html.slice(syncStart, syncEnd);
assert.ok(syncStart >= 0 && syncEnd > syncStart, "Debe existir cloudSyncAll");
assert.match(syncBlock, /return true;/, "La sincronización debe devolver true solo al terminar correctamente");
assert.match(syncBlock, /catch \(e\)[\s\S]*return false;/, "La sincronización debe devolver false si captura un error");

console.log("MSB original library cloud sync wait and confirmation checks: OK");
