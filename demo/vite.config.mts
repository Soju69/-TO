import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  publicDir: false,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  css: { postcss: fileURLToPath(new URL('..', import.meta.url)) },
  build: { outDir: fileURLToPath(new URL('../pages-dist', import.meta.url)), emptyOutDir: true },
})
