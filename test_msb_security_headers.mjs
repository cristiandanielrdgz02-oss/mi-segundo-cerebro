// Contrato de cabeceras de seguridad publicadas en _headers (Cloudflare Pages).
// Impide debilitar la CSP y exige que todo origen externo usado por index.html
// esté permitido de forma explícita (y nada más amplio, como comodines o http:).
import fs from "node:fs";
import assert from "node:assert/strict";

const text = fs.readFileSync("_headers", "utf8");
const block = text.split(/\n(?=\S)/).find(b => b.startsWith("/*"));
assert.ok(block, "_headers debe tener un bloque /*");
const headers = {};
for (const line of block.split("\n").slice(1)) {
  const m = line.match(/^\s+([^:]+):\s*(.*)$/);
  if (m) headers[m[1].toLowerCase()] = m[2].trim();
}

assert.equal(headers["x-content-type-options"], "nosniff");
assert.equal(headers["x-frame-options"], "DENY");
assert.match(headers["strict-transport-security"] || "", /max-age=(\d+)/);
assert.ok(Number(headers["strict-transport-security"].match(/max-age=(\d+)/)[1]) >= 15552000, "HSTS debe durar al menos 180 días");

const csp = headers["content-security-policy"];
assert.ok(csp, "Falta Content-Security-Policy");
const directives = Object.fromEntries(csp.split(";").map(d => d.trim()).filter(Boolean).map(d => {
  const [name, ...values] = d.split(/\s+/);
  return [name, values];
}));

// Directivas que deben ser estrictas.
assert.deepEqual(directives["default-src"], ["'self'"]);
assert.deepEqual(directives["object-src"], ["'none'"]);
assert.deepEqual(directives["base-uri"], ["'self'"]);
assert.deepEqual(directives["form-action"], ["'self'"]);
assert.deepEqual(directives["frame-ancestors"], ["'none'"]);
assert.ok("upgrade-insecure-requests" in directives, "Falta upgrade-insecure-requests");

// Nada de comodines, esquemas amplios ni eval de JavaScript.
for (const [name, values] of Object.entries(directives)) {
  for (const v of values) {
    assert.ok(v !== "*" && !/^https?:$/.test(v) && !/^wss?:$/.test(v) && !v.includes("*"), `${name} contiene un origen demasiado amplio: ${v}`);
    assert.ok(!/^http:\/\//.test(v), `${name} permite http sin cifrar: ${v}`);
  }
  assert.ok(!values.includes("'unsafe-eval'"), `${name} no debe permitir 'unsafe-eval'`);
}

// Todo origen externo de index.html debe estar permitido en la directiva que lo usa.
const html = fs.readFileSync("index.html", "utf8");
const scriptOrigins = new Set([...html.matchAll(/https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|challenges\.cloudflare\.com)\//g)].map(m => "https://" + m[1]));
for (const origin of scriptOrigins) assert.ok(directives["script-src"].includes(origin), `script-src no permite ${origin}`);

const supabaseUrl = html.match(/const SUPABASE_URL = "(https:\/\/[^"]+)";/)[1];
const aiEndpoint = html.match(/https:\/\/msb-ai-api\.[a-z0-9-]+\.workers\.dev/)[0];
for (const origin of [supabaseUrl, supabaseUrl.replace("https://", "wss://"), aiEndpoint]) {
  assert.ok(directives["connect-src"].includes(origin), `connect-src no permite ${origin}`);
}
assert.ok(directives["frame-src"].includes("https://challenges.cloudflare.com"), "Turnstile necesita frame-src");
assert.ok(directives["worker-src"].includes("blob:"), "pdf.js y Tesseract crean workers blob:");

// La CSP no puede permitir orígenes que la app no usa (evita listas que solo crecen).
const known = new Set(["'self'", "'none'", "'unsafe-inline'", "'wasm-unsafe-eval'", "data:", "blob:",
  "https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net", "https://challenges.cloudflare.com",
  "https://tessdata.projectnaptha.com", supabaseUrl, supabaseUrl.replace("https://", "wss://"), aiEndpoint]);
for (const [name, values] of Object.entries(directives)) {
  for (const v of values) assert.ok(known.has(v), `${name} permite un origen no justificado: ${v}`);
}

console.log(`MSB security headers: OK (${Object.keys(directives).length} directivas CSP, HSTS y anti-framing)`);
