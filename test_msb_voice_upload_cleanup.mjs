import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const accountKeys = html.match(/const accountScopedKeys = new Set\(\[([^\]]+)\]\)/)?.[1] || "";
assert.match(accountKeys, /msb_voice_upload_cleanup/, "La cola de limpieza debe quedar aislada por cuenta");
assert.match(html, /msbVoiceCleanupPathIsOwned[\s\S]*?path\.startsWith\(userId\+"\/"\)/,
  "Solo se deben aceptar rutas que pertenezcan a la cuenta propietaria");
assert.match(html, /function msbQueueVoiceUploadCleanup\(userId,path\)[\s\S]*?writeForUser\("msb_voice_upload_cleanup"/,
  "La limpieza pendiente debe persistirse localmente para su propietario");
assert.match(html, /async function msbCleanupVoiceUpload\(userId,path,contextGeneration\)[\s\S]*?msbQueueVoiceUploadCleanup\(userId,path\)/,
  "Si cambia la cuenta o falla Storage, la limpieza debe quedar pendiente");
const recordings = html.slice(html.indexOf("async function loadCloudRecordings"), html.indexOf('function escapeHtml'));
assert.match(recordings, /const cleanupQueue=readForUser\("msb_voice_upload_cleanup",\[\],userId\)/,
  "La cola se debe recuperar al volver a cargar las grabaciones de su propietario");
assert.ok(recordings.indexOf('.eq("user_id",userId).eq("file_path",item.path).maybeSingle()') <
  recordings.indexOf('storage.from("voice-recordings").remove([item.path])'),
  "Antes de borrar un objeto pendiente se debe comprobar que no tenga metadatos válidos");
const recorder = html.slice(html.indexOf("activeRecorder.onstop"), html.indexOf('function showAuthNotice'));
assert.match(recorder, /if\(!isCurrentRecording\(\)\)\{msbQueueVoiceUploadCleanup\(ownerId,path\);return;\}/,
  "La grabación debe encolar el objeto si cambia la cuenta después de subirlo");
assert.match(recorder, /if\(metaErr\)\{await msbCleanupVoiceUpload\(ownerId,path,uploadContext\);throw metaErr;\}/,
  "Si falla el alta de metadatos, el objeto debe borrarse o quedar en cola");
const imported = html.slice(html.indexOf('$("uploadExistingAudio").addEventListener'), html.indexOf("function escapeHtml"));
assert.match(imported, /if\(!sameAccount\(\)\)\{msbQueueVoiceUploadCleanup\(userId,path\);return;\}/,
  "El audio importado debe encolar la limpieza si cambia la cuenta");
assert.match(imported, /if\(metaErr\)\{await msbCleanupVoiceUpload\(userId,path,contextGeneration\);throw metaErr;\}/,
  "Si falla el alta del audio importado, el objeto debe borrarse o quedar en cola");
console.log("MSB voice upload cleanup isolation checks: OK");
