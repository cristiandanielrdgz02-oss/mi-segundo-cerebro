import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8");
const required = ["/", "/index.html", "/js/msb-manifest.js", "/js/msb-brand.js", "/js/msb-app.js", "/js/msb-pwa.js", "/js/msb-responsive.js", "/js/msb-security-ui.js"];

function harness({ failPath = null, networkStatus = 200, throwNetwork = false, cached = {} } = {}) {
  const listeners = new Map();
  const entries = new Map(Object.entries(cached));
  const deleted = [];
  const cache = {
    async put(key, value) { entries.set(typeof key === "string" ? key : key.url, value); },
    async match(key) { return entries.get(typeof key === "string" ? key : key.url) || null; }
  };
  const caches = {
    async open() { return cache; },
    async keys() { return ["msb-shell-v7-3-7", "msb-shell-v7-3-7-r2"]; },
    async delete(key) { deleted.push(key); return true; },
    async match(key) { return cache.match(key); }
  };
  const self = {
    location: { origin: "https://msb.example" },
    clients: { async claim() {} },
    addEventListener(name, callback) { listeners.set(name, callback); },
    skipWaiting() {}
  };
  class MockRequest {
    constructor(input, init = {}) {
      this.url = new URL(typeof input === "string" ? input : input.url, self.location.origin).href;
      this.cache = init.cache || "default";
    }
  }
  const context = {
    self, caches, URL, Request: MockRequest, Response,
    async fetch(input) {
      if (throwNetwork) throw new Error("offline");
      const url = typeof input === "string" ? input : input.url;
      const path = new URL(url, self.location.origin).pathname;
      if (path === failPath) return new Response("missing", { status: 404 });
      return new Response("fresh:" + path, { status: networkStatus });
    }
  };
  vm.runInNewContext(source, context);
  return { listeners, entries, deleted, caches, self };
}

{
  const h = harness();
  let installPromise;
  h.listeners.get("install")({ waitUntil(promise) { installPromise = promise; } });
  await installPromise;
  for (const path of required) {
    assert.ok(h.entries.has(path), "El install debe guardar el recurso esencial " + path);
  }
}

{
  const h = harness({ failPath: "/js/msb-app.js" });
  let installPromise;
  h.listeners.get("install")({ waitUntil(promise) { installPromise = promise; } });
  await assert.rejects(installPromise, /recurso esencial/);
  assert.ok(h.deleted.includes("msb-shell-v7-3-7-r2"), "Debe borrar la caché incompleta si falta un módulo esencial");
}

{
  const h = harness({ networkStatus: 503, cached: {
    "/index.html": new Response("cached html", { status: 200 }),
    "https://msb.example/js/msb-app.js": new Response("cached app", { status: 200 })
  } });
  let navigationResponse;
  h.listeners.get("fetch")({
    request: { method: "GET", url: "https://msb.example/", mode: "navigate", destination: "document" },
    respondWith(promise) { navigationResponse = promise; }
  });
  assert.equal(await (await navigationResponse).text(), "cached html", "La navegación debe usar HTML en caché ante HTTP 503");

  let scriptResponse;
  h.listeners.get("fetch")({
    request: { method: "GET", url: "https://msb.example/js/msb-app.js", mode: "same-origin", destination: "script" },
    respondWith(promise) { scriptResponse = promise; }
  });
  assert.equal(await (await scriptResponse).text(), "cached app", "Los módulos deben usar su copia en caché ante HTTP 503");
}

{
  const h = harness({ throwNetwork: true, cached: {
    "/index.html": new Response("offline html", { status: 200 }),
    "https://msb.example/js/msb-app.js": new Response("offline app", { status: 200 })
  } });
  let navigationResponse;
  h.listeners.get("fetch")({
    request: { method: "GET", url: "https://msb.example/", mode: "navigate", destination: "document" },
    respondWith(promise) { navigationResponse = promise; }
  });
  assert.equal(await (await navigationResponse).text(), "offline html", "La navegación debe recuperarse de caché si la red se corta");

  let scriptResponse;
  h.listeners.get("fetch")({
    request: { method: "GET", url: "https://msb.example/js/msb-app.js", mode: "same-origin", destination: "script" },
    respondWith(promise) { scriptResponse = promise; }
  });
  assert.equal(await (await scriptResponse).text(), "offline app", "Los módulos deben recuperarse de caché si la red se corta");
}

console.log("MSB service worker runtime recovery checks: OK");
