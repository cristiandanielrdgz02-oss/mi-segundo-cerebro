import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const plan = fs.readFileSync(new URL("./CAPACITOR_READINESS.md", import.meta.url), "utf8");

assert.ok(html.includes("const isMSBNativeApp=()=>Boolean(window.Capacitor?.isNativePlatform?.()"), "Debe detectar el runtime nativo sin requerir Capacitor en web");
assert.ok(html.includes("if(!isMSBNativeApp() && 'serviceWorker' in navigator"), "No debe registrar el Service Worker web en Capacitor");
assert.ok(html.includes("if(isMSBNativeApp())return;"), "No debe ofrecer instalación PWA dentro de Capacitor");
assert.ok(html.includes("navigator.serviceWorker.register('/sw.js'"), "Debe conservar el registro SW para navegadores web");
assert.ok(html.includes("localStorageKeyForUser"), "Debe conservar el aislamiento local por cuenta");
assert.ok(plan.includes("deep links") && plan.includes("Supabase Auth"), "Debe documentar el bloqueo de redirecciones de autenticación nativa");
assert.ok(plan.includes("No borrar ni sobrescribir datos existentes"), "La migración debe proteger los datos locales");
console.log("MSB Capacitor readiness checks: OK");
