/// <reference types="vite/client" />
import { lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { applyLocalCatalog } from './owner-storage'
import { configureStudio, type StudioConfig } from './live-config'
import '../src/app/globals.css'
import './product/fonts.css'
import './product/theme.css'

const OwnerPreview = lazy(() => import('./owner-preview'))
const ClassicPreview = lazy(() => import('./legacy').then(module => ({ default: module.ClassicPreview })))
const view = new URLSearchParams(location.search)
const root = document.getElementById('root')!
const live = document.getElementById('studio-data')

async function mount() {
  if (live) configureStudio(JSON.parse(live.textContent ?? '') as StudioConfig)
  const isKorolev = document.body.dataset.profile === 'korolev'
  if (isKorolev) {
    const {configureKorolev} = await import('./korolev')
    configureKorolev()
  }
  const catalogChanged = !live && !isKorolev && applyLocalCatalog()
  if (!live && !isKorolev && (view.has('cabinet') || view.has('classic'))) {
    createRoot(root).render(<Suspense fallback={null}>{view.has('cabinet') ? <OwnerPreview /> : <ClassicPreview />}</Suspense>)
    return
  }
  const {default:Landing} = await import('./product/landing')
  if (root.hasChildNodes() && !live && !catalogChanged) hydrateRoot(root,<Landing/>)
  else createRoot(root).render(<Landing/>)
}
void mount().catch(() => {root.textContent = 'Не удалось открыть студию. Обновите страницу.'})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(live ? '/sw.js' : './sw.js').catch(() => undefined)
}
