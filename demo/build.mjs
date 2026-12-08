import { createHash } from 'node:crypto'
import { copyFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { build } from 'vite'

const configFile = fileURLToPath(new URL('./vite.config.mts', import.meta.url))
const output = new URL('../pages-dist/', import.meta.url)
const publicAssets = new URL('../public/', import.meta.url)
const icons = [192, 512]
const profilePages = []
await build({ configFile })
const renderDirectory = await mkdtemp(fileURLToPath(new URL('../node_modules/.studio-render-', import.meta.url)))
try {
  await build({
    configFile,
    build: { ssr: fileURLToPath(new URL('./prerender.tsx', import.meta.url)), outDir: renderDirectory },
  })
  const {render,manifestTheme,profileManifests} = await import(pathToFileURL(join(renderDirectory,'prerender.mjs')).href)
  const pages = [[undefined,manifestTheme],...Object.entries(profileManifests)]
  for (const [profile,theme] of pages) {
    const file = (profile ?? 'index') + '.html'
    const manifest = (profile ?? 'manifest') + '.webmanifest'
    if (profile) profilePages.push(file,manifest)
    const entry = new URL(file,output)
    const html = await readFile(entry,'utf8')
    await writeFile(entry,html.replace('<div id="root"></div>', () => '<div id="root">' + render(profile) + '</div>'))
    await writeFile(new URL(manifest,output),JSON.stringify({
      id:file === 'index.html' ? './' : './' + file, ...theme,
      start_url:file === 'index.html' ? './' : './' + file, scope:'./', lang:'ru', display:'standalone',
      icons:icons.map(size => ({src:'icon-' + size + '.png',sizes:size + 'x' + size,type:'image/png',
        purpose:size === 512 ? 'any maskable' : 'any'})),
    }))
  }
} finally {
  await rm(renderDirectory, { recursive: true, force: true })
}
await Promise.all(icons.map((size) => copyFile(new URL('icon-' + size + '.png', publicAssets), new URL('icon-' + size + '.png', output))))
const assets = (await readdir(new URL('assets/', output))).sort().map((file) => './assets/' + file)
const precache = ['./', './manifest.webmanifest', ...profilePages.map(file => './' + file), ...icons.map((size) => './icon-' + size + '.png'), ...assets.filter(file => /(?:(?:index|main)-.*\.(?:js|css)|(?:landing|control|profiles)-.*\.js|(?:contour-reflection-small|ppf-small|ppf)-.*\.webp)$/.test(file))]
const fingerprint = createHash('sha256').update(assets.join('|') + precache.join('|') + await readFile(new URL('index.html', output), 'utf8'))
for (const size of icons) fingerprint.update(await readFile(new URL('icon-' + size + '.png',output)))
for (const file of profilePages) fingerprint.update(await readFile(new URL(file,output)))
const version = fingerprint.digest('hex').slice(0,12)
await writeFile(new URL('sw.js', output), `
const prefix = 'studio-pages:';
const current = prefix + '${version}';
const studioPages = ${JSON.stringify(profilePages.filter(file => file.endsWith('.html')))};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(${JSON.stringify(precache)})).then(() => self.skipWaiting()));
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
`)
