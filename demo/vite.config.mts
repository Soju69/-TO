import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { theme } from '../theme.config'
import { korolevMetadata, metadata, themeCss } from './product/metadata'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  publicDir: false,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  css: { postcss: fileURLToPath(new URL('..', import.meta.url)) },
  build: {
    outDir: fileURLToPath(new URL('../pages-dist', import.meta.url)), emptyOutDir: true,
    rolldownOptions:{input:{index:fileURLToPath(new URL('./index.html', import.meta.url)),
      korolev:fileURLToPath(new URL('./korolev.html', import.meta.url))}},
  },
  plugins: [{
    name:'studio-metadata',
    transformIndexHtml: {
      order:'post',
      handler(_html, context) {
        const page = context.path.endsWith('/korolev.html') ? korolevMetadata : metadata
        const image = Object.keys(context.bundle ?? {}).find(file => /contour-reflection-(?!small-).*\.webp$/.test(file))
        const imageSmall = Object.keys(context.bundle ?? {}).find(file => /contour-reflection-small-.*\.webp$/.test(file))
        return [
          {tag:'meta',attrs:{charset:'UTF-8'},injectTo:'head-prepend'},
          {tag:'title',children:page.title,injectTo:'head-prepend'},
          {tag:'style',children:':root{' + themeCss + '}',injectTo:'head-prepend'},
          {tag:'meta',attrs:{name:'theme-color',content:theme.neutral[0]}},
          {tag:'meta',attrs:{name:'description',content:page.description}},
          {tag:'meta',attrs:{property:'og:title',content:page.title}},
          {tag:'meta',attrs:{property:'og:description',content:page.description}},
          {tag:'meta',attrs:{property:'og:type',content:'website'}},
          {tag:'meta',attrs:{property:'og:url',content:page.canonical}},
          {tag:'link',attrs:{rel:'canonical',href:page.canonical}},
          ...(image ? [{tag:'meta',attrs:{property:'og:image',content:new URL(image, page.canonical).href}},
            {tag:'link',attrs:{rel:'preload',as:'image',href:'./' + image,
              ...(imageSmall ? {imagesrcset:'./' + imageSmall + ' 740w, ./' + image + ' 1330w',imagesizes:'(max-width: 760px) 100vw, 950px'} : {}),
              fetchpriority:'high'},injectTo:'head-prepend' as const}] : []),
          {tag:'script',attrs:{type:'application/ld+json'},children:JSON.stringify(page.structured).replace(/</g,'\\u003c')},
        ]
      },
    },
  }],
})
