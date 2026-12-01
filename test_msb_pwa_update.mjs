import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));
const headers = fs.readFileSync(new URL("./_headers", import.meta.url), "utf8");

assert.match(html, /manifest\.webmanifest\?v=7\.3\.2/, "HTML debe solicitar el manifiesto actualizado");
assert.match(html, /register\('\/sw\.js'/, "La app debe registrar el service worker raíz");
assert.match(sw, /msb-shell-v7-3-2/, "La caché debe cambiar en cada release");
assert.match(sw, /fetch\(req, \{ cache: "no-store" \}\)/, "Navegación y código deben consultar red sin caché HTTP");
assert.match(sw, /\["style", "script"\]/, "JS y CSS deben usar estrategia network-first");
assert.match(sw, /Promise\.allSettled\(APP_SHELL\.map/, "Un recurso opcional fallido no debe cancelar la instalación del SW");
assert.doesNotMatch(sw, /manifest-test\.webmanifest/, "Producción no debe precargar manifiesto de pruebas");
assert.equal(manifest.id, "/", "La identidad PWA de producción debe ser estable");
assert.equal(manifest.start_url, "/", "La PWA debe iniciar en raíz");
assert.equal(manifest.scope, "/", "El alcance PWA debe ser raíz");
for (const icon of manifest.icons) {
  assert.match(icon.src, /v=7\.3\.2/, "Los iconos deben usar la versión actual");
}
console.log("MSB production PWA update checks: OK");

assert.ok(manifest.icons.every(icon => icon.type === "image/svg+xml"), "Android no debe recibir los PNG antiguos de tres líneas desde el manifiesto");
assert.ok(manifest.icons.some(icon => icon.src.includes("icon-512.svg") && icon.purpose.includes("maskable")), "Debe existir icono SVG maskable");
assert.match(html, /Mi Segundo Cerebro 7\.3\.2/, "La interfaz debe mostrar la versión actual");
assert.doesNotMatch(manifest.icons.map(icon => icon.src).join(" "), /\.png/, "El manifiesto no debe referenciar iconos PNG antiguos");

assert.doesNotMatch(html, /brand\s*\+\s*['"] 7\.0['"]/, "El encabezado no debe mostrar la versión obsoleta 7.0");
assert.match(html, /brand\s*\+\s*['"] 7\.3\.2['"]/, "El encabezado debe mostrar la versión actual 7.3.2");

const telemetryLine = html.split("\n").find(line => line.includes("app_version:"));
assert.match(telemetryLine || "", /app_version:window\.MSB_APP_VERSION/, "La telemetría debe reportar la versión real de la app");
assert.doesNotMatch(telemetryLine || "", /app_version:"7\.0"/, "La telemetría no debe reportar una versión obsoleta");
assert.match(html, /<time>\$\{escapeCalendarText\(x\.time\)\}<\/time>/, "La hora de los eventos debe escaparse antes de insertarse en HTML");
assert.match(html, /window\.MSB_APP_VERSION = "7\.3\.2"/, "La versión de la aplicación debe tener una única constante visible");
\nassert.match(html, /if\(cloudUser\?\.id !== userId\)return; \/\/ No pintar datos ni URLs firmadas de una cuenta anterior\./, "La carga de grabaciones debe detenerse si cambia la cuenta durante una solicitud");\n
assert.match(headers, /X-Content-Type-Options: nosniff/, "La aplicación debe bloquear la detección MIME insegura");
assert.match(headers, /Referrer-Policy: strict-origin-when-cross-origin/, "La aplicación debe limitar la información enviada en Referer");
assert.match(headers, /X-Frame-Options: DENY/, "La aplicación no debe poder embeberse en iframes de otros sitios");
assert.match(headers, /Permissions-Policy: camera=\(self\), microphone=\(self\), geolocation=\(\)/, "Los permisos del dispositivo deben limitarse al mismo origen");

assert.match(html, /Hay una actualización lista\. Guarda tus cambios antes de reiniciar MSB\./, "La app debe avisar antes de activar una actualización");
assert.match(html, /current\.postMessage\(\{type:'SKIP_WAITING'\}\)/, "La actualización debe activarse solo desde la acción explícita del usuario");
