
const prefix = 'studio-pages:';
const current = prefix + '273b116294e6';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(["./","./manifest.webmanifest","./icon-192.png","./icon-512.png","./assets/contour-reflection-small-DPpvlX6v.webp","./assets/control-Cxj5Eng-.js","./assets/index-CZl6S07F.js","./assets/index-MWtXtkFH.css","./assets/landing-D8UU0Kfi.js"])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== current).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(current).then(cache => request.mode === 'navigate'
    ? fetch(request).catch(() => cache.match('./'))
    : cache.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && new URL(request.url).pathname.includes('/assets/')) {
        const copy = response.clone();
        event.waitUntil(cache.put(request, copy).catch(() => undefined));
      }
      return response;
    }))));
});
