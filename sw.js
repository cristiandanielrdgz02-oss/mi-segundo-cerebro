const CACHE_NAME = "msb-shell-v5-pwa";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/manifest-test.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith("msb-shell-") && k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if(event.data && event.data.type==="SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", event => {
  const req=event.request;
  const url=new URL(req.url);
  if(req.method!=="GET" || url.origin!==self.location.origin) return;
  if(req.mode==="navigate" || url.pathname==="/" || url.pathname.endsWith(".html")){
    event.respondWith((async()=>{
      try{
        const fresh=await fetch(req,{cache:"no-store"});
        const cache=await caches.open(CACHE_NAME);cache.put("/index.html",fresh.clone());
        return fresh;
      }catch(e){return (await caches.match(req)) || caches.match("/index.html");}
    })());
  } else if(["style","script","image","font"].includes(req.destination)){
    event.respondWith((async()=>{
      const cached=await caches.match(req);
      if(cached)return cached;
      try{return await fetch(req);}catch(e){return Response.error();}
    })());
  }
});
