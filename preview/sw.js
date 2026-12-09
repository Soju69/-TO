
const prefix = 'studio-pages:';
const current = prefix + '426b5f56742d';
const studioPages = ["korolev.html","armor-car.html"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(["./","./manifest.webmanifest","./korolev.html","./korolev.webmanifest","./armor-car.html","./armor-car.webmanifest","./icon-192.png","./icon-512.png","./assets/contour-reflection-small-DPpvlX6v.webp","./assets/control-BZLKzG7w.js","./assets/landing-W7lO6J_B.js","./assets/main-ClO3mVfI.css","./assets/main-PFoSFvv2.js","./assets/ppf-pkxLiYyI.webp","./assets/ppf-small-HwhMyC3O.webp","./assets/profiles-C2O9c85S.js"])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== current).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const name = new URL(request.url).pathname.split('/').at(-1);
  event.respondWith(caches.open(current).then(cache => request.mode === 'navigate'
    ? fetch(request).catch(() => cache.match(studioPages.includes(name) ? './' + name : './'))
    : cache.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && new URL(request.url).pathname.includes('/assets/')) {
        const copy = response.clone();
        event.waitUntil(cache.put(request, copy).catch(() => undefined));
      }
      return response;
    }))));
});
