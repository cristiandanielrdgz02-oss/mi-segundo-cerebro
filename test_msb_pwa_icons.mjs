import fs from "node:fs";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const read = path => fs.readFileSync(new URL(path, import.meta.url));
const productionManifest = JSON.parse(read("./manifest.webmanifest").toString("utf8"));
const previewManifest = JSON.parse(read("./manifest-test.webmanifest").toString("utf8"));
const html = read("./index.html").toString("utf8");
const sw = read("./sw.js").toString("utf8");

const expected = [
  { path: "icons/icon-192.png", size: 192, sha256: "be20e0508b6ef9826d363f62776f7912cc12c805e6e83dda68a85606197bcf57" },
  { path: "icons/icon-512.png", size: 512, sha256: "77f9eedc7e0a1825b8b7f0edeaadabbe4e824e4769c02ceb3887ea1aab1d07d2" }
];

for (const icon of expected) {
  const png = read("./" + icon.path);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", icon.path + " debe ser un PNG válido");
  assert.equal(png.readUInt32BE(16), icon.size, icon.path + " debe tener el ancho esperado");
  assert.equal(png.readUInt32BE(20), icon.size, icon.path + " debe tener el alto esperado");
  assert.equal(crypto.createHash("sha256").update(png).digest("hex"), icon.sha256, icon.path + " debe conservar el arte aprobado");
  const rootCopy = read("./" + icon.path.replace(/^icons\//, ""));
  assert.deepEqual(rootCopy, png, "La copia raíz de " + icon.path + " debe coincidir con el icono de /icons");
}

for (const [name, manifest] of [["producción", productionManifest], ["pruebas", previewManifest]]) {
  for (const size of [192, 512]) {
    assert.ok(manifest.icons.some(icon => icon.src === "/icons/icon-" + size + ".png?v=7.3.7" && icon.sizes === size + "x" + size && icon.type === "image/png"), "El manifiesto de " + name + " debe declarar el PNG " + size + "x" + size + " versionado");
  }
}

assert.ok(html.includes("/icons/icon-192.png?v=7.3.7"), "El favicon debe usar el PNG aprobado");
assert.ok(html.includes("/icons/icon-512.png?v=7.3.7"), "La interfaz debe usar el PNG aprobado de 512 px");
assert.ok(sw.includes('msb-shell-v7-3-7'), "El Service Worker debe abrir un namespace de caché nuevo");
assert.ok(sw.includes("/icons/icon-192.png?v=7.3.7") && sw.includes("/icons/icon-512.png?v=7.3.7"), "El Service Worker debe precargar ambos PNG versionados");

console.log("MSB approved PWA icon checks: OK");
