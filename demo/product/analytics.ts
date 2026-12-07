import { theme } from '../../theme.config'

type Metrika = ((id: number, method: string, value: unknown) => void) & { a?: unknown[][]; l?: number }
const metricWindow = () => window as Window & { ym?: Metrika }
const consentKey = 'studio-metrika-consent'

export function analyticsEnabled() {
  try { return Boolean(theme.metrikaId && localStorage.getItem(consentKey) === 'yes') } catch { return false }
}
export function enableAnalytics() {
  if (!theme.metrikaId || metricWindow().ym) return
  try { localStorage.setItem(consentKey, 'yes') } catch { return }
  const queue: Metrika = (...args) => { (queue.a ??= []).push(args) }
  queue.l = Date.now()
  metricWindow().ym = queue
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://mc.yandex.ru/metrika/tag.js'
  document.head.append(script)
  queue(theme.metrikaId, 'init', { clickmap: false, trackLinks: false, accurateTrackBounce: true, webvisor: false })
}
export function goal(name: 'phone_click' | 'booking_start' | 'booking_success') {
  if (analyticsEnabled()) metricWindow().ym?.(theme.metrikaId, 'reachGoal', name)
}
