// Contrato de la presentación pública previa al registro (docs/MSB_USER_GROWTH_READINESS_2026-12-27.md, P0).
// Comprueba que la pantalla de acceso explica qué es MSB, mantiene separadas las acciones
// «Crear cuenta nueva» y «Ya tengo una cuenta», explica la verificación de seguridad,
// solo anuncia funciones que existen en la app y no añade rastreadores ni orígenes externos.
import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");

function section(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  assert.ok(start >= 0, "Falta " + startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(end > start, "Falta el cierre de " + startMarker);
  return html.slice(start, end);
}

const choice = section('<div id="authChoice">', '<div id="authForm"');
const form = section('<div id="authForm"', '<div id="passwordRecoveryPanel"');

// 1. Propuesta de valor antes del registro.
assert.match(choice, /<section id="msbPublicIntro"[^>]*aria-labelledby="msbPublicIntroTitle"/, "La presentación debe ser una sección etiquetada");
assert.match(choice, /<h2 id="msbPublicIntroTitle">[^<]{20,90}<\/h2>/, "Debe haber un titular claro de 20 a 90 caracteres");
const benefits = [...choice.matchAll(/<li><span aria-hidden="true">[^<]+<\/span><div><b>([^<]+)<\/b><small>([^<]+)<\/small><\/div><\/li>/g)];
assert.equal(benefits.length, 4, "Debe enumerar exactamente cuatro beneficios");
for (const [, title, text] of benefits) {
  assert.ok(title.length <= 28, "Título de beneficio demasiado largo: " + title);
  assert.ok(text.length <= 90, "Descripción de beneficio demasiado larga: " + text);
}
assert.match(choice, /class="msb-intro-start"><b>Para empezar:<\/b>/, "Debe guiar a la primera acción útil");

// 2. Solo se anuncian funciones que existen en la app.
const featureEvidence = {
  "Pendientes y agenda": ['id="msbWelcome"', "<b>Pendientes</b>", "<b>Agenda</b>"],
  "Estudio con IA": ['id="quizCount"', 'id="quizSource"'],
  "Memoria de voz": ["<b>Memoria de voz</b>", "MediaRecorder"],
  "Captura rápida": ["<b>Captura universal</b>", "MSB te propondrá dónde organizarlo"],
};
for (const [, title] of benefits) {
  const evidence = featureEvidence[title];
  assert.ok(evidence, "Beneficio sin evidencia registrada en la prueba: " + title);
  for (const needle of evidence) assert.ok(html.includes(needle), `«${title}» se anuncia pero falta ${needle} en la app`);
}
assert.doesNotMatch(choice, /gratis|gratuit|ilimitad|\d+\s*(?:usuarios|minutos|segundos)|garantiz/i, "La portada no debe prometer precio, capacidad ni tiempos sin evidencia");

// 3. Dos acciones claras y diferenciadas; la de registro primero para quien llega nuevo.
const register = choice.indexOf('id="authChooseRegister"');
const login = choice.indexOf('id="authChooseLogin"');
assert.ok(register > 0 && login > register, "«Crear cuenta nueva» debe ir antes de «Ya tengo una cuenta»");
assert.match(choice, /id="authChooseRegister" type="button"[^>]*>.*<b>Crear cuenta nueva<\/b>/, "Falta la acción de registro");
assert.match(choice, /id="authChooseLogin" type="button" class="secondary"[^>]*>.*<b>Ya tengo una cuenta<\/b>/, "Falta la acción de inicio de sesión");
assert.match(choice, /role="group" aria-label="Elige cómo entrar"/, "Las acciones deben agruparse con nombre accesible");
assert.ok(choice.indexOf('role="group"') < choice.indexOf('class="msb-intro-list"'), "Las acciones deben ir antes de la lista de beneficios para verse sin desplazarse en móvil");
assert.match(html, /\$\("authChooseLogin"\)\?\.addEventListener\("click",\(\)=>showAuthChoice\("login"\)\)/);
assert.match(html, /\$\("authChooseRegister"\)\?\.addEventListener\("click",\(\)=>showAuthChoice\("register"\)\)/);

// 4. La verificación de seguridad se explica y sigue en el formulario (no se retira).
assert.match(choice, /id="msbIntroTrust"[^>]*>.*verificación de seguridad.*bots/s, "Debe explicar por qué se pide la verificación");
assert.match(choice, /cada cuenta solo ve sus propios datos/, "Debe explicar el aislamiento entre cuentas");
assert.ok(form.includes('id="msbTurnstileContainer"'), "Turnstile debe seguir dentro del formulario de acceso");
assert.match(form, /id="msbTurnstileStatus"[^>]*>Verificación de seguridad requerida/, "El estado de Turnstile debe explicar la verificación");
assert.ok(!choice.includes("msbTurnstileContainer"), "La portada no debe duplicar el widget de Turnstile");

// 5. Sin rastreadores ni orígenes nuevos en la portada; metadatos sociales solo del origen propio.
assert.doesNotMatch(html, /googletagmanager|gtag\(|google-analytics|analytics\.tiktok|ttq\.|fbq\(|connect\.facebook|hotjar|clarity\.ms|segment\.(?:io|com)|mixpanel|posthog/i, "No se permiten rastreadores de adquisición sin revisión de privacidad");
assert.doesNotMatch(choice, /https?:\/\//, "La portada no debe cargar ni enlazar orígenes externos");
const origin = "https://mi-segundo-cerebro-2e2.pages.dev";
const og = Object.fromEntries([...html.matchAll(/<meta property="(og:[a-z_]+)" content="([^"]+)">/g)].map(m => [m[1], m[2]]));
for (const key of ["og:type", "og:title", "og:description", "og:url", "og:image"]) assert.ok(og[key], "Falta " + key);
assert.equal(og["og:url"], origin + "/");
assert.ok(og["og:image"].startsWith(origin + "/"), "og:image debe servirse desde el origen propio");
const imagePath = og["og:image"].slice(origin.length + 1);
assert.ok(fs.existsSync(new URL("./" + imagePath, import.meta.url)), "og:image apunta a un archivo inexistente: " + imagePath);
assert.ok(fs.readFileSync(new URL("./scripts/build_public.sh", import.meta.url), "utf8").includes(imagePath), "og:image debe publicarse en dist/");
assert.match(html, /<meta name="twitter:card" content="summary">/);
const description = html.match(/<meta name="description" content="([^"]+)">/);
assert.ok(description && description[1].length >= 70 && description[1].length <= 160, "La meta description debe tener entre 70 y 160 caracteres");

console.log(`MSB public intro: OK (${benefits.length} beneficios con evidencia, 2 acciones, Turnstile explicado, sin rastreadores)`);
