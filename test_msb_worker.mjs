import fs from "node:fs";
import assert from "node:assert/strict";

const worker = fs.readFileSync(new URL("./workers/msb-ai-api/worker.js", import.meta.url), "utf8");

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
assert.ok(worker.includes('{ name: "msb_telemetry_rate_limits", column: "user_id" }'), "La eliminación de cuenta debe borrar también sus límites de telemetría por usuario");
assert.ok(worker.includes('const auth = await authenticate(request, env)'), "Las rutas privadas deben autenticar la sesión");
assert.ok(worker.includes('if (url.pathname === "/account/delete")'), "La eliminación de cuenta debe ser una ruta identificable y revisable");
assert.ok(worker.includes('if (url.pathname === "/admin/stats") return handleMSBAdminStats(auth,env,origin)'), "El panel admin debe pasar por la autorización administrativa");
assert.ok(worker.includes('if (url.pathname === "/telemetry")'), "La telemetría debe tener un manejador separado");
assert.ok(!/SUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves de servicio codificadas en el código");
assert.ok(!/OPENAI_API_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves OpenAI codificadas en el código");
assert.ok(!/GEMINI_API_KEY\s*[:=]\s*["'][^"']+["']/.test(worker), "No debe haber claves Gemini codificadas en el código");

console.log("MSB AI Worker security contract checks: OK");
