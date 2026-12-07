const CACHE='nutrition-shell-v1.1.0-flat';
const FILES=['./','./index.html','./style.css','./model.js','./motion.js','./app.js','./manifest.webmanifest','./AlanSans.ttf','./icon-180.png','./icon-192.png','./icon-512.png','./icon-maskable.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nutrition-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 if(!event.request.url.startsWith(self.registration.scope))return;
 if(event.request.mode==='navigate'){event.respondWith(caches.open(CACHE).then(c=>c.match('./index.html')).then(r=>r||fetch(event.request)));return;}
 event.respondWith(caches.open(CACHE).then(async c=>{const r=await c.match(event.request,{ignoreSearch:true});return r||fetch(event.request);}));
});
