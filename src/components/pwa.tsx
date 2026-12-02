'use client'

import { useEffect, useState } from 'react'
import { Button } from './ui/control'
import { ru } from '@/lib/ru'

type InstallPrompt = Event & { prompt(): Promise<void> }

export function Pwa() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [install, setInstall] = useState<InstallPrompt | null>(null)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    let disposed = false
    const handleInstall = (event: Event) => { event.preventDefault(); setInstall(event as InstallPrompt) }
    const installed = () => setInstall(null)
    let accepted = false
    const onController = () => { if (accepted) location.reload() }
    const accept = () => { accepted = true }
    window.addEventListener('studio-pwa-update', accept)
    navigator.serviceWorker.addEventListener('controllerchange', onController)
    window.addEventListener('beforeinstallprompt', handleInstall)
    window.addEventListener('appinstalled', installed)
    const register = () => {
      void navigator.serviceWorker.register('/sw.js').then((registration) => {
        if (disposed) return
        if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting)
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          worker?.addEventListener('statechange', () => {
            if (!disposed && worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(registration.waiting ?? worker)
          })
        })
      }).catch(() => undefined)
    }
    const timerId = window.setTimeout(register, 1500)
    return () => {
      disposed = true
      window.clearTimeout(timerId)
      window.removeEventListener('studio-pwa-update', accept)
      navigator.serviceWorker.removeEventListener('controllerchange', onController)
      window.removeEventListener('beforeinstallprompt', handleInstall)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])

  if (!waiting && !install) return null
  return <div className="notice pwa-notice" role="status">
    {waiting ? <>{ru.update}<Button type="button" onClick={() => {
      window.dispatchEvent(new Event('studio-pwa-update'))
      waiting.postMessage('SKIP_WAITING')
    }}>{ru.refresh}</Button></> :
      <Button type="button" variant="outline" onClick={async () => { await install?.prompt(); setInstall(null) }}>{ru.install}</Button>}
  </div>
}
