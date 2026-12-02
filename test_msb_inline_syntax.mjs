import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
let inline = 0;
for (const match of scripts) {
  const attributes = match[1] || "";
  if (/\\bsrc\\s*=/.test(attributes)) continue;
  const type = attributes.match(/\\btype\\s*=\\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
  if (type && type !== "text/javascript" && type !== "application/javascript") continue;
  if ((match[2] || "").trim()) inline++;
}
assert.equal(inline, 0, "La aplicación no debe conservar scripts JavaScript inline");

const jsDir = new URL("./js/", import.meta.url);
const files = fs.readdirSync(jsDir).filter(name => name.endsWith(".js")).sort();
assert.ok(files.length >= 6, "Deben existir los módulos JavaScript externos de MSB");
for (const name of files) {
  const source = fs.readFileSync(new URL(name, jsDir), "utf8");
  try {
    new vm.Script(source, { filename: "js/" + name });
  } catch (error) {
    throw new Error("Error de sintaxis en js/" + name + ": " + error.message, { cause: error });
  }
}
console.log("MSB external JavaScript syntax checks: OK (" + files.length + " files; 0 inline scripts)");
