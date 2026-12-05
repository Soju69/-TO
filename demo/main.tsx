/// <reference types="vite/client" />
import { lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { configureStudio, type StudioConfig } from './live-config'
import '../src/app/globals.css'
import './product/fonts.css'
import './product/theme.css'

const OwnerPreview = lazy(() => import('./legacy').then(module => ({ default: module.OwnerPreview })))
const ClassicPreview = lazy(() => import('./legacy').then(module => ({ default: module.ClassicPreview })))
const view = new URLSearchParams(location.search)
const root = document.getElementById('root')!
const live = document.getElementById('studio-data')

async function mount() {
  if (live) configureStudio(JSON.parse(live.textContent ?? '') as StudioConfig)
  if (!live && (view.has('cabinet') || view.has('classic'))) {
    createRoot(root).render(<Suspense fallback={null}>{view.has('cabinet') ? <OwnerPreview /> : <ClassicPreview />}</Suspense>)
    return
  }
  const {default:Landing} = await import('./product/landing')
  if (root.hasChildNodes() && !live) hydrateRoot(root,<Landing/>)
  else createRoot(root).render(<Landing/>)
}
void mount().catch(() => {root.textContent = 'Не удалось открыть студию. Обновите страницу.'})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(live ? '/sw.js' : './sw.js').catch(() => undefined)
}
