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
