// Comprueba que la carpeta pública (dist/) contiene todo lo que la app carga y
// nada interno del repositorio (documentación, esquema, scripts, pruebas).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const root = path.dirname(new URL(import.meta.url).pathname);
execFileSync("bash", [path.join(root, "scripts/build_public.sh")], { stdio: "pipe" });
const dist = path.join(root, "dist");
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.relative(dist, path.join(dir, e.name))]);
const published = new Set(walk(dist));

// 1. Nada interno se publica.
for (const file of published) {
  assert.doesNotMatch(file, /^(docs|supabase|scripts|\.github)\//, "No publicar " + file);
  assert.doesNotMatch(file, /^test_|\.mjs$|\.py$|\.sql$|\.md$|^MSB_\d|^index \(|^demo$|LEEME/, "No publicar " + file);
}

// 2. Todo lo que la app y el service worker cargan existe en dist/.
const strip = p => p.replace(/^\//, "").split("?")[0];
const required = new Set(["index.html", "sw.js", "_headers"]);
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const shell = sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/);
assert.ok(shell, "Debe existir APP_SHELL en sw.js");
for (const [, p] of shell[1].matchAll(/"([^"]+)"/g)) if (strip(p)) required.add(strip(p));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [, p] of html.matchAll(/(?:href|src)=["'](\/[^"'#]+)["']/g)) required.add(strip(p));
for (const [, p] of html.matchAll(/['"](\/manifest[^'"]*\.webmanifest)[^'"]*['"]/g)) required.add(strip(p));
for (const name of ["manifest.webmanifest", "manifest-test.webmanifest"]) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
  for (const icon of manifest.icons) required.add(strip(icon.src));
}
assert.ok(required.has("manifest-test.webmanifest") && required.has("icons/icon-512.png"), "Debe detectar manifiestos e iconos");
for (const file of required) assert.ok(published.has(file), "Falta en dist/: " + file);

// 3. Cada archivo publicado es idéntico a su origen.
for (const file of published) {
  assert.ok(fs.readFileSync(path.join(dist, file)).equals(fs.readFileSync(path.join(root, file))), "Copia alterada: " + file);
}

// 4. El Worker sirve dist/ y admite vistas previas.
const wrangler = JSON.parse(fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
assert.equal(wrangler.name, "mi-segundo-cerebro");
assert.equal(wrangler.assets.directory, "./dist");
assert.equal(wrangler.main, undefined, "El Worker no debe ejecutar código de servidor");
assert.deepEqual(wrangler.previews, {}, "Debe existir el bloque previews");
assert.ok(fs.readFileSync(path.join(root, ".gitignore"), "utf8").split("\n").includes("dist/"), "dist/ no debe versionarse");

console.log("MSB public build: OK (" + published.size + " archivos publicados, " + required.size + " referencias verificadas)");
