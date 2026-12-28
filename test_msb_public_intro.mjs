// Contrato de la entrada pública y de la guía posterior al inicio de sesión.
// Decisión del propietario (PR #50, 2026-12-27):
//   - antes del registro: logo, una frase breve y dos acciones diferenciadas, nada más;
//   - la explicación detallada (Pendientes, Agenda, Estudio, Memoria de voz, Captura) y la
//     primera acción útil van en la bienvenida existente, solo después de autenticarse;
//   - la guía se puede omitir y volver a abrir desde Ayuda; sin duplicar recorridos;
//   - Turnstile, autenticación y demás protecciones intactas; sin rastreadores.
import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const slice = (startMarker, endMarker) => {
  const start = html.indexOf(startMarker);
  assert.ok(start >= 0, "Falta " + startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(end > start, "Falta el cierre de " + startMarker);
  return html.slice(start, end);
};
const gate = slice('<div id="authGate"', '<div id="passwordRecoveryPanel"');
const choice = slice('<div id="authChoice">', '<div id="authForm"');
const form = slice('<div id="authForm"', '<div id="passwordRecoveryPanel"');
const welcome = slice('<div id="msbWelcome"', '<div id="msbHelp"');
const help = slice('<div id="msbHelp"', "</div>\n</div>\n");
const text = s => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// 1. Pantalla pública sencilla: logo, frase breve y dos acciones.
assert.match(gate, /<div class="auth-brand"><img class="logo" src="\/icons\/icon-512\.png[^"]*" alt="[^"]+">/, "Debe mostrarse el logo con texto alternativo");
assert.match(choice, /<h2 id="msbPublicIntroTitle">[^<]{10,60}<\/h2>/, "Debe haber un titular breve");
const lead = choice.match(/<p class="muted msb-intro-lead">([^<]+)<\/p>/);
assert.ok(lead && lead[1].length <= 120, "La frase que explica MSB debe existir y tener 120 caracteres o menos");
assert.ok(text(choice).length <= 330, "La pantalla pública debe ser breve (" + text(choice).length + " caracteres)");
const choiceButtons = [...choice.matchAll(/<button id="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(choiceButtons, ["authChooseRegister", "authChooseLogin"], "Solo dos acciones: «Crear cuenta nueva» y luego «Ya tengo una cuenta»");
assert.match(choice, /<b>Crear cuenta nueva<\/b>/);
assert.match(choice, /class="secondary"[^>]*>.*<b>Ya tengo una cuenta<\/b>/, "Las dos acciones deben diferenciarse visualmente");
assert.match(choice, /role="group" aria-label="Elige cómo entrar"/);
assert.match(html, /\$\("authChooseLogin"\)\?\.addEventListener\("click",\(\)=>showAuthChoice\("login"\)\)/);
assert.match(html, /\$\("authChooseRegister"\)\?\.addEventListener\("click",\(\)=>showAuthChoice\("register"\)\)/);

// 2. La guía detallada NO está antes de autenticarse.
for (const feature of ["Pendientes", "Agenda", "Memoria de voz", "Captura", "msb-guide-step", "msb-intro-list"]) {
  assert.ok(!gate.includes(feature), `La pantalla de acceso no debe explicar «${feature}»: eso va en la bienvenida tras iniciar sesión`);
}
assert.ok(!gate.includes("msbWelcome") && !gate.includes("msbHelp"), "La bienvenida y la ayuda no deben estar dentro de la pantalla de acceso");
assert.match(html, /body:not\(\.authenticated\) #msbCaptureFab,body:not\(\.authenticated\) #msbHelpFab\{display:none!important\}/, "La ayuda flotante solo debe verse con sesión iniciada");
assert.match(html, /window\.msbMaybeShowWelcome=\(\)=>\{\n\s+if\(!document\.body\.classList\.contains\('authenticated'\)\|\|!cloudUser\?\.id\)return;/, "La bienvenida solo se abre con sesión iniciada");
assert.equal((html.match(/welcome\.classList\.add\('open'\)/g) || []).length, 0, "La bienvenida solo se abre con openDialog (gestión de foco)");
assert.equal((html.match(/openDialog\(welcome\b/g) || []).length, 2, "Solo dos caminos abren la bienvenida: primer inicio de sesión y «Ver bienvenida» en Ayuda");
// Accesibilidad de los diálogos: foco dentro al abrir, Tab atrapado, Escape cierra, foco devuelto, foco visible.
assert.match(html, /<h2 id="msbWelcomeTitle" tabindex="-1">/, "El título de la bienvenida recibe el foco al abrir");
assert.match(html, /<h2 id="msbHelpTitle" tabindex="-1">/, "El título de la ayuda recibe el foco al abrir");
assert.match(html, /if\(e\.key==='Escape'\)\{e\.preventDefault\(\);closeDialog\(open\);return;\}/, "Escape cierra el diálogo abierto");
assert.match(html, /else if\(!e\.shiftKey&&document\.activeElement===last\)\{e\.preventDefault\(\);first\.focus\(\);\}/, "Tab no sale del diálogo");
assert.match(html, /button:focus-visible,a:focus-visible,summary:focus-visible,\[role="button"\]:focus-visible\{outline:3px solid #c4b5fd;outline-offset:2px\}/, "Los botones tienen foco visible");

// 3. Bienvenida posterior al registro: las cinco secciones y la primera acción útil, reutilizando la guía existente.
assert.equal((html.match(/id="msbWelcome"/g) || []).length, 1, "No debe duplicarse la bienvenida");
const steps = [...welcome.matchAll(/<div class="msb-guide-step">.*?<b>([^<]+)<\/b>/g)].map(m => m[1]);
for (const name of ["Pendientes", "Agenda", "Estudio", "Memoria de voz"]) assert.ok(steps.includes(name), "La bienvenida debe explicar " + name);
assert.ok(steps.some(s => /Captura/i.test(s)), "La bienvenida debe explicar la captura");
const first = [...welcome.matchAll(/<button type="button" id="(msbWelcomeFirst\w+)"[^>]*data-first-tab="(\w+)" data-first-focus="(\w+)">/g)];
assert.equal(first.length, 2, "La bienvenida debe ofrecer dos primeras acciones útiles");
for (const [, id, tab, focus] of first) {
  assert.match(html, new RegExp(`<section id="${tab}" class="panel">`), `${id} abre una sección inexistente: ${tab}`);
  assert.ok(html.includes(`id="${focus}"`), `${id} enfoca un campo inexistente: ${focus}`);
}
assert.match(html, /welcome\.querySelectorAll\('\[data-first-tab\]'\)\.forEach\(btn=>btn\.addEventListener\('click',\(\)=>\{\n\s+closeWelcome\(\{restore:false\}\);\n\s+if\(typeof showTab==='function'\)showTab\(btn\.dataset\.firstTab\);/, "La primera acción debe cerrar la guía y abrir la sección");

// 4. Se puede omitir y volver a consultar desde Ayuda.
assert.match(welcome, /id="msbWelcomeSkip">Saltar<\/button>/);
assert.match(html, /getElementById\('msbWelcomeSkip'\)\?\.addEventListener\('click',\(\)=>closeWelcome\(\)\)/);
assert.match(help, /id="msbReplayWelcome"[^>]*>Ver bienvenida<\/button>/, "Ayuda debe permitir volver a ver la bienvenida");
assert.match(html, /getElementById\('msbReplayWelcome'\)\?\.addEventListener\('click',\(\)=>\{const back=returnFocus\.get\(help\);closeDialog\(help,\{restore:false\}\);openDialog\(welcome,back\);\}\)/);

// 5. Seguridad intacta: Turnstile sigue en el formulario y su estado explica para qué sirve.
assert.ok(form.includes('id="msbTurnstileContainer"'), "Turnstile debe seguir dentro del formulario de acceso");
assert.match(form, /id="msbTurnstileStatus"[^>]*>Verificación de seguridad requerida/);
assert.ok(!choice.includes("msbTurnstileContainer"), "La portada no debe duplicar el widget de Turnstile");

// 6. Sin rastreadores ni orígenes nuevos; metadatos para compartir solo del origen propio.
assert.doesNotMatch(html, /googletagmanager|gtag\(|google-analytics|analytics\.tiktok|ttq\.|fbq\(|connect\.facebook|hotjar|clarity\.ms|segment\.(?:io|com)|mixpanel|posthog/i, "No se permiten rastreadores sin revisión de privacidad");
assert.doesNotMatch(gate, /https?:\/\//, "La pantalla de acceso no debe cargar ni enlazar orígenes externos");
assert.doesNotMatch(choice, /gratis|gratuit|ilimitad|\d+\s*(?:usuarios|minutos|segundos)|garantiz/i, "Sin promesas de precio, capacidad ni tiempos");
const origin = "https://mi-segundo-cerebro-2e2.pages.dev";
const og = Object.fromEntries([...html.matchAll(/<meta property="(og:[a-z_]+)" content="([^"]+)">/g)].map(m => [m[1], m[2]]));
for (const key of ["og:type", "og:title", "og:description", "og:url", "og:image"]) assert.ok(og[key], "Falta " + key);
assert.equal(og["og:url"], origin + "/");
assert.ok(og["og:image"].startsWith(origin + "/"), "og:image debe servirse desde el origen propio");
const imagePath = og["og:image"].slice(origin.length + 1);
assert.ok(fs.existsSync(new URL("./" + imagePath, import.meta.url)), "og:image apunta a un archivo inexistente: " + imagePath);
assert.ok(fs.readFileSync(new URL("./scripts/build_public.sh", import.meta.url), "utf8").includes(imagePath), "og:image debe publicarse en dist/");
const description = html.match(/<meta name="description" content="([^"]+)">/);
assert.ok(description && description[1].length >= 70 && description[1].length <= 160, "La meta description debe tener entre 70 y 160 caracteres");

// 7. El workflow de calidad ejecuta las pruebas y conserva sus jobs (sin claves duplicadas que GitHub rechaza).
const quality = fs.readFileSync(new URL("./.github/workflows/msb-production-quality.yml", import.meta.url), "utf8");
const jobsBlock = quality.slice(quality.indexOf("\njobs:\n"));
const jobs = [...jobsBlock.matchAll(/^  ([a-z0-9-]+):\s*$/gm)].map(m => m[1]);
for (const job of ["pwa-update-checks", "public-entry-mobile", "schema-restore-smoke"]) assert.equal(jobs.filter(j => j === job).length, 1, "El workflow debe tener una vez el job " + job);
jobs.forEach((job, i) => {
  const start = jobsBlock.indexOf("\n  " + job + ":");
  const end = i + 1 < jobs.length ? jobsBlock.indexOf("\n  " + jobs[i + 1] + ":", start + 1) : jobsBlock.length;
  const body = jobsBlock.slice(start, end);
  assert.equal((body.match(/^    runs-on:/gm) || []).length, 1, `El job ${job} debe tener exactamente un runs-on`);
  assert.ok((body.match(/^    steps:/gm) || []).length <= 1, `El job ${job} tiene steps duplicados`);
});
assert.ok(quality.includes("run: node test_msb_public_intro.mjs") && quality.includes("run: node scripts/e2e_msb_public_entry.mjs"), "La CI debe ejecutar las pruebas de la entrada pública");
console.log(`MSB public entry: OK (portada de ${text(choice).length} caracteres con 2 acciones; bienvenida tras iniciar sesión con ${steps.length} secciones y ${first.length} primeras acciones)`);
