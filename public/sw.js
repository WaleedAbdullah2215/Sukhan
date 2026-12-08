const cacheName='sukhan-shell-v3';
const shell=['/','/index.html','/style.css','/app.mjs','/card.mjs','/icons.mjs','/catalog.mjs','/search.mjs','/storage.mjs','/app.webmanifest','/assets/nastaliq.ttf','/assets/cormorant.ttf','/assets/rose.webp','/assets/ghalib.webp','/assets/icon-192.png','/assets/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('sukhan-shell-')&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')) return;
  if(event.request.mode==='navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));
  } else if(shell.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request)));
  }
});
