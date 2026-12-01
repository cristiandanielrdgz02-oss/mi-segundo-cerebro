import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));

assert.match(html, /manifest\.webmanifest\?v=7\.3\.4/, "HTML debe solicitar el manifiesto actualizado");
assert.match(html, /register\('\/sw\.js'/, "La app debe registrar el service worker raíz");
assert.match(sw, /msb-shell-v7-3-5/, "La caché debe cambiar en cada release");
assert.match(sw, /fetch\(req, \{ cache: "no-store" \}\)/, "Navegación y código deben consultar red sin caché HTTP");
assert.match(sw, /\["style", "script"\]/, "JS y CSS deben usar estrategia network-first");
assert.match(sw, /for \\(const path of \\[\\"\\/\\", \\"\\/index\\.html\\"\\]\\)/, "La raíz y el HTML deben precargarse como recursos obligatorios");
assert.match(sw, /await caches\\.delete\\(CACHE_NAME\\)/, "Una instalación incompleta debe limpiar su caché nueva y fallar");
assert.doesNotMatch(sw, /manifest-test\.webmanifest/, "Producción no debe precargar manifiesto de pruebas");
assert.equal(manifest.id, "/", "La identidad PWA de producción debe ser estable");
assert.equal(manifest.start_url, "/", "La PWA debe iniciar en raíz");
assert.equal(manifest.scope, "/", "El alcance PWA debe ser raíz");
for (const icon of manifest.icons) {
  assert.match(icon.src, /v=7\.3\.4/, "Los iconos deben usar la versión actual");
}
console.log("MSB production PWA update checks: OK");

assert.ok(manifest.icons.every(icon => icon.type === "image/png"), "Android debe recibir iconos PNG compatibles desde el manifiesto");
assert.match(html, /Mi Segundo Cerebro 7\.3\.4/, "La interfaz debe mostrar la versión actual");
assert.ok(manifest.icons.some(icon => icon.src.includes("icon-192.png") && icon.sizes === "192x192"), "El manifiesto debe declarar el icono PNG de 192 px");
assert.ok(manifest.icons.some(icon => icon.src.includes("icon-512.png") && icon.sizes === "512x512" && icon.purpose.includes("maskable")), "El manifiesto debe declarar el icono PNG maskable de 512 px");

assert.doesNotMatch(html, /brand\s*\+\s*['"] 7\.0['"]/, "El encabezado no debe mostrar la versión obsoleta 7.0");
assert.match(html, /brand\s*\+\s*['"] 7\.3\.4['"]/, "El encabezado debe mostrar la versión actual 7.3.5");

const testManifest = JSON.parse(fs.readFileSync(new URL("./manifest-test.webmanifest", import.meta.url), "utf8"));
assert.ok(testManifest.icons.every(icon => icon.type === "image/png"), "El manifiesto de pruebas también debe usar PNG");
assert.ok(html.includes('<link rel="apple-touch-icon" href="/icons/icon-192.png?v=7.3.5"> '.trim()), "iOS debe recibir un apple-touch-icon PNG versionado");
assert.ok(!html.includes('src="/icons/icon-512.svg?v=7.2.0"'), "Las imágenes internas no deben usar versiones antiguas del icono");

assert.match(html, /rel="icon" href="\/icons\/icon-192\.png\?v=7\.3\.4" type="image\/png"/, "El favicon debe usar el PNG versionado y compatible");
assert.match(html, /manifest\.webmanifest\?v=7\.3\.4/, "El navegador debe volver a consultar el manifiesto versionado");
assert.match(sw, /msb-shell-v7-3-5/, "La caché de la PWA debe invalidarse para la nueva versión");

assert.match(html, /latestLocal = readForUser\\("msb_tasks"/, "La sincronización debe fusionar el estado local más reciente");
assert.doesNotMatch(html, /tasks = safeCurrentSnapshot/, "No debe sobrescribir tareas nuevas por un snapshot antiguo");
assert.match(html, /Hay una actualización de MSB lista/, "La actualización debe solicitar confirmación");
assert.match(html, /\\\\d\\{3,4\\\\}/, "El parser debe reconocer horarios militares compactos");
