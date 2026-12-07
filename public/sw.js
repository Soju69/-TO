/* global self, caches */
const CACHE = 'studio-shell-v3'
const OFFLINE = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'])))
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((key) => key.startsWith('studio-shell-') && key !== CACHE).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') event.waitUntil(self.skipWaiting())
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)))
    return
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/studio-app/assets/') || url.pathname === '/manifest.webmanifest' || /^\/icon-\d+\.png$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      const found = await cache.match(request)
      if (found) return found
      const result = await fetch(request)
      if (result.ok) await cache.put(request, result.clone())
      return result
    })())
  }
})
function notificationPath(url) {
  return typeof url === 'string' && (url === '/owner?tab=pending' || /^\/studio\/[a-z0-9-]+$/.test(url)) ? url : '/owner?tab=bookings'
}
self.addEventListener('push', event => {
  let data
  try {data = event.data?.json()} catch {return}
  if (typeof data?.title === 'string' && typeof data.body === 'string') {
    event.waitUntil(self.registration.showNotification(data.title, {
      body:data.body,icon:'/icon-192.png',tag:data.tag,data:{url:notificationPath(data.url)},
    }))
  }
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(notificationPath(event.notification.data?.url), self.location.origin)
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients => {
    const existing = clients.find(client => client.url === target.href)
    return existing ? existing.focus() : self.clients.openWindow(target.href)
  }))
})
