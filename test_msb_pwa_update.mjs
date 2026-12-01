import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));

assert.match(html, /manifest\.webmanifest\?v=7\.3\.1/, "HTML debe solicitar el manifiesto actualizado");
assert.match(html, /register\('\/sw\.js'/, "La app debe registrar el service worker raíz");
assert.match(sw, /msb-shell-v7-3-1/, "La caché debe cambiar en cada release");
assert.match(sw, /fetch\(req, \{ cache: "no-store" \}\)/, "Navegación y código deben consultar red sin caché HTTP");
assert.match(sw, /\["style", "script"\]/, "JS y CSS deben usar estrategia network-first");
assert.match(sw, /Promise\.allSettled\(APP_SHELL\.map/, "Un recurso opcional fallido no debe cancelar la instalación del SW");
assert.doesNotMatch(sw, /manifest-test\.webmanifest/, "Producción no debe precargar manifiesto de pruebas");
assert.equal(manifest.id, "/", "La identidad PWA de producción debe ser estable");
assert.equal(manifest.start_url, "/", "La PWA debe iniciar en raíz");
assert.equal(manifest.scope, "/", "El alcance PWA debe ser raíz");
for (const icon of manifest.icons) {
  assert.match(icon.src, /v=7\.3\.1/, "Los iconos deben usar la versión actual");
}
console.log("MSB production PWA update checks: OK");
