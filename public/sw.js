/* global self, caches */
const CACHE = 'studio-shell-v2'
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
self.addEventListener('push', (event) => {
  const data = event.data?.json()
  if (data?.title && data?.body) {
    event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: '/icon-192.png' }))
  }
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/owner?tab=bookings'))
})
