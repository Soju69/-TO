/// <reference types="vite/client" />
import { lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import Landing from './product/landing'
import '../src/app/globals.css'
import './product/fonts.css'
import './product/theme.css'

const OwnerPreview = lazy(() => import('./legacy').then(module => ({ default: module.OwnerPreview })))
const ClassicPreview = lazy(() => import('./legacy').then(module => ({ default: module.ClassicPreview })))
const view = new URLSearchParams(location.search)

const root = document.getElementById('root')!
if (view.has('cabinet') || view.has('classic')) {
  createRoot(root).render(<Suspense fallback={null}>{view.has('cabinet') ? <OwnerPreview /> : <ClassicPreview />}</Suspense>)
} else if (root.hasChildNodes()) {
  hydrateRoot(root, <Landing />)
} else {
  createRoot(root).render(<Landing />)
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined)
}
