import { ru } from './ru'

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export async function devicePush(enabled: boolean, key: string) {
  if (!pushSupported()) throw new Error(ru.cabinet.pushUnsupported)
  if (enabled && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
    throw new Error(ru.cabinet.pushDenied)
  }
  const registration = await navigator.serviceWorker.getRegistration()
  const active = registration?.active ? registration : enabled
    ? await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready) : undefined
  const existing = await active?.pushManager.getSubscription()
  return existing ?? (enabled && active ? active.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key}) : undefined)
}
