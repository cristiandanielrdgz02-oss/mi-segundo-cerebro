import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const start = html.indexOf("async function msbReadBackupPackage(file) {");
const end = html.indexOf("\n}\n$(\"msbExportBackup\")", start);
assert.ok(start >= 0 && end > start, "Debe existir el lector de paquetes ZIP");
const declaration = html.slice(start, end + 2);
let currentArchive = { files: {} };
let loadCalls = 0;
const JSZip = {
  async loadAsync() { loadCalls++; return currentArchive; }
};
const context = {
  JSZip,
  window: { JSZip },
  TextDecoder,
  loadExternalScript: async () => {},
  String,
  Number,
  Object,
  Array,
  Error,
  JSON
};
const readPackage = vm.runInNewContext("(" + declaration + ")", context);
const payload = { format: "msb-backup", version: 1, userId: "user-A", data: {} };
const manifest = new TextEncoder().encode(JSON.stringify(payload));
function entry(name, bytes = new Uint8Array([1]), options = {}) {
  let calls = 0;
  return {
    name,
    unsafeOriginalName: options.originalName ?? name,
    dir: false,
    unixPermissions: options.unixPermissions,
    _data: { uncompressedSize: options.uncompressedSize ?? bytes.byteLength },
    async() { calls++; return Promise.resolve(bytes); },
    get calls() { return calls; }
  };
}
function archive(entries) {
  currentArchive = { files: Object.fromEntries(entries.map((item, i) => ["entry-" + i, item])) };
}
function file(name = "test.zip", size = 10) {
  return { name, size, async arrayBuffer() { return new ArrayBuffer(10); } };
}

{
  const valid = entry("msb-package.json", manifest);
  archive([valid, entry("LEEME.txt", new Uint8Array([65]))]);
  const result = await readPackage(file());
  assert.equal(result.format, "msb-backup", "Debe leer el manifiesto válido del paquete");
  assert.equal(result.userId, "user-A", "Debe conservar la cuenta propietaria");
  assert.equal(valid.calls, 1, "Debe extraer el manifiesto una sola vez");
}
{
  archive([entry("docs/msb-package.json", manifest)]);
  await assert.rejects(readPackage(file()), /exactamente un archivo msb-package\.json en la raíz/,
    "Debe rechazar manifiestos fuera de la raíz");
}
{
  archive([entry("../msb-package.json", manifest)]);
  await assert.rejects(readPackage(file()), /ruta de archivo no permitida/,
    "Debe rechazar rutas de ascenso");
}
{
  archive([entry("C:\\temp\\msb-package.json", manifest)]);
  await assert.rejects(readPackage(file()), /ruta de archivo no permitida/,
    "Debe normalizar separadores Windows y rechazar rutas absolutas");
}
{
  archive([entry("msb-package.json", manifest, { unixPermissions: 0o120777 })]);
  await assert.rejects(readPackage(file()), /enlace simbólico no permitido/,
    "Debe rechazar enlaces simbólicos");
}
{
  archive(Array.from({ length: 501 }, (_, i) => entry("file-" + i + ".txt")));
  await assert.rejects(readPackage(file()), /máximo 500/,
    "Debe limitar el número de entradas antes de extraerlas");
}
{
  const huge = entry("huge.bin", new Uint8Array([1]), { uncompressedSize: 201 * 1024 * 1024 });
  archive([huge, entry("msb-package.json", manifest)]);
  await assert.rejects(readPackage(file()), /límite de 200 MB/,
    "Debe revisar el tamaño declarado antes de descomprimir");
  assert.equal(huge.calls, 0, "No debe inflar una entrada que supera el límite");
}
{
  const hugeManifest = entry("msb-package.json", manifest, { uncompressedSize: 51 * 1024 * 1024 });
  archive([hugeManifest]);
  await assert.rejects(readPackage(file()), /manifiesto del paquete es demasiado grande/,
    "Debe limitar el manifiesto antes de extraerlo");
  assert.equal(hugeManifest.calls, 0, "No debe inflar un manifiesto excesivo");
}
{
  archive([entry("msb-package.json", new TextEncoder().encode("{not-json"))]);
  await assert.rejects(readPackage(file()), /Expected property name|Unexpected token|JSON/,
    "Debe rechazar manifiestos JSON dañados");
}
{
  archive([]);
  await assert.rejects(readPackage(file()), /vacío o contiene demasiados archivos/,
    "Debe rechazar ZIP vacíos");
}
{
  archive([entry("msb-package.json", manifest)]);
  await assert.rejects(readPackage(file("too-large.zip", 50 * 1024 * 1024 + 1)), /supera el límite comprimido/,
    "Debe rechazar paquetes comprimidos superiores a 50 MB antes de cargarlos");
  assert.equal(loadCalls, 10, "El ZIP fuera de límite no debe activar el lector");
}
console.log("MSB ZIP package behavior checks: OK");
