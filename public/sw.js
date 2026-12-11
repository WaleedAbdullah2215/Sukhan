const cacheName='sukhan-shell-v18';
const shell=['/','/index.html','/style.css','/app.mjs','/room.mjs','/card.mjs','/icons.mjs','/catalog.mjs','/search.mjs','/storage.mjs','/personal-voice.mjs','/app.webmanifest','/assets/nastaliq.ttf','/assets/cormorant.ttf','/assets/rose.webp','/assets/letter-stationery.webp','/assets/botanical-plate.webp','/assets/paper-grain.svg','/assets/ghalib.webp','/assets/icon-192.png','/assets/icon-512.png'];
shell.push('/reading.mjs','/selections.mjs','/recitations.mjs','/practice.mjs','/poet-notes.mjs');
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('sukhan-shell-')&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')) return;
  if(event.request.mode==='navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith(fetch(event.request).then(response=>{
      if (response.status>=500) throw new Error('App server unavailable');
      return response;
    }).catch(async error=>{
      const cache=await caches.open(cacheName);
      const fallback=await cache.match('/index.html');
      if (fallback) return fallback;
      throw error;
    }));
  } else if(shell.includes(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(event.request))||fetch(event.request)));
  }
});
