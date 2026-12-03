import fs from "node:fs";
import assert from "node:assert/strict";

const worker = fs.readFileSync(new URL("./workers/msb-ai-api/worker.js", import.meta.url), "utf8");
assert.ok(worker.includes('if (depth > 6) throw new Error("Storage folder nesting exceeds the safe deletion limit")'), "No debe declarar éxito si la profundidad supera el límite de borrado");
assert.ok(worker.includes('if (!Array.isArray(items)) throw new Error("Invalid Storage listing response")'), "Una respuesta inválida de Storage no debe interpretarse como una carpeta vacía");
assert.ok(worker.includes('throw new Error("Invalid Storage item name")'), "Un elemento Storage mal formado no debe omitirse silenciosamente durante la eliminación");

assert.ok(worker.includes('const APP_ORIGIN = "https://mi-segundo-cerebro-2e2.pages.dev"'), "CORS debe reconocer el origen de producción exacto");
assert.ok(worker.includes('u.protocol !== "https:" || u.port || u.username || u.password'), "Los previews permitidos deben usar HTTPS y no aceptar puertos ni credenciales");
assert.ok(worker.includes('".mi-segundo-cerebro-2e2.pages.dev"'), "CORS de preview debe limitarse al dominio Pages del proyecto");
assert.doesNotMatch(worker, /Access-Control-Allow-Origin["']?\s*:\s*["']\*["']/, "CORS no debe permitir cualquier origen");
assert.ok(worker.includes('"/auth/v1/user"'), "El Worker debe validar el token contra Supabase Auth");
assert.ok(worker.includes('Authorization: "Bearer " + token'), "La validación debe usar el token de la sesión");
assert.ok(worker.includes('const MAX_REQUEST_BYTES = 30 * 1024 * 1024'), "Debe existir un límite global de cuerpo");
assert.ok(worker.includes('const MAX_IMAGE_BYTES = 8 * 1024 * 1024'), "Las imágenes deben tener un límite de tamaño");
assert.ok(worker.includes('const MAX_AUDIO_BYTES = 20 * 1024 * 1024'), "El audio debe tener un límite de tamaño");
assert.ok(worker.includes("async function readBoundedText"), "Los cuerpos deben leerse con límite real, no solo Content-Length");
assert.ok(worker.includes('const key=String(env.SUPABASE_SERVICE_ROLE_KEY||"").trim()'), "La clave privilegiada debe proceder del entorno del Worker");
assert.ok(worker.includes('return ["owner","admin"].includes(role) ? role : null'), "Las métricas administrativas deben comprobar rol en la base de datos");
assert.ok(worker.includes('user_id:auth.user.id'), "La telemetría debe atribuirse al usuario autenticado, no al body");
assert.ok(worker.includes('if (confirmation?.confirm !== true)'), "La eliminación de cuenta debe requerir confirmación explícita");
assert.ok(worker.includes('owners.some(owner => owner?.user_id === userId) && owners.length <= 1'), "La última cuenta propietaria no debe poder eliminarse sin transferir la propiedad");
assert.ok(worker.includes('Transfiere la propiedad a otro administrador primero.'), "La eliminación de la última cuenta propietaria debe explicar cómo proceder");
assert.ok(worker.includes('{ name: "msb_telemetry_rate_limits", column: "user_id" }'), "La eliminación de cuenta debe borrar también sus límites de telemetría por usuario");
assert.ok(worker.includes('const auth = await authenticate(request, env)'), "Las rutas privadas deben autenticar la sesión");
assert.ok(worker.includes('if (url.pathname === "/account/delete")'), "La eliminación de cuenta debe ser una ruta identificable y revisable");
assert.ok(worker.includes('if (url.pathname === "/admin/stats") return handleMSBAdminStats(auth,env,origin)'), "El panel admin debe pasar por la autorización administrativa");
assert.ok(worker.includes('(url.pathname === "/admin/stats" && request.method !== "GET")'), "El endpoint admin no debe aceptar POST");
assert.ok(worker.includes('if (url.pathname === "/telemetry")'), "La telemetría debe tener un manejador separado");
assert.ok(!/SUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves de servicio codificadas en el código");
assert.ok(!/OPENAI_API_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves OpenAI codificadas en el código");
assert.ok(!/GEMINI_API_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves Gemini codificadas en el código");


const deletionInventory = worker.match(/const tables = \[([\s\S]*?)\n  \];/)?.[1];
assert.ok(deletionInventory, "Debe existir un inventario explícito de tablas para eliminar");
const deletionEntries = [...deletionInventory.matchAll(/\{ name: "([^"]+)", column: "([^"]+)" \}/g)];
const deletionColumns = Object.fromEntries(deletionEntries.map(([, table, column]) => [table, column]));
const expectedDeletionColumns = {
  attachments: "user_id",
  class_schedule: "user_id",
  msb_admins: "user_id",
  msb_ai_usage_events: "user_id",
  msb_files: "user_id",
  msb_quizzes: "user_id",
  msb_telemetry_events: "user_id",
  msb_telemetry_rate_limits: "user_id",
  msb_user_entitlements: "user_id",
  msb_user_state: "user_id",
  msb_voice_transcripts: "user_id",
  profiles: "id",
  study_sessions: "user_id",
  study_topics: "user_id",
  subjects: "user_id",
  tasks: "user_id",
  voice_recordings: "user_id"
};
assert.deepEqual(deletionColumns, expectedDeletionColumns, "El borrado de cuentas debe cubrir todas las tablas públicas actuales con su columna de propietario");
assert.ok(worker.includes('for (const bucket of ["msb-files", "voice-recordings"])'), "El borrado de cuentas debe incluir ambos buckets privados");
assert.ok(worker.indexOf('for (const bucket of ["msb-files", "voice-recordings"])') < worker.indexOf('base + "/auth/v1/admin/users/"'), "La identidad Auth solo debe eliminarse después de limpiar Storage");
assert.ok(worker.includes("async function listStoragePaths"), "El borrado de Storage debe enumerar archivos recursivamente y paginar");

console.log("MSB AI Worker security contract checks: OK");

assert.ok(worker.includes("function base64ByteLength(value)"), "Los datos Base64 deben validarse antes de enviarse a proveedores");
assert.ok(worker.includes("value.length % 4 !== 0"), "Debe rechazarse Base64 truncado o con longitud inválida");
assert.ok(worker.includes("return (value.length / 4) * 3 - padding"), "El tamaño se debe calcular sobre bytes decodificados, no caracteres Base64");
assert.equal((worker.match(/base64ByteLength\(body\.data\) > MAX_AUDIO_BYTES/g) || []).length, 2, "Gemini y OpenAI deben aplicar el límite binario de audio");
assert.ok(worker.includes("base64ByteLength(image.data) > MAX_IMAGE_BYTES"), "Las imágenes deben aplicar el límite binario exacto");
