'use client'

import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { devicePush, pushSupported } from '@/lib/client-push'
import { message, ru } from '@/lib/ru'

const eventName = 'studio-visit-push'

export function VisitNotifications({slug,access,publicKey}: {slug:string;access:string;publicKey:string}) {
  const registrationKey = 'studio-visit-push:' + access
  const [enabled,setEnabled] = useState(false)
  const [pending,setPending] = useState(false)
  const [feedback,setFeedback] = useState('')

  useEffect(() => {
    const sync = () => {
      try {setEnabled(pushSupported() && Notification.permission === 'granted' && localStorage.getItem(registrationKey) === '1')}
      catch {setEnabled(false)}
    }
    sync()
    window.addEventListener(eventName,sync)
    window.addEventListener('storage',sync)
    return () => {
      window.removeEventListener(eventName,sync)
      window.removeEventListener('storage',sync)
    }
  },[registrationKey])

  async function change() {
    setPending(true)
    setFeedback('')
    try {
      const subscription = await devicePush(!enabled,publicKey)
      if (!subscription && !enabled) throw new Error(ru.cabinet.pushUnsupported)
      if (subscription) {
        const input = enabled ? {action:'unsubscribe',endpoint:subscription.endpoint} : {action:'subscribe',...subscription.toJSON()}
        const response = await fetch('/api/public/' + slug + '/push',{method:'POST',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,access})})
        const result = await response.json() as {error?:string;enabled?:boolean;status?:keyof typeof ru.status}
        if (!response.ok) return setFeedback(message(result.error))
        if (result.status) {
          setFeedback(ru.status[result.status])
          return
        }
      }
      const next = !enabled
      setEnabled(next)
      try {
        if (next) localStorage.setItem(registrationKey,'1')
        else localStorage.removeItem(registrationKey)
        window.dispatchEvent(new Event(eventName))
      } catch { /* The subscription is active on the server for this device. */ }
      setFeedback(next ? 'Сообщим, когда студия подтвердит запись.' : ru.cabinet.pushOff)
    } catch (reason) {
      const text = reason instanceof Error ? reason.message : ''
      setFeedback(text === ru.cabinet.pushUnsupported || text === ru.cabinet.pushDenied ? text : message('offline'))
    } finally {setPending(false)}
  }

  return <div className="visit-push-settings">
    <button className="visit-push-button" type="button" aria-pressed={enabled} disabled={pending} onClick={change}>
      <Bell size={16} aria-hidden="true"/>{enabled ? 'Отключить уведомление' : 'Уведомить о подтверждении'}
    </button>
    {feedback && <span role="status">{feedback}</span>}
  </div>
}
