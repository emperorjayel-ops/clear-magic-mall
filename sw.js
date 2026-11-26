/* Clear Magic Mall — service worker (open-source pattern: cache-first app shell).
   Caches the shell so the Mall installs and opens fast; orders and
   messages are session state and are never cached here. */
var CACHE = "cmm-shell-v1";
var SHELL = ["./", "./index.html", "./manifest.webmanifest",
  "./vendor/qrcode.js", "./vendor/gsap.min.js", "./vendor/fuse.min.js",
  "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if(k!==CACHE) return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  if(e.request.method!=="GET") return;
  e.respondWith(caches.match(e.request).then(function(hit){
    return hit || fetch(e.request).then(function(res){
      var copy=res.clone();
      caches.open(CACHE).then(function(c){ c.put(e.request, copy); });
      return res;
    });
  }));
});
