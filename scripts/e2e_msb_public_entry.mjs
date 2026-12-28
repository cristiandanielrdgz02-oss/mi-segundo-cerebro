// E2E de la ENTRADA PÚBLICA de MSB (pantalla previa al registro) en Chromium, en móvil y escritorio.
//
// No necesita Supabase ni toca producción:
//   - se sirve dist/index.html con SUPABASE_URL apuntando a un puerto local cerrado;
//   - se aplica la CSP publicada en dist/_headers (con ese origen local);
//   - supabase-js se sirve desde node_modules (verificado contra el SRI) y Turnstile con un stub;
//   - cualquier otra petición externa se bloquea y se informa;
//   - los service workers están bloqueados.
//
// Comprueba, en cada dispositivo: portada sencilla (logo, frase y dos acciones) sin la guía
// detallada, que solo aparece tras iniciar sesión (eso lo prueba e2e_msb_real_app_sync.mjs), sin desbordamiento
// horizontal, objetivos táctiles de al menos 44 px, orden «Crear cuenta nueva» → «Ya tengo una
// cuenta», recorrido de registro e inicio de sesión con Turnstile presente, vuelta atrás,
// orden de foco con teclado, y ausencia de errores de página y violaciones CSP.
//
// Variables: MSB_E2E_DIST (por defecto ./dist), MSB_E2E_SUPABASE_UMD, MSB_E2E_SCREENSHOTS (carpeta opcional).
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { chromium, devices } = require("playwright");
const DIST = path.resolve(process.env.MSB_E2E_DIST || "dist");
const UMD = path.resolve(process.env.MSB_E2E_SUPABASE_UMD || require.resolve("@supabase/supabase-js").replace(/dist[\\/].*$/, "dist/umd/supabase.js"));
const SHOTS = process.env.MSB_E2E_SCREENSHOTS ? path.resolve(process.env.MSB_E2E_SCREENSHOTS) : "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

// ---------- App servida sin backend ----------
const PROD_URL = "https://wgkduvgciqzbvsvwxbvo.supabase.co";
const LOCAL_SUPABASE = "http://127.0.0.1:9";
let html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const urlDecl = /const SUPABASE_URL = "[^"]+";/g;
assert.equal((html.match(urlDecl) || []).length, 1, "Debe existir una sola declaración de SUPABASE_URL");
html = html.replace(urlDecl, `const SUPABASE_URL = ${JSON.stringify(LOCAL_SUPABASE)};`);
assert.ok(!html.includes(PROD_URL), "La app de prueba no debe apuntar a la URL de producción");
const sri = html.match(/supabase-js@[\d.]+\/dist\/umd\/supabase\.js" integrity="(sha384-[^"]+)"/);
assert.ok(sri, "index.html debe cargar supabase-js con SRI");
const UMD_SOURCE = fs.readFileSync(UMD);
assert.equal("sha384-" + createHash("sha384").update(UMD_SOURCE).digest("base64"), sri[1], "El bundle UMD local no coincide con el SRI de index.html");

const headerBlock = fs.readFileSync(path.join(DIST, "_headers"), "utf8").split(/\n(?=\S)/).find(b => b.startsWith("/*")) || "";
const cspLine = headerBlock.split("\n").find(l => /^\s+Content-Security-Policy:/.test(l));
assert.ok(cspLine, "dist/_headers debe publicar Content-Security-Policy");
const CSP = cspLine.replace(/^\s+Content-Security-Policy:\s*/, "")
  .replaceAll("wss://wgkduvgciqzbvsvwxbvo.supabase.co", "ws://127.0.0.1:9")
  .replaceAll(PROD_URL, LOCAL_SUPABASE)
  .replace(/;\s*upgrade-insecure-requests/, "");
assert.ok(!CSP.includes("supabase.co"), "La CSP de prueba no debe apuntar a producción");

const mime = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/" || p === "/index.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": CSP }); return res.end(html); }
  const file = path.join(DIST, path.normalize(p).replace(/^(\.\.[\/\\])+/, ""));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const APP = "http://127.0.0.1:" + server.address().port + "/";

const TURNSTILE_STUB = `window.turnstile={_n:0,render(el,o){this._o=o;const d=document.createElement('div');d.setAttribute('data-e2e-turnstile','');d.style.cssText='width:300px;max-width:100%;height:65px';el.appendChild(d);return ++this._n;},reset(){const o=this._o;if(o&&typeof o.callback==='function')setTimeout(()=>o.callback('e2e-token-no-valido'),50);},remove(){},getResponse(){return ''}};`;

const viewports = [
  { label: "móvil pequeño (iPhone SE)", options: devices["iPhone SE"], mobile: true },
  { label: "móvil Android (Pixel 7)", options: devices["Pixel 7"], mobile: true },
  { label: "escritorio 1280×800", options: { viewport: { width: 1280, height: 800 } }, mobile: false },
];

const results = [];
const blockedHosts = new Map();
const browser = await chromium.launch();
let failed = false;
try {
  for (const vp of viewports) {
    const context = await browser.newContext({ ...vp.options, serviceWorkers: "block", locale: "es-HN" });
    await context.route("**/*", route => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1" && u.port === String(server.address().port)) return route.continue();
      if (u.hostname === "cdn.jsdelivr.net" && u.pathname.startsWith("/npm/@supabase/supabase-js")) return route.fulfill({ status: 200, contentType: "text/javascript", body: UMD_SOURCE });
      if (u.hostname === "challenges.cloudflare.com" && u.pathname.startsWith("/turnstile/")) return route.fulfill({ status: 200, contentType: "text/javascript", body: TURNSTILE_STUB });
      blockedHosts.set(u.host, (blockedHosts.get(u.host) || 0) + 1);
      return route.abort("blockedbyclient");
    });
    const page = await context.newPage();
    const pageErrors = [], cspViolations = [];
    page.on("pageerror", e => pageErrors.push(e.message));
    page.on("console", m => { if (/Content Security Policy/i.test(m.text())) cspViolations.push(m.text().slice(0, 240)); });

    const check = async (name, fn) => {
      const t = Date.now();
      try { await fn(); results.push({ ok: true, name: vp.label + " — " + name, ms: Date.now() - t }); }
      catch (e) { failed = true; results.push({ ok: false, name: vp.label + " — " + name, error: e.message.split("\n")[0] }); }
    };

    await page.goto(APP, { waitUntil: "domcontentloaded" });

    await check("La presentación pública se ve antes de elegir", async () => {
      await page.waitForSelector("#authChoice:not(.hidden) #msbPublicIntro", { state: "visible", timeout: 15000 });
      assert.ok(await page.isVisible("#msbPublicIntroTitle"), "Titular no visible");
      assert.ok(await page.isVisible("#authGate .auth-brand img.logo"), "Logo no visible");
      assert.ok(await page.isVisible("#msbPublicIntro .msb-intro-lead"), "Frase que explica MSB no visible");
      assert.ok(await page.isHidden("#authForm"), "El formulario no debe mostrarse antes de elegir");
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, vp.label.replace(/[^\wáéíóúñ]+/gi, "_") + "-intro.png"), fullPage: true });
    });

    await check("La guía detallada no se muestra antes de autenticarse", async () => {
      assert.ok(await page.isHidden("#msbWelcome"), "La bienvenida no debe abrirse sin sesión");
      assert.ok(await page.isHidden("#msbHelp"), "La ayuda no debe abrirse sin sesión");
      assert.ok(await page.isHidden("#msbHelpFab"), "El botón de ayuda no debe verse sin sesión");
      const visible = await page.evaluate(() => document.getElementById("authGate").innerText);
      for (const word of ["Pendientes", "Agenda", "Memoria de voz", "Captura"]) assert.ok(!visible.includes(word), `La portada no debe explicar «${word}»`);
      assert.equal(await page.evaluate(() => document.body.classList.contains("authenticated")), false);
    });

    await check("Sin desbordamiento horizontal y legible", async () => {
      const clipped = await page.evaluate(() => {
        const card = document.querySelector("#authGate .auth-card").getBoundingClientRect();
        return [...document.querySelectorAll("#authChoice *")].filter(e => e.getClientRects().length)
          .filter(e => { const r = e.getBoundingClientRect(); return r.right > Math.min(card.right, window.innerWidth) + 1 || r.left < Math.max(card.left, 0) - 1; })
          .slice(0, 3).map(e => e.id || e.className || e.tagName);
      });
      assert.deepEqual(clipped, [], "Contenido fuera de la tarjeta o de la pantalla");
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth,
        minFont: Math.min(...[...document.querySelectorAll("#authChoice small, #authChoice p, #authChoice b")].map(e => parseFloat(getComputedStyle(e).fontSize))) }));
      assert.ok(m.sw <= m.w + 1, `Desborda horizontalmente: ${m.sw}px > ${m.w}px`);
      assert.ok(m.minFont >= 12, "Texto demasiado pequeño: " + m.minFont + "px");
    });

    await check("Acciones diferenciadas, en orden y con tamaño táctil suficiente", async () => {
      const reg = await page.locator("#authChooseRegister").boundingBox();
      const log = await page.locator("#authChooseLogin").boundingBox();
      assert.ok(reg && log, "Botones sin caja visible");
      for (const [n, b] of [["registro", reg], ["inicio de sesión", log]]) assert.ok(b.height >= 44 && b.width >= 44, `Botón de ${n} menor de 44 px`);
      if (vp.mobile) assert.ok(reg.y + reg.height <= log.y + 1, "En móvil, «Crear cuenta nueva» debe ir encima");
      else assert.ok(reg.x + reg.width <= log.x + 1, "En escritorio, «Crear cuenta nueva» debe ir a la izquierda");
      const vh = await page.evaluate(() => window.innerHeight);
      assert.ok(log.y + log.height <= vh, `Las dos acciones deben verse sin desplazarse (terminan en ${Math.round(log.y + log.height)} px, pantalla de ${vh} px)`);
      assert.match(await page.locator("#authChooseRegister").innerText(), /Crear cuenta nueva/);
      assert.match(await page.locator("#authChooseLogin").innerText(), /Ya tengo una cuenta/);
      assert.equal(await page.getByRole("group", { name: "Elige cómo entrar" }).getByRole("button").count(), 2);
    });

    await check("Teclado: el foco llega a registro antes que a inicio de sesión", async () => {
      const order = [];
      for (let i = 0; i < 25 && order.length < 2; i++) {
        await page.keyboard.press("Tab");
        const id = await page.evaluate(() => document.activeElement?.id || "");
        if ((id === "authChooseRegister" || id === "authChooseLogin") && !order.includes(id)) order.push(id);
      }
      assert.deepEqual(order, ["authChooseRegister", "authChooseLogin"]);
    });

    await check("Crear cuenta: formulario completo con verificación de seguridad", async () => {
      await page.click("#authChooseRegister");
      await page.waitForSelector("#authForm:not(.hidden)", { state: "visible" });
      assert.ok(await page.isHidden("#authChoice"), "La presentación debe ocultarse al elegir");
      assert.equal((await page.locator("#authFormTitle").innerText()).trim(), "Crear mi cuenta");
      for (const sel of ["#cloudFullName", "#cloudEmail", "#cloudPassword", "#cloudPasswordConfirm", "#cloudSignUp"]) assert.ok(await page.isVisible(sel), sel + " no visible");
      assert.ok(await page.isHidden("#cloudSignIn"), "En registro no debe verse «Iniciar sesión»");
      assert.ok(await page.isHidden("#authForgotPassword"), "En registro no debe ofrecerse «Olvidé mi contraseña»");
      assert.ok(!(await page.getAttribute("#cloudSignUp", "class") || "").includes("secondary"), "«Crear mi cuenta» debe ser la acción principal");
      const full = await page.evaluate(() => { const e = document.getElementById("cloudSignUp"); return e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width; });
      assert.ok(full > 0.95, "«Crear mi cuenta» debe ocupar todo el ancho (ocupa " + Math.round(full * 100) + "%)");
      await page.waitForSelector("#msbTurnstileContainer [data-e2e-turnstile]", { state: "attached", timeout: 10000 });
      assert.match(await page.locator("#msbTurnstileStatus").innerText(), /verificación|Verificación/);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, vp.label.replace(/[^\wáéíóúñ]+/gi, "_") + "-registro.png"), fullPage: true });
      const m = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(m <= 1, "El formulario de registro desborda horizontalmente");
    });

    await check("Volver devuelve a la presentación sin conservar contraseñas", async () => {
      await page.fill("#cloudPassword", "no-se-conserva");
      await page.click("#authBackChoice");
      await page.waitForSelector("#authChoice:not(.hidden) #msbPublicIntro", { state: "visible" });
      assert.equal(await page.inputValue("#cloudPassword"), "");
    });

    await check("Ya tengo una cuenta: formulario de acceso sin campos de registro", async () => {
      await page.click("#authChooseLogin");
      await page.waitForSelector("#authForm:not(.hidden)", { state: "visible" });
      assert.equal((await page.locator("#authFormTitle").innerText()).trim(), "Iniciar sesión");
      assert.ok(await page.isVisible("#cloudSignIn"));
      for (const sel of ["#cloudFullName", "#cloudPasswordConfirm", "#cloudSignUp"]) assert.ok(await page.isHidden(sel), sel + " no debe verse al iniciar sesión");
      assert.ok(await page.isVisible("#authForgotPassword"), "Debe ofrecer recuperar la contraseña");
      const fullLogin = await page.evaluate(() => { const e = document.getElementById("cloudSignIn"); return e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width; });
      assert.ok(fullLogin > 0.95, "«Iniciar sesión» debe ocupar todo el ancho (ocupa " + Math.round(fullLogin * 100) + "%)");
      assert.equal(await page.locator("#msbTurnstileContainer").count(), 1);
    });

    await check("Estado de error al iniciar sesión: mensaje visible, botón reactivado y datos conservados", async () => {
      await page.click("#cloudSignIn");
      assert.match(await page.locator("#authMessage").innerText(), /Escribe tu correo y contraseña/, "Sin datos debe pedir correo y contraseña");
      await page.fill("#cloudEmail", "persona@example.test");
      await page.fill("#cloudPassword", "Contraseña-de-prueba-1");
      await page.click("#cloudSignIn");
      // Sin token de Turnstile y sin servidor de cuentas alcanzable, el intento debe fallar con un mensaje.
      await page.waitForFunction(() => !document.getElementById("cloudSignIn").disabled, null, { timeout: 20000 });
      const msg = (await page.locator("#authMessage").innerText()).trim();
      assert.ok(msg && !/^Iniciando sesión/.test(msg), "Debe quedar un mensaje de error visible, no «Iniciando sesión…» (" + msg + ")");
      assert.equal(await page.inputValue("#cloudEmail"), "persona@example.test", "El correo se conserva tras el error");
      if (await page.isVisible("#authNotice")) {
        const close = page.locator("#authNotice button").first();
        await close.click();
        assert.ok(await page.isHidden("#authNotice"), "El aviso de error se puede cerrar");
      }
      assert.ok(await page.isVisible("#cloudSignIn") && await page.isEnabled("#cloudSignIn"), "Se puede volver a intentar");
    });

    await check("Contraste de texto suficiente en la portada y el formulario (WCAG AA)", async () => {
      // Mide el contraste contra los píxeles reales del fondo (los fondos son degradados):
      // se ocultan los textos, se captura la pantalla y se muestrea el fondo detrás de cada texto.
      const measure = async () => {
        const items = await page.evaluate(() => {
          const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
          const own = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          return [...document.querySelectorAll("#authGate *")]
            .filter(e => own(e) && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.closest("[data-e2e-turnstile]"))
            .map(e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 30), fg: parse(cs.color), size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight), x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })
            .filter(i => i.fg && i.w > 2 && i.h > 2);
        });
        await page.addStyleTag({ content: "#authGate,#authGate *{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}#authGate ::placeholder{color:transparent!important}" }).then(h => page.evaluate(el => el.id = "e2e-hide-text", h));
        const shot = (await page.screenshot({ type: "png", fullPage: true })).toString("base64");
        await page.evaluate(() => document.getElementById("e2e-hide-text")?.remove());
        return page.evaluate(async ({ items, shot }) => {
          const img = new Image(); img.src = "data:image/png;base64," + shot; await img.decode();
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
          const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0);
          const k = img.width / document.documentElement.scrollWidth;
          const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
          return items.map(i => {
            let worst = Infinity;
            for (let gx = 1; gx <= 5; gx++) for (let gy = 1; gy <= 3; gy++) {
              const px = Math.min(img.width - 1, Math.round((i.x + i.w * gx / 6) * k)), py = Math.min(img.height - 1, Math.round((i.y + i.h * gy / 4) * k));
              const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
              const a = i.fg.a; const fg = { r: i.fg.r * a + r * (1 - a), g: i.fg.g * a + g * (1 - a), b: i.fg.b * a + b * (1 - a) };
              const L1 = lum(fg), L2 = lum({ r, g, b }); worst = Math.min(worst, (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05));
            }
            const large = i.size >= 24 || (i.weight >= 700 && i.size >= 18.66);
            return { text: i.text, ratio: Math.round(worst * 100) / 100, need: large ? 3 : 4.5 };
          });
        }, { items, shot });
      };
      const all = [];
      await page.click("#authBackChoice");
      await page.waitForSelector("#authChoice:not(.hidden) #msbPublicIntro", { state: "visible" });
      all.push(...await measure());
      await page.click("#authChooseRegister");
      await page.waitForSelector("#authForm:not(.hidden)", { state: "visible" });
      all.push(...await measure());
      const measured = all.filter(x => !x.skipped);
      assert.ok(measured.length >= 8, "Se esperaban al menos 8 textos medidos, hubo " + measured.length);
      const bad = measured.filter(x => x.ratio < x.need);
      assert.deepEqual(bad, [], "Textos con contraste insuficiente: " + JSON.stringify(bad));
      if (process.env.MSB_E2E_DEBUG) console.log(JSON.stringify(all));
    });

    await check("Objetivos táctiles del formulario de al menos 44 px", async () => {
      // El paso anterior deja abierto el formulario de registro.
      const small = await page.evaluate(() => [...document.querySelectorAll("#authGate button,#authGate input:not([type=hidden]),#authGate a")]
        .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
        .map(e => ({ id: e.id || e.textContent.trim().slice(0, 20), h: Math.round(e.getBoundingClientRect().height) }))
        .filter(x => x.h < 44));
      assert.deepEqual(small, [], "Controles por debajo de 44 px: " + JSON.stringify(small));
    });

    await check("Sin errores de página ni violaciones CSP", async () => {
      assert.deepEqual(pageErrors, [], "Errores de página: " + JSON.stringify(pageErrors.slice(0, 5)));
      assert.deepEqual(cspViolations, [], "Violaciones CSP: " + JSON.stringify(cspViolations.slice(0, 5)));
    });
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}

for (const r of results) console.log(r.ok ? "✅" : "❌", r.name, r.ok ? `(${r.ms} ms)` : "— " + r.error);
if (blockedHosts.size) console.log("Peticiones externas bloqueadas:", JSON.stringify(Object.fromEntries(blockedHosts)));
console.log(`MSB entrada pública: ${results.filter(r => r.ok).length}/${results.length} comprobaciones`);
if (failed) process.exit(1);
