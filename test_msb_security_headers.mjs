import fs from "node:fs";
import assert from "node:assert/strict";

const headers = fs.readFileSync(new URL("./_headers", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
for (const [label, pattern] of [
  ["X-Content-Type-Options", /X-Content-Type-Options:\s*nosniff/i],
  ["X-Frame-Options", /X-Frame-Options:\s*DENY/i],
  ["Referrer-Policy", /Referrer-Policy:\s*strict-origin-when-cross-origin/i],
  ["HSTS", /Strict-Transport-Security:\s*max-age=31536000/i],
  ["CSP", /Content-Security-Policy:/i]
]) assert.match(headers, pattern, "Falta la cabecera " + label);
for (const [label, pattern] of [
  ["default-src", /default-src 'self'/],
  ["object-src", /object-src 'none'/],
  ["base-uri", /base-uri 'self'/],
  ["frame-ancestors", /frame-ancestors 'none'/],
  ["Supabase", /https:\/\/wgkduvgciqzbvsvwxbvo\.supabase\.co/],
  ["Worker", /https:\/\/msb-ai-api\.cristiandanielrdgz02\.workers\.dev/],
  ["jsDelivr", /https:\/\/cdn\.jsdelivr\.net/],
  ["cdnjs", /https:\/\/cdnjs\.cloudflare\.com/]
]) assert.match(headers, pattern, "Política CSP incompleta: " + label);
for (const origin of ["https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://wgkduvgciqzbvsvwxbvo.supabase.co", "https://msb-ai-api.cristiandanielrdgz02.workers.dev"]) {
  assert.ok(html.includes(origin), "El origen CSP debe corresponder con una dependencia real: " + origin);
}
console.log("MSB web security headers checks: OK");
