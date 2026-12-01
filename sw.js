const CACHE_NAME = "msb-shell-v7-3-1";
const APP_SHELL = [
  "/", "/index.html",
  "/manifest.webmanifest?v=7.3.1",
  "/manifest-test.webmanifest?v=7.3.1",
  "/icons/icon-192.svg?v=7.3.1",
  "/icons/icon-512.svg?v=7.3.1",
  "/icons/icon-192.png?v=7.3.1",
  "/icons/icon-512.png?v=7.3.1"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith("msb-shell-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (req.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html")) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: "no-store" });
        if (fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("/index.html", fresh.clone());
        }
        return fresh;
      } catch {
        return (await caches.match(req)) || caches.match("/index.html");
      }
    })());
    return;
  }

  // Código y estilos siempre consultan primero la red para evitar conservar
  // versiones antiguas después de publicar una actualización.
  if (["style", "script"].includes(req.destination)) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: "no-store" });
        if (fresh.ok && fresh.type !== "opaque") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        return (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }

  // Imágenes y fuentes pueden permanecer en caché para mejorar el uso sin conexión.
  if (["image", "font"].includes(req.destination)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh.ok && fresh.type !== "opaque") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        return Response.error();
      }
    })());
  }
});
