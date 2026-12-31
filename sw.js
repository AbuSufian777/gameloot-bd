const CACHE="gameloot-bd-v3";
const ASSETS=["./","index.html","app.js","manifest.webmanifest","icons/icon.svg","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return; // never cache other sites
  if(e.request.mode==="navigate"){
    // Page: fresh when online, cached shell when offline.
    e.respondWith(fetch(e.request).then(r=>{
      if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put("index.html",c));}
      return r;
    }).catch(()=>caches.match("index.html")));
    return;
  }
  // Assets: serve cache instantly, refresh in the background (faster repeat loads).
  e.respondWith(caches.match(e.request).then(hit=>{
    const refresh=fetch(e.request).then(r=>{
      if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}
      return r;
    }).catch(()=>hit);
    return hit||refresh;
  }));
});
