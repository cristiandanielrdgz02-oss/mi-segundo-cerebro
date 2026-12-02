import fs from "node:fs";
import assert from "node:assert/strict";

const html = [
  "index.html",
  "js/msb-manifest.js",
  "js/msb-brand.js",
  "js/msb-app.js",
  "js/msb-pwa.js",
  "js/msb-responsive.js",
  "js/msb-security-ui.js"
].map(path => fs.readFileSync(new URL("./" + path, import.meta.url), "utf8")).join("\\n");
const indexHtml = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
assert.doesNotMatch(indexHtml, /tesseract\.js/i, "OCR no debe bloquear la carga inicial si no se utiliza");
assert.ok(html.includes("loadExternalScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'"), "Tesseract debe cargarse bajo demanda cuando se necesita el respaldo OCR");
const sw = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));
const testManifest = JSON.parse(fs.readFileSync(new URL("./manifest-test.webmanifest", import.meta.url), "utf8"));
const headers = fs.readFileSync(new URL("./_headers", import.meta.url), "utf8");

assert.ok(html.includes("manifest.webmanifest?v=7.3.7"), "El cargador debe solicitar el manifiesto 7.3.7");
assert.ok(html.includes("Mi Segundo Cerebro 7.3.7"), "La interfaz debe mostrar 7.3.7");
assert.ok(html.includes('id="taskDueTime"'), "La creación manual de tareas debe permitir indicar hora límite");
assert.ok(html.includes('for="taskDueTime"'), "La hora límite debe tener una etiqueta accesible");
assert.ok(html.includes('id="taskEvidence" type="file" accept="image/*"'), "Las evidencias manuales deben limitarse a formatos de imagen soportados");
assert.doesNotMatch(html, /id="taskEvidence"[^>]*\.pdf/, "No debe ofrecer PDF como evidencia directa de tareas");
assert.ok(html.includes("register('/sw.js'"), "Debe registrar el Service Worker raíz");
assert.ok(sw.includes('msb-shell-v7-3-7-r2'), "Debe cambiar el namespace de caché");
assert.ok(sw.includes("const REQUIRED_SHELL = ["), "Debe declarar los recursos esenciales del shell");
for (const path of ["/", "/index.html", "/js/msb-manifest.js", "/js/msb-brand.js", "/js/msb-app.js", "/js/msb-pwa.js", "/js/msb-responsive.js", "/js/msb-security-ui.js"]) {
  assert.ok(sw.includes('"'+path+'"'), "Debe precargar el recurso esencial " + path);
}
assert.ok(sw.includes("for (const path of REQUIRED_SHELL)"), "Debe completar la precarga antes de activar la actualización");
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
assert.ok(html.includes('window.addEventListener("offline", () => {'), "Debe avisar inmediatamente cuando el navegador pierde conexión");
assert.ok(html.includes('cloudStatus("Sin conexión · cambios pendientes")'), "Debe mostrar que hay cambios pendientes cuando se pierde internet");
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
assert.ok(html.includes("recordingGeneration=msbRecordingGeneration"), "Cada grabación debe vincularse a la generación de cuenta vigente");
assert.ok(html.includes("msbRecordingGeneration++;"), "Un cambio de cuenta debe invalidar cualquier grabación anterior");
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

assert.ok(html.includes("async function msbAssertRemoteDeletion(query)"), "Debe existir una verificación de lectura posterior a cada borrado remoto");
assert.ok(html.includes("await msbAssertRemoteDeletion(verify.limit(1))"), "Las eliminaciones de tareas deben confirmarse leyendo la fila remota");
assert.ok(html.includes("await msbAssertRemoteDeletion(verify)"), "Las eliminaciones de exámenes y archivos deben confirmarse leyendo la fila remota");
assert.ok(html.includes("function msbWriteBackupAtomically"), "La restauración debe escribir las listas como una operación verificable con reversión");
assert.ok(html.includes("msbWriteBackupAtomically(restored,userId,[...accountScopedKeys],localStorage,localStorageKeyForUser)"), "La restauración debe evitar writeForUser silencioso y verificar todas las escrituras");
assert.ok(html.includes("function msbBackupPendingOriginalCount"), "Debe detectar originales que todavía no se han sincronizado a la nube");
assert.ok(html.includes("conserva este dispositivo hasta entonces"), "Debe advertir que no se borren datos locales si hay originales sin sincronizar");
assert.ok(html.includes("no tienen una copia registrada en la nube"), "La exportación debe advertir de archivos originales pendientes de sincronización");
assert.ok(html.includes("El JSON no contiene los archivos binarios"), "La restauración debe advertir que los originales binarios no viajan dentro del respaldo JSON");
assert.ok(html.includes("conserva el dispositivo original y no lo desinstales"), "La restauración debe proteger los originales locales todavía no sincronizados");
assert.ok(html.includes("let msb7AdminCheckGeneration = 0;"), "Las consultas administrativas deben tener una generación");
assert.ok(html.includes("msb7AdminCheckInFlightUserId===userId"), "No debe duplicar consultas administrativas simultáneas para la misma cuenta");
assert.ok(html.includes("msb7AdminCheckInFlightContextGeneration===contextGeneration"), "Una sesión nueva de la misma cuenta debe poder iniciar su propia consulta administrativa");
assert.ok(html.includes("if(!isCurrent())return false;"), "Las respuestas administrativas obsoletas deben descartarse");
assert.ok(html.includes("El Worker devolvió métricas administrativas incompletas."), "El panel debe validar el contrato del Worker antes de pintar métricas");
assert.ok(html.includes("setTimeout(()=>controller.abort(),15000)"), "La consulta administrativa debe tener un límite de espera para no quedar bloqueada indefinidamente");
assert.ok(html.includes("signal:controller.signal"), "La consulta administrativa debe poder cancelarse al vencer el tiempo límite");
const extendedSync = html.slice(html.indexOf("async function cloudSyncExtendedData"), html.indexOf(String.fromCharCode(10)+"async function cloudSyncAll"));
assert.ok(extendedSync.includes("const contextGeneration=msbAccountContextGeneration;"), "La sincronización extendida debe capturar el contexto de cuenta que la inició");
assert.ok(extendedSync.includes("const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "La sincronización extendida debe invalidarse al cambiar de cuenta aunque se vuelva a la cuenta anterior");
assert.ok(extendedSync.includes("if(!isCurrent())return;"), "Las operaciones de Biblioteca deben detenerse después de respuestas obsoletas");
assert.ok(extendedSync.includes("const quizSyncSnapshot=JSON.parse(JSON.stringify(localQuizzes));"), "La sincronización de exámenes debe comparar una copia base antes de combinar respuestas remotas");
assert.ok(extendedSync.includes("msbMergeAcademicRecords(quizRemote,liveQuizzes,quizSyncSnapshot)"), "Las ediciones locales de exámenes durante la sincronización deben prevalecer");
assert.ok(extendedSync.includes("const latestQuizDeletes=readForUser('msb_quiz_deletions',[],userId);"), "Los exámenes eliminados durante una sincronización activa no deben resucitarse");
assert.ok(extendedSync.includes("const transcriptSyncSnapshot=JSON.parse(JSON.stringify(localTranscripts));"), "La sincronización de transcripciones debe conservar una copia base");
assert.ok(extendedSync.includes("msbMergeAcademicRecords(transcriptRemote,currentLocalTranscripts,transcriptSyncSnapshot)"), "Las ediciones locales de transcripciones durante la sincronización deben prevalecer");
assert.ok(extendedSync.includes("cached.owner!==userId"), "Un original local de otra cuenta nunca debe sustituir el archivo privado de la cuenta actual");
assert.ok(extendedSync.includes("const librarySyncSnapshot=JSON.parse(JSON.stringify(localDocs));"), "La Biblioteca debe conservar una copia base antes de esperar operaciones de red");
assert.ok(extendedSync.includes("msbMergeAcademicRecords(mergedDocs,latestLocalDocs,librarySyncSnapshot)"), "Los archivos añadidos o editados durante la sincronización deben preservarse");
assert.ok(extendedSync.includes("const latestDeletedIds=new Set(latestFileDeletes.map(d=>d.client_uid));"), "Los archivos eliminados durante la sincronización no deben resucitar al combinar la respuesta remota");
assert.ok(extendedSync.includes("No se sobrescribió para proteger los datos"), "La recuperación no debe sobrescribir un original local con propietario distinto o no verificable");
assert.ok(extendedSync.includes("blob.size!==Number(row.size_bytes)"), "La recuperación debe detectar originales incompletos antes de guardarlos");
assert.ok(extendedSync.includes("No se pudo descargar el original"), "La sincronización debe informar si falla la descarga de un original");
assert.ok(extendedSync.includes("No se pudo obtener acceso al original"), "La sincronización debe informar si falla la URL privada del original");
assert.ok(extendedSync.includes("const {data:remoteCheck,error:remoteCheckError}"), "La sincronización debe comprobar que los originales locales también existen en el almacenamiento privado");
assert.ok(extendedSync.includes("No se pudo reparar la copia en nube"), "Si falta el objeto remoto y existe un original local de la misma cuenta, debe intentar repararlo y reportar el fallo");
assert.ok(extendedSync.includes("no está disponible en este dispositivo ni tiene una copia registrada en la nube"), "La sincronización no debe declarar éxito si falta el original local y no existe una copia en nube");
const syncAll = html.slice(html.indexOf("async function cloudSyncAll()"), html.indexOf(String.fromCharCode(10)+"function scheduleCloudSync"));
assert.ok(syncAll.includes("const contextGeneration=msbAccountContextGeneration;"), "La sincronización general debe capturar la generación de cuenta");
assert.ok(syncAll.includes("const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "La sincronización general debe descartar una ejecución de sesión anterior");
assert.ok(syncAll.includes("const lateDeletionCount=readDeletionQueue(userId).length"), "La sincronización debe revisar eliminaciones creadas mientras la operación estaba en curso");
assert.ok(syncAll.includes("Se añadieron "), "No debe anunciar sincronización completa si aparecen eliminaciones concurrentes");
assert.ok(html.includes("eliminación(es) de tareas pendientes de confirmar en la nube"), "No debe informar sincronización completa si quedan eliminaciones de tareas sin confirmar");
assert.ok(html.includes("eliminación(es) de horarios pendientes de confirmar en la nube"), "No debe informar sincronización completa si quedan eliminaciones de horarios sin confirmar");
assert.ok(html.includes("eliminación(es) de exámenes pendientes de confirmar en la nube"), "No debe informar sincronización completa si quedan eliminaciones de exámenes sin confirmar");
assert.ok(html.includes("eliminación(es) de archivos pendientes de confirmar en la nube"), "No debe informar sincronización completa si quedan eliminaciones de archivos sin confirmar");
const academicSync = html.slice(html.indexOf("async function cloudSyncAcademicData"), html.indexOf(String.fromCharCode(10)+"async function cloudUploadTaskEvidence"));
assert.ok(academicSync.includes("const contextGeneration=msbAccountContextGeneration;"), "La sincronización académica debe capturar la generación de cuenta");
assert.ok(academicSync.includes("if(!isCurrent())return;"), "Las operaciones académicas deben detenerse cuando cambia la generación de sesión");
assert.ok(academicSync.includes("if(isClassTombstoned(c,userId))continue;"), "Un horario eliminado mientras espera una respuesta no debe volver a subirse");
const recordingsLoader = html.slice(html.indexOf("async function loadCloudRecordings"), html.indexOf(String.fromCharCode(10)+'$("uploadExistingAudio")'));
assert.ok(recordingsLoader.includes("const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "Las grabaciones deben validar la generación de sesión, no solo el UUID de cuenta");
const taskUpload = html.slice(html.indexOf("async function cloudUploadTasks"), html.indexOf(String.fromCharCode(10)+"async function cloudDownloadTasks"));
assert.ok(taskUpload.includes("const contextGeneration=msbAccountContextGeneration;"), "La subida de tareas debe invalidarse con el contexto de sesión");
assert.ok(taskUpload.includes("if (isTaskTombstoned(t,userId)) continue;"), "Una tarea eliminada mientras espera una respuesta no debe volver a subirse");
const subjectResolver = html.slice(html.indexOf("async function ensureCloudSubject"), html.indexOf(String.fromCharCode(10)+"const msbWeekdayToNumber"));
assert.ok(subjectResolver.includes("const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "La resolución de materias debe invalidarse al cambiar la sesión");
const taskDownload = html.slice(html.indexOf("async function cloudDownloadTasks"), html.indexOf(String.fromCharCode(10)+"async function cloudSyncExtendedData"));
assert.ok(taskDownload.includes("const contextGeneration=msbAccountContextGeneration;"), "La descarga de tareas debe invalidarse con el contexto de sesión");
const evidenceRestore = html.slice(html.indexOf("async function cloudRestoreTaskEvidence"), html.indexOf(String.fromCharCode(10)+"async function cloudUploadTasks"));
assert.ok(evidenceRestore.includes("const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;"), "La restauración de evidencias debe validar la generación de sesión");
assert.ok(evidenceRestore.includes("No se pudo descargar la evidencia"), "La sincronización no debe ocultar fallos de recuperación de evidencias");
assert.ok(evidenceRestore.includes("No se pudo obtener acceso a la evidencia"), "La sincronización debe informar cuando no se puede firmar la ruta privada de una evidencia");
console.log("MSB stability static checks: OK");
