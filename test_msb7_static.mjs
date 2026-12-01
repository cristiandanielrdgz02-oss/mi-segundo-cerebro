import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const worker=fs.readFileSync(new URL('./worker.js',import.meta.url),'utf8');
assert.equal((html.match(/msbCaptureFab'\)\.addEventListener\('click'/g)||[]).length,1,'Debe existir un solo listener del FAB');
assert.match(html,/body:not\(\.authenticated\) #msbCaptureFab/,'FAB debe ocultarse sin sesión');
assert.match(html,/event === "PASSWORD_RECOVERY"/,'Debe manejar recuperación');
assert.match(worker,/version: "7\.0-preview"/,'Worker debe anunciar preview');
assert.doesNotMatch(worker,/version: "6\.[01]"/,'No debe conservar versión 6.x en health/root');
console.log('MSB 7.0 static checks: OK');

assert.match(worker,/authCode === "session_not_found"/,'Debe identificar sesiones inexistentes');
assert.match(worker,/response.status === 429/,'Debe distinguir el rate limit de autenticación');
assert.match(worker,/app_version:appVersion/,'Debe conservar la versión real de la app en telemetría');
assert.match(worker,/MSB provider fallback/,'Debe registrar el proveedor de respaldo sin volcar el mensaje crudo');
const sw=fs.readFileSync(new URL('./sw.js',import.meta.url),'utf8');
assert.match(sw,/msb-shell-v7-3-1/,'Debe incrementar la caché al publicar');
assert.match(sw,/fetch\(req, \{ cache: "no-store" \}\)/,'JS/CSS deben comprobar la versión de red antes de usar caché');
console.log('MSB hardening regression checks: OK');

const redirects=fs.readFileSync(new URL('./_redirects',import.meta.url),'utf8');
assert.match(redirects,/^\/worker\.js \/index\.html 404/m,'El código fuente del Worker no debe publicarse como archivo público');
