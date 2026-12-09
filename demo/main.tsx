/// <reference types="vite/client" />
import { lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { applyLocalCatalog } from './owner-storage'
import { theme } from '../theme.config'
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
  let hasProfile = false
  if (document.body.dataset.profile) {
    const {configureProfile,isProfile} = await import('./profiles')
    const profile = document.body.dataset.profile
    if (isProfile(profile)) {
      configureProfile(profile)
      hasProfile = true
    }
  }
  const catalogChanged = !live && theme.sections.booking && applyLocalCatalog()
  if (!live && (theme.sections.booking && view.has('cabinet') || !hasProfile && view.has('classic'))) {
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
