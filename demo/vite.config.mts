import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { theme } from '../theme.config'
import { isProfile, profiles } from './profiles'
import { profileMetadata, metadata, themeCss } from './product/metadata'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  publicDir: false,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  css: { postcss: fileURLToPath(new URL('..', import.meta.url)) },
  build: {
    outDir: fileURLToPath(new URL('../pages-dist', import.meta.url)), emptyOutDir: true,
    rolldownOptions:{input:Object.fromEntries(['index',...Object.keys(profiles)].map(page =>
      [page,fileURLToPath(new URL('./' + page + '.html',import.meta.url))]))},
  },
  plugins: [{
    name:'studio-metadata',
    transformIndexHtml: {
      order:'post',
      handler(_html, context) {
        const name = context.path.split('/').at(-1)?.replace(/\.html$/,'')
        const page = isProfile(name) ? profileMetadata(name) : metadata
        const filmHero = isProfile(name) && profiles[name].heroImage === 'ppf'
        const imageName = filmHero ? 'ppf' : 'contour-reflection'
        const files = Object.keys(context.bundle ?? {})
        const image = files.find(file => file.startsWith('assets/' + imageName + '-') && !file.startsWith('assets/' + imageName + '-small-') && file.endsWith('.webp'))
        const imageSmall = files.find(file => file.startsWith('assets/' + imageName + '-small-') && file.endsWith('.webp'))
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
              ...(imageSmall ? {imagesrcset:'./' + imageSmall + (filmHero ? ' 480w, ./' : ' 740w, ./') + image + (filmHero ? ' 960w' : ' 1330w'),imagesizes:filmHero ? '950px' : '(max-width: 760px) 100vw, 950px'} : {}),
              fetchpriority:'high'},injectTo:'head-prepend' as const}] : []),
          {tag:'script',attrs:{type:'application/ld+json'},children:JSON.stringify(page.structured).replace(/</g,'\\u003c')},
        ]
      },
    },
  }],
})
