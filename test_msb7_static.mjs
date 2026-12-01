import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));

assert.match(html, /event === "PASSWORD_RECOVERY"/, "Debe manejar recuperación de contraseña");
assert.match(html, /cloudUploadTasks/, "Debe conservar sincronización de tareas");
assert.match(html, /latestLocal = readForUser\("msb_tasks"/, "Debe fusionar el estado local reciente");
assert.doesNotMatch(html, /tasks = safeCurrentSnapshot/, "No debe sobrescribir ediciones recientes");
assert.match(html, /\\d\{3,4\}/, "Debe reconocer horarios militares compactos");
assert.match(html, /Hay una actualización de MSB lista/, "La actualización debe esperar confirmación");
assert.match(sw, /for \(const path of \["\\/", "\\/index.html"\]\)/, "El shell esencial debe precargarse estrictamente");
assert.match(sw, /await caches\.delete\(CACHE_NAME\)/, "Debe limpiar la caché nueva si falla la instalación");
assert.equal(manifest.id, "/", "La identidad PWA de producción debe mantenerse estable");
console.log("MSB stability static checks: OK");
