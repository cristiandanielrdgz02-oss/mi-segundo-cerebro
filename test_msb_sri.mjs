// Toda dependencia externa cargada por la app debe estar fijada a una versión exacta y
// protegida con Subresource Integrity, para que un CDN comprometido o una versión nueva
// no puedan ejecutar código distinto del revisado.
import fs from "node:fs";
import assert from "node:assert/strict";
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const external = [...html.matchAll(/<script\b[^>]*\bsrc="(https?:\/\/[^"]+)"[^>]*>/g)];
assert.ok(external.length >= 2, "Debe detectar los scripts externos");
for (const [tag, src] of external) {
  if (/challenges\.cloudflare\.com\/turnstile\//.test(src)) {
    // Cloudflare exige cargar api.js de Turnstile desde su URL oficial sin versión, copia ni caché.
    continue;
  }
  assert.match(src, /@\d+\.\d+\.\d+\//, "Versión exacta obligatoria: " + src);
  assert.match(tag, /\bintegrity="sha(256|384|512)-[A-Za-z0-9+/=]{40,}"/, "Falta integrity: " + src);
  assert.match(tag, /\bcrossorigin="anonymous"/, "Falta crossorigin=anonymous: " + src);
}
const sb = external.find(([, src]) => src.includes("@supabase/supabase-js@"));
assert.ok(sb && sb[1].endsWith("/dist/umd/supabase.js"), "supabase-js debe cargarse desde su bundle UMD fijado");
// Sin cargas dinámicas de scripts externos sin control.
assert.ok(!/\.src\s*=\s*["']https?:\/\//.test(html), "No se permiten scripts externos inyectados dinámicamente");
console.log("MSB external script pinning and SRI checks: OK (" + external.length + " scripts)");
// Bibliotecas cargadas bajo demanda (lectores de documentos): lista cerrada con integridad.
const mapMatch = html.match(/const MSB_EXTERNAL_SCRIPT_INTEGRITY=Object\.freeze\(\{([^}]*)\}\)/);
assert.ok(mapMatch, "Debe existir la lista cerrada de scripts dinámicos con integridad");
const allowed = Object.fromEntries([...mapMatch[1].matchAll(/'([^']+)':'([^']+)'/g)].map(m => [m[1], m[2]]));
const dynamic = [...html.matchAll(/loadExternalScript\('([^']+)'/g)].map(m => m[1]);
assert.ok(dynamic.length >= 4, "Debe detectar los lectores cargados bajo demanda");
for (const src of dynamic) {
  assert.match(allowed[src] || "", /^sha(256|384|512)-[A-Za-z0-9+/=]{40,}$/, "Script dinámico sin integridad: " + src);
  assert.match(src, /\/\d+\.\d+\.\d+\//, "Versión exacta obligatoria: " + src);
}
const loader = html.match(/function loadExternalScript\([\s\S]*?document\.head\.append\(sc\)/)[0];
assert.ok(/if\(!integrity\)return reject/.test(loader), "El cargador debe rechazar URLs fuera de la lista");
assert.ok(/sc\.integrity=integrity/.test(loader) && /sc\.crossOrigin='anonymous'/.test(loader), "El cargador debe aplicar SRI y CORS");
console.log("MSB on-demand library SRI checks: OK (" + dynamic.length + " libraries)");
