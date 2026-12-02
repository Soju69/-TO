
const prefix = 'studio-pages:';
const current = prefix + '81acf596fe45';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(["./","./manifest.webmanifest","./icon-192.png","./icon-512.png","./assets/demo-car-BNfauUD_.webp","./assets/demo-service-photos-BXwVEANS.webp","./assets/index-DCRyX1Po.css","./assets/index-nLn8T8Cw.js","./assets/region-Cg43PbwN.js"])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== current).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(current).then(cache => request.mode === 'navigate'
    ? fetch(request).catch(() => cache.match('./'))
    : cache.match(request).then(response => response || fetch(request))));
});
