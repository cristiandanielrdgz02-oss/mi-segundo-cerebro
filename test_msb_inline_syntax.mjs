import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let checked = 0;
for (const match of scripts) {
  const attributes = match[1] || "";
  if (/\bsrc\s*=/.test(attributes)) continue;
  const type = attributes.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
  if (type && type !== "text/javascript" && type !== "application/javascript") continue;
  const source = match[2] || "";
  if (!source.trim()) continue;
  try {
    new vm.Script(source, { filename: "index.html:inline-script-" + (checked + 1) });
    checked++;
  } catch (error) {
    throw new Error("Error de sintaxis en un script integrado de index.html: " + error.message, { cause: error });
  }
}
assert.ok(checked > 0, "Debe comprobar al menos un script integrado");
console.log("MSB inline JavaScript syntax checks: OK (" + checked + " scripts)");
