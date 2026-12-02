import { createHash } from 'node:crypto'
import { copyFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const configFile = fileURLToPath(new URL('./vite.config.mts', import.meta.url))
const output = new URL('../pages-dist/', import.meta.url)
const publicAssets = new URL('../public/', import.meta.url)
const icons = [192, 512]
await build({ configFile })
await Promise.all(icons.map((size) => copyFile(new URL('icon-' + size + '.png', publicAssets), new URL('icon-' + size + '.png', output))))
await writeFile(new URL('manifest.webmanifest', output), JSON.stringify({
  id: './', name: 'Контур Детейлинг · Демо', short_name: 'Детейлинг', start_url: './', scope: './',
  lang: 'ru', display: 'standalone', theme_color: '#090909', background_color: '#090909',
  icons: icons.map((size) => ({ src: 'icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png',
    purpose: size === 512 ? 'any maskable' : 'any' })),
}))
const assets = (await readdir(new URL('assets/', output))).sort().map((file) => './assets/' + file)
const files = ['./', './manifest.webmanifest', ...icons.map((size) => './icon-' + size + '.png'), ...assets]
const version = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 12)
await writeFile(new URL('sw.js', output), `
const prefix = 'studio-pages:';
const current = prefix + '${version}';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(${JSON.stringify(files)})).then(() => self.skipWaiting()));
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
`)
