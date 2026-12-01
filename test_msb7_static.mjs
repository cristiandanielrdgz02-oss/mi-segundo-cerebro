import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));
const testManifest = JSON.parse(fs.readFileSync(new URL("./manifest-test.webmanifest", import.meta.url), "utf8"));
const headers = fs.readFileSync(new URL("./_headers", import.meta.url), "utf8");

assert.ok(html.includes("manifest.webmanifest?v=7.3.7"), "HTML debe solicitar el manifiesto 7.3.7");
assert.ok(html.includes("Mi Segundo Cerebro 7.3.7"), "La interfaz debe mostrar 7.3.7");
assert.ok(html.includes("register('/sw.js'"), "Debe registrar el Service Worker raíz");
assert.ok(sw.includes('msb-shell-v7-3-7'), "Debe cambiar el namespace de caché");
assert.ok(sw.includes('for (const path of ["/", "/index.html"])'), "La raíz y el HTML deben ser recursos obligatorios");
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
assert.ok(html.includes('latestLocal = readForUser("msb_tasks"'), "Debe conservar el estado local más reciente al subir tareas");
assert.ok(html.includes("syncSnapshot = null"), "La descarga debe conocer el snapshot inicial");
assert.ok(html.includes("changedDuringSync"), "Debe preservar cambios locales ocurridos durante la sincronización");
assert.doesNotMatch(html, /tasks = safeCurrentSnapshot/, "No debe reemplazar el estado actual con un snapshot antiguo");
assert.ok(html.includes("Hay una actualización de MSB lista"), "La actualización debe pedir confirmación");
assert.ok(html.includes("const timeRegex=/(\\d{3,4}|"), "El parser debe reconocer horas militares compactas");
assert.ok(html.includes('event === "PASSWORD_RECOVERY"'), "Debe conservar la recuperación de contraseña");
assert.ok(html.includes("cloudUploadTasks"), "Debe conservar la sincronización de tareas");
assert.ok(html.includes('app_version:"7.3.7"'), "La telemetría debe reportar la versión publicada");
assert.ok(html.includes("<time>${escapeCalendarText(x.time)}</time>"), "El calendario debe escapar las horas antes de insertarlas en HTML");
assert.doesNotMatch(html, /<time>\$\{x\.time\}<\/time>/, "No debe insertar horas sincronizadas sin escapar");
assert.ok(html.includes("No pintar datos ni URLs firmadas de una cuenta anterior."), "La carga de grabaciones debe detenerse si cambia la cuenta durante la solicitud de URL firmada");
assert.ok(headers.includes("X-Content-Type-Options: nosniff"), "Debe impedir la detección MIME insegura");
assert.ok(headers.includes("Referrer-Policy: strict-origin-when-cross-origin"), "Debe limitar la información enviada en Referer");
assert.ok(headers.includes("X-Frame-Options: DENY"), "La app no debe poder embeberse en marcos externos");
assert.ok(headers.includes("Permissions-Policy: camera=(self), microphone=(self), geolocation=()"), "Los permisos de cámara y micrófono deben limitarse al mismo origen");

assert.ok(html.includes("function msbClearAccountTransientState()"), "Debe limpiar el estado temporal al cambiar de cuenta");
assert.ok(html.includes("const refreshGeneration = ++cloudSessionRefreshGeneration;"), "Las respuestas de refresco de sesión deben tener una generación");
assert.ok(html.includes("refreshGeneration !== cloudSessionRefreshGeneration"), "Una respuesta antigua de sesión no debe sobrescribir la cuenta actual");
assert.ok(html.includes("if (accountScopedKeys.has(key) && !userId) return fallback;"), "No debe leer datos privados si no hay cuenta identificada");
assert.ok(html.includes("function msbMergeAcademicRecords"), "La sincronización académica debe fusionar cambios locales concurrentes");
assert.ok(html.includes("classes=msbMergeAcademicRecords(remoteClassList,localClasses,classSyncSnapshot);"), "Los cambios locales de horarios deben prevalecer durante la sincronización");
assert.ok(html.includes("topics=msbMergeAcademicRecords(remoteTopicList,localTopics,topicSyncSnapshot);"), "Los cambios locales de temarios deben prevalecer durante la sincronización");
assert.ok(html.includes("msb7AdminAuthorizedUserId!==cloudUser.id") || html.includes("msb7AdminAuthorizedUserId!==userId"), "El panel de administración debe exigir autorización para la cuenta actual");
assert.ok(html.includes("msbAccountContextGeneration===contextGeneration"), "La respuesta administrativa debe descartarse si cambió la cuenta o su sesión");

assert.ok(html.includes("let msbAccountContextGeneration = 0;"), "Debe identificar cambios de cuenta");
assert.ok(html.includes("msbAccountContextGeneration++;"), "Los cambios de identidad deben invalidar operaciones previas");
assert.ok(html.includes("recordingGeneration=++msbRecordingGeneration"), "Cada grabación debe vincularse a una generación");
assert.ok(html.includes("const isCurrentRecording=()=>recordingGeneration===msbRecordingGeneration&&(cloudUser?.id||null)===ownerId;"), "Una grabación debe conservar la identidad que la inició");
assert.ok(html.includes("async function msbAuthToken(expectedUserId=cloudUser?.id)"), "Los tokens de IA deben corresponder a la cuenta esperada");
assert.ok(html.includes("const sameAccount=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "La importación de audio debe validar la identidad tras cada espera");
assert.ok(html.includes("const sameScheduleContext=()=>analysisGeneration===msbAccountContextGeneration"), "El análisis de horarios debe invalidarse al cambiar de cuenta");
assert.ok(html.includes("const sameStudyContext=()=>analysisGeneration===msbAccountContextGeneration"), "El análisis de temarios debe invalidarse al cambiar de cuenta");
assert.ok(html.includes("const sameCaptureContext=()=>analysisGeneration===msbAccountContextGeneration"), "La captura universal debe invalidarse al cambiar de cuenta");
assert.ok(html.includes("const sameSaveContext=()=>saveGeneration===msbAccountContextGeneration"), "Guardar archivos debe validar la cuenta propietaria");

assert.ok(html.includes('id="msbExportBackup"'), "Debe ofrecer descarga de respaldo por cuenta");
assert.ok(html.includes('id="msbImportBackup"'), "Debe permitir restaurar un respaldo de cuenta");
assert.ok(html.includes('format:"msb-backup",version:1'), "El respaldo debe tener un formato y versión identificables");
assert.ok(html.includes('payload.userId!==userId'), "No debe restaurar datos de otra cuenta");
assert.ok(html.includes("msbMergeBackupRecords(current,validation.data[key])"), "La restauración debe combinar sin sobrescribir datos existentes");
assert.ok(html.includes("msb_task_deletions"), "El respaldo debe conservar las colas de borrado para evitar resucitar registros");
assert.ok(html.includes("navigator.storage.persist()"), "Debe permitir solicitar almacenamiento persistente");

assert.ok(html.includes("function msbBackupPendingOriginalCount"), "Debe detectar originales que todavía no se han sincronizado a la nube");
assert.ok(html.includes("conserva este dispositivo hasta entonces"), "Debe advertir que no se borren datos locales si hay originales sin sincronizar");
assert.ok(html.includes("no tienen copia confirmada en la nube"), "La exportación debe advertir de archivos originales pendientes de sincronización");
assert.ok(html.includes("let msb7AdminCheckGeneration = 0;"), "Las consultas administrativas deben tener una generación");
assert.ok(html.includes("msb7AdminCheckInFlightUserId===userId"), "No debe duplicar consultas administrativas simultáneas para la misma cuenta");
assert.ok(html.includes("if(!isCurrent())return false;"), "Las respuestas administrativas obsoletas deben descartarse");
assert.ok(html.includes("El Worker devolvió métricas administrativas incompletas."), "El panel debe validar el contrato del Worker antes de pintar métricas");
assert.ok(html.includes("setTimeout(()=>controller.abort(),15000)"), "La consulta administrativa debe tener un límite de espera para no quedar bloqueada indefinidamente");
assert.ok(html.includes("signal:controller.signal"), "La consulta administrativa debe poder cancelarse al vencer el tiempo límite");
console.log("MSB stability static checks: OK");
