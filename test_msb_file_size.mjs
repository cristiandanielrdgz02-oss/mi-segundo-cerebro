import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const start = html.indexOf("function msbFilterFilesWithinSizeLimit(");
const end = html.indexOf("\n}", start);
assert.ok(start >= 0 && end > start, "Debe existir el filtro de tamaño de originales");
const source = html.slice(start, end + 2);
const api = vm.runInNewContext("(() => { " + source + "; return { msbFilterFilesWithinSizeLimit }; })()");
const maxBytes = 25 * 1024 * 1024;
const result = api.msbFilterFilesWithinSizeLimit([
  { name: "limite.bin", size: maxBytes },
  { name: "excede.bin", size: maxBytes + 1 },
  { name: "tamano-invalido.bin", size: NaN }
]);
assert.deepEqual(Array.from(result.accepted, file => file.name), ["limite.bin"], "Debe aceptar un archivo justo en el límite de 25 MiB");
assert.deepEqual(Array.from(result.oversized, file => file.name), ["excede.bin", "tamano-invalido.bin"], "Debe rechazar archivos sobre el límite o con tamaño inválido");

console.log("MSB original file size checks: OK");
