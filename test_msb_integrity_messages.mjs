// Etapa 3 — integridad: mensajes comprensibles, tope de transcripciones que no pierde datos
// y envío de cambios pendientes al ocultar o cerrar la app.
import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");

// 1. Los mensajes que ve el usuario no deben exponer detalles internos (RLS, Supabase, CORS…).
{
  const forbidden = /\b(RLS|Supabase|CORS|SMTP|PostgREST|endpoint|payload|bucket)\b|siguiente mejora|Worker de Cloudflare/i;
  // Diagnóstico explícito del botón "Probar conexión" de IA, cubierto por test_msb7_static.mjs.
  const allowed = new Set([
    "El Worker está accesible. Este chequeo no llama a los proveedores; no confirma que análisis o transcripción funcionen.",
    "Primero debemos publicar el Worker de Cloudflare y colocar aquí su dirección.",
    "El Worker devolvió métricas administrativas incompletas.",
  ]);
  const re = /(msbAlert|cloudMessage|showAuthNotice|throw new Error)\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')(?:\s*,\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'))?/g;
  const offending = [];
  let checked = 0;
  for (const m of html.matchAll(re)) {
    for (const lit of [m[2], m[3]].filter(Boolean)) {
      const text = lit.slice(1, -1);
      checked++;
      if (forbidden.test(text) && !allowed.has(text)) offending.push(`${m[1]}: ${text}`);
    }
  }
  assert.ok(checked > 50, `Se esperaban muchos mensajes de usuario, se revisaron ${checked}`);
  assert.deepEqual(offending, [], "Mensajes con detalles internos:\n" + offending.join("\n"));
  assert.ok(!/Comprueba las políticas RLS/.test(html), "El error de sincronización no debe mencionar RLS");
  assert.ok(/Tus cambios siguen guardados en este dispositivo y se volverán a enviar automáticamente/.test(html),
    "El error de sincronización debe tranquilizar: los cambios siguen en el dispositivo");
  assert.ok(/console\.warn\("MSB sync:", e\?\.message \|\| e\)/.test(html), "El detalle técnico debe ir a la consola, no a la pantalla");
}

// 2. Tope local de transcripciones: nunca descarta lo que no llegó a la nube.
{
  const start = html.indexOf("const msbWasCloudSynced = ");
  const end = html.indexOf("\n}", html.indexOf("function msbCapTranscripts(")) + 2;
  assert.ok(start >= 0 && end > start, "Debe existir msbCapTranscripts");
  const ctx = {};
  vm.runInNewContext(html.slice(start, end) + "\nthis.cap = msbCapTranscripts; this.MAX = MSB_TRANSCRIPTS_LOCAL_MAX;", ctx);
  assert.equal(ctx.MAX, 50);
  const t = (i, synced) => ({ client_uid: "u" + i, created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), ...(synced ? { cloudSynced: true } : {}) });
  const synced = Array.from({ length: 60 }, (_, i) => t(i, true));
  const oldLocal = { ...t(-500, false), client_uid: "local-old" };
  const out = ctx.cap([...synced, oldLocal]);
  assert.equal(out.filter(x => x.cloudSynced).length, 50, "Se guardan solo 50 sincronizadas");
  assert.ok(out.some(x => x.client_uid === "local-old"), "Una transcripción sin sincronizar, aunque sea antigua, se conserva");
  assert.equal(out[0].client_uid, "u59", "Orden: más reciente primero");
  assert.ok(!out.some(x => x.client_uid === "u0"), "Se descartan las sincronizadas más antiguas");
  const pending = Array.from({ length: 70 }, (_, i) => t(i, false));
  assert.equal(ctx.cap(pending).length, 70, "Nunca se descartan pendientes aunque superen el tope");
  assert.equal(ctx.cap([]).length, 0);
  assert.ok(!/msb_voice_transcripts[^\n]*\.slice\(0,\s*50\)/.test(html), "No debe quedar el recorte ciego a 50");
  assert.ok(/write\("msb_voice_transcripts",msbCapTranscripts\(saved\)\)/.test(html), "Guardar una transcripción usa el tope seguro");
  assert.ok(/msbCapTranscripts\(msbMergeAcademicRecords\(transcriptRemote/.test(html), "La sincronización usa el tope seguro");
  assert.ok(/Las "\+\(cloudTotal-syncedHere\)\+" anteriores siguen guardadas en tu cuenta/.test(html), "Se avisa de las transcripciones anteriores en la nube");
}

// 3. Al ocultar o cerrar la app se envían los cambios en espera.
{
  assert.ok(/else if \(document\.visibilityState === "hidden"\) msbFlushPendingSync\(\);/.test(html), "visibilitychange oculto debe enviar los cambios");
  assert.ok(/window\.addEventListener\("pagehide", msbFlushPendingSync\);/.test(html), "pagehide debe enviar los cambios");
  const fnStart = html.indexOf("function msbFlushPendingSync()");
  const fn = html.slice(fnStart, html.indexOf("\n}", fnStart) + 2);
  for (const guard of ["!cloudUser", "!cloudSyncTimer", "applyingCloudChanges", "!navigator.onLine"]) {
    assert.ok(fn.includes(guard), "msbFlushPendingSync debe respetar " + guard);
  }
  const run = (state) => {
    const calls = { sync: 0, cleared: 0 };
    const sandbox = { cloudUser: state.user, cloudSyncTimer: state.timer, applyingCloudChanges: false, navigator: { onLine: state.online },
      clearTimeout: () => { calls.cleared++; }, cloudSyncAll: () => { calls.sync++; return Promise.resolve(true); } };
    const result = vm.runInNewContext(fn + "\nmsbFlushPendingSync()", sandbox);
    return { result, ...calls, timerAfter: sandbox.cloudSyncTimer };
  };
  assert.deepEqual(run({ user: { id: "u" }, timer: 7, online: true }), { result: true, sync: 1, cleared: 1, timerAfter: null });
  assert.deepEqual(run({ user: { id: "u" }, timer: null, online: true }), { result: false, sync: 0, cleared: 0, timerAfter: null }, "Sin cambios en espera no sincroniza");
  assert.deepEqual(run({ user: { id: "u" }, timer: 7, online: false }), { result: false, sync: 0, cleared: 0, timerAfter: 7 }, "Sin conexión deja el cambio pendiente");
  assert.deepEqual(run({ user: null, timer: 7, online: true }), { result: false, sync: 0, cleared: 0, timerAfter: 7 }, "Sin sesión no hace nada");
}

console.log("MSB integridad (mensajes, tope de transcripciones, envío al ocultar): OK");
