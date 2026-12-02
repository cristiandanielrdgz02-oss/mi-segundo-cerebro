import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("./js/msb-app.js", import.meta.url), "utf8");
const pwa = fs.readFileSync(new URL("./js/msb-pwa.js", import.meta.url), "utf8");
const manifestLoader = fs.readFileSync(new URL("./js/msb-manifest.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));
const testManifest = JSON.parse(fs.readFileSync(new URL("./manifest-test.webmanifest", import.meta.url), "utf8"));

assert.ok(manifestLoader.includes("manifest.webmanifest?v=7.3.7"), "El cargador debe solicitar el manifiesto 7.3.7");
assert.ok(html.includes("Mi Segundo Cerebro 7.3.7"), "La interfaz debe mostrar 7.3.7");
assert.ok(pwa.includes("register('/sw.js'"), "Debe registrar el Service Worker raíz");
assert.ok(sw.includes('msb-shell-v7-3-7-r2'), "Debe cambiar el namespace de caché");
assert.ok(sw.includes("const REQUIRED_SHELL = ["), "Debe declarar los recursos esenciales del shell");
for (const path of ["/", "/index.html", "/js/msb-manifest.js", "/js/msb-brand.js", "/js/msb-app.js", "/js/msb-pwa.js", "/js/msb-responsive.js", "/js/msb-security-ui.js"]) {
  assert.ok(sw.includes('"'+path+'"'), "Debe precargar el recurso esencial " + path);
}
assert.ok(sw.includes("for (const path of REQUIRED_SHELL)"), "Todos los módulos locales deben precargarse antes de activar la versión nueva");
assert.ok(sw.includes('return (await caches.match(req)) || (await caches.match("/index.html")) || fresh;'), "Una respuesta HTTP fallida de navegación debe usar la caché disponible");
assert.ok(sw.includes("return (await caches.match(req)) || fresh;"), "Una respuesta HTTP fallida de scripts debe usar la versión en caché");
assert.ok(sw.includes("await caches.delete(CACHE_NAME)"), "Debe limpiar caché nueva si falla instalación");
assert.ok(sw.includes('fetch(req, { cache: "no-store" })'), "Navegación y código deben consultar red");
assert.ok(!sw.includes("manifest-test.webmanifest"), "Producción no debe precargar el manifiesto de prueba");
assert.equal(manifest.id, "/", "La identidad PWA de producción debe permanecer estable");
assert.equal(manifest.start_url, "/", "La URL inicial de producción debe permanecer estable");
assert.equal(manifest.scope, "/", "El alcance PWA debe permanecer estable");
for (const icon of [...manifest.icons, ...testManifest.icons]) {
  assert.ok(icon.src.includes("v=7.3.7"), "Todos los iconos deben usar la versión actual");
  assert.equal(icon.type, "image/png", "Los manifiestos deben usar PNG compatible");
}
assert.ok(manifest.icons.some(icon => icon.sizes === "192x192"), "Debe existir icono de 192 px");
assert.ok(manifest.icons.some(icon => icon.sizes === "512x512" && icon.purpose.includes("maskable")), "Debe existir icono maskable de 512 px");
assert.ok(app.includes('latestLocal = readForUser("msb_tasks"'), "Debe conservar el estado local más reciente al subir tareas");
assert.ok(app.includes("syncSnapshot = null"), "La descarga debe conocer el snapshot inicial");
assert.ok(app.includes("changedDuringSync"), "Debe preservar cambios locales ocurridos durante la sincronización");
assert.doesNotMatch(app, /tasks = safeCurrentSnapshot/, "No debe reemplazar el estado actual con un snapshot antiguo");
assert.ok(pwa.includes("Hay una actualización de MSB lista"), "La actualización debe pedir confirmación");
assert.ok(app.includes("const timeRegex=/(\\d{3,4}|"), "El parser debe reconocer horas militares compactas");
assert.ok(app.includes('event === "PASSWORD_RECOVERY"'), "Debe conservar la recuperación de contraseña");
console.log("MSB 7.3.7 stability checks: OK");
