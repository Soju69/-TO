'use client'

import { useState } from 'react'
import { Button, Card } from './ui/control'
import { message, ru } from '@/lib/ru'

const t = ru.cabinet

async function save(body: unknown) {
  const response = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error((await response.json()).error)
}

export function PushSettings({ keyValue }: { keyValue: string }) {
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)

  async function change(enabled: boolean) {
    if (pending) return
    setPending(true)
    setStatus('')
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return setStatus(t.pushUnsupported)
      }
      if (enabled && await Notification.requestPermission() !== 'granted') return setStatus(t.pushDenied)
      const registration = await navigator.serviceWorker.getRegistration()
      const active = registration?.active ? registration : enabled
        ? await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready) : undefined
      let subscription = await active?.pushManager.getSubscription()
      if (enabled && active) {
        subscription ??= await active.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyValue })
        await save({ action: 'subscribe', ...subscription.toJSON() })
        setStatus(t.pushOn)
      } else {
        if (subscription) {
          await save({ action: 'unsubscribe', endpoint: subscription.endpoint })
          await subscription.unsubscribe()
        }
        setStatus(t.pushOff)
      }
    } catch (error) { setStatus(message(error instanceof Error ? error.message : '')) }
    finally { setPending(false) }
  }

  return <Card className="owner-card">
    <h2>{t.push}</h2><p className="muted">{t.pushHint}</p>
    <div className="row">
      <Button type="button" disabled={pending} onClick={() => change(true)}>{t.pushEnable}</Button>
      <Button type="button" variant="outline" disabled={pending} onClick={() => change(false)}>{t.pushDisable}</Button>
    </div>
    {status && <p role="status">{status}</p>}
  </Card>
}
