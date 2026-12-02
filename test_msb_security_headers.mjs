import fs from "node:fs";
import assert from "node:assert/strict";

const headers = fs.readFileSync(new URL("./_headers", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
for (const [label, pattern] of [
  ["X-Content-Type-Options", /X-Content-Type-Options:\\s*nosniff/i],
  ["X-Frame-Options", /X-Frame-Options:\\s*DENY/i],
  ["Referrer-Policy", /Referrer-Policy:\\s*strict-origin-when-cross-origin/i],
  ["HSTS", /Strict-Transport-Security:\\s*max-age=31536000/i],
  ["CSP", /Content-Security-Policy:/i]
]) assert.match(headers, pattern, "Falta la cabecera " + label);
for (const [label, pattern] of [
  ["default-src", /default-src 'self'/],
  ["object-src", /object-src 'none'/],
  ["base-uri", /base-uri 'self'/],
  ["frame-ancestors", /frame-ancestors 'none'/],
  ["strict script-src", /script-src 'self' 'wasm-unsafe-eval'/],
  ["no inline script attributes", /script-src-attr 'none'/],
  ["no unsafe-inline in script-src", /script-src[^;]*unsafe-inline/],
  ["Supabase", /https:\\/\\/wgkduvgciqzbvsvwxbvo\\.supabase\\.co/],
  ["Worker", /https:\\/\\/msb-ai-api\\.cristiandanielrdgz02\\.workers\\.dev/],
  ["jsDelivr", /https:\\/\\/cdn\\.jsdelivr\\.net/],
  ["cdnjs", /https:\\/\\/cdnjs\\.cloudflare\\.com/]
]) {
  if (label === "no unsafe-inline in script-src") assert.doesNotMatch(headers, pattern, "CSP no debe permitir unsafe-inline en script-src");
  else assert.match(headers, pattern, "Política CSP incompleta: " + label);
}
assert.equal([...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)].filter(m => !/\\bsrc\\s*=/i.test(m[1]||"") && (m[2]||"").trim()).length, 0, "No debe quedar JavaScript inline en index.html");
assert.equal([...html.matchAll(/<[a-z][^>]*\\son[a-z]+\\s*=/gi)].length, 0, "No deben quedar manejadores de eventos inline");
for (const origin of ["https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://wgkduvgciqzbvsvwxbvo.supabase.co", "https://msb-ai-api.cristiandanielrdgz02.workers.dev"]) {
  assert.ok(html.includes(origin), "El origen CSP debe corresponder con una dependencia real: " + origin);
}
for (const file of ["/js/msb-manifest.js","/js/msb-brand.js","/js/msb-app.js","/js/msb-pwa.js","/js/msb-responsive.js","/js/msb-security-ui.js"]) {
  assert.ok(html.includes('src="' + file + '"'), "Falta el script externo " + file);
}
console.log("MSB web security headers checks: OK");
