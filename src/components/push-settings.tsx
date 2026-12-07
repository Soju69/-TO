'use client'

import { useState } from 'react'
import { Button, Card } from './ui/control'
import { devicePush } from '@/lib/client-push'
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
      const subscription = await devicePush(enabled,keyValue)
      if (enabled && subscription) {
        await save({ action: 'subscribe', ...subscription.toJSON() })
        setStatus(t.pushOn)
      } else {
        if (subscription) {
          await save({ action: 'unsubscribe', endpoint: subscription.endpoint })
        }
        setStatus(t.pushOff)
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : ''
      setStatus(reason === t.pushUnsupported || reason === t.pushDenied ? reason : message(reason))
    }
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
