import { useEffect, useState } from 'react'
import { CalendarDays, MapPin } from 'lucide-react'
import { CircleCheck, CircleX, Clock3, ClipboardCheck } from 'lucide'
import { MorphIcon } from 'morphicons/react'
import { theme } from '../../theme.config'
import { previewKey } from '../owner-storage'
import { Badge, money } from './ui'
import { Photo } from './media'
import { VisitNotifications } from '@/components/visit-notifications'

const tokenKey = 'studio-record:' + theme.studioSlug
const historyKey = tokenKey + ':summary'
const statuses: Record<string, string> = { PENDING:'В обработке',CONFIRMED:'Подтверждена',CANCELLED:'Отменена',DONE:'Завершена' }

const statusIcons = {PENDING:Clock3,CONFIRMED:CircleCheck,CANCELLED:CircleX,DONE:ClipboardCheck}

export type VisitSummary = {
  access: string; startsAt: string; service: string; status: string; timezone?: string; carClass?: string; priceRub?: number; fixedPrice?: boolean
}

export function useLatestVisit() {
  const [visit, setVisit] = useState<VisitSummary>()
  useEffect(() => {
    let stopped = false
    let generation = 0
    async function refresh() {
      const current = ++generation
      try {
        const cached = JSON.parse(localStorage.getItem(historyKey) ?? '[]') as VisitSummary[]
        const last = localStorage.getItem(tokenKey)
        const tokens = [...new Set([last, ...cached.map(item => item.access)].filter((value): value is string => Boolean(value)))].slice(0,8)
        if (!tokens.length) {
          if (!stopped && current === generation) setVisit(undefined)
          return
        }
        const {request} = await import('./request')
        const list = (await Promise.all(tokens.map(async access => {
          try {
            return {...cached.find(item => item.access === access), ...await request<Omit<VisitSummary,'access'>>('record',{access}), access}
          } catch (error) {
            if (error instanceof Error && error.message === 'notFound') return undefined
            return cached.find(item => item.access === access)
          }
        }))).filter((item): item is VisitSummary => Boolean(item))
        const next = list.filter(item => Date.parse(item.startsAt) >= Date.now() && ['PENDING','CONFIRMED'].includes(item.status))
          .sort((a,b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
        if (!stopped && current === generation) setVisit(next ?? list[0])
      } catch {
        // The current card remains available during a temporary request failure.
      }
    }
    const sync = (event: StorageEvent) => { if (!event.key || [tokenKey,historyKey,previewKey('studio-pages-demo:visits')].includes(event.key)) void refresh() }
    const focus = () => { if (!document.hidden) void refresh() }
    void refresh()
    const timer = theme.isDemo ? undefined : window.setInterval(focus, 60000)
    window.addEventListener('storage',sync)
    window.addEventListener('focus',focus)
    return () => { stopped = true; window.removeEventListener('storage',sync);window.removeEventListener('focus',focus);clearInterval(timer) }
  }, [])

  function saveVisit(summary: VisitSummary) {
    setVisit(previous => previous && ['PENDING','CONFIRMED'].includes(previous.status) && Date.parse(previous.startsAt) >= Date.now()
      && Date.parse(previous.startsAt) < Date.parse(summary.startsAt) ? previous : summary)
    try {
      const previous = localStorage.getItem(historyKey)
      const list = previous ? JSON.parse(previous) as VisitSummary[] : []
      localStorage.setItem(tokenKey,summary.access)
      localStorage.setItem(historyKey,JSON.stringify([summary,...list.filter(item => item.access !== summary.access)].slice(0,8)))
    } catch { /* The active session still shows the booking. */ }
  }

  return {visit, saveVisit}
}

export function VisitCard({ visit }: {visit: VisitSummary}) {
  const date = new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeStyle:'short',timeZone:visit.timezone ?? theme.content.studio.timezone})
  const confirmed = visit.status === 'CONFIRMED'
  const icon = statusIcons[visit.status as keyof typeof statusIcons] ?? Clock3
  return <article className="p-visit-card" data-status={visit.status} aria-label="Ближайшая запись">
    <Photo id="visit-glass" alt="" className="p-visit-background"/>
    <div className="p-visit-content">
      <div className="p-visit-main">
        <span aria-live="polite"><Badge><span className="p-visit-indicator" data-status={visit.status}><MorphIcon icon={icon} size={16} strokeWidth={1.8} reducedMotion="user"/></span>{statuses[visit.status] ?? 'Статус уточняется'}</Badge></span>
        <h2>{confirmed ? 'Ждём вас' : visit.service}</h2>
      </div>
      <dl className="p-visit-details">
        <div><dt>Дата и время</dt><dd><CalendarDays size={16} aria-hidden="true"/><time dateTime={visit.startsAt}>{date.format(new Date(visit.startsAt))}</time></dd></div>
        {theme.content.studio.contacts.address && <div><dt>Адрес</dt><dd><MapPin size={16} aria-hidden="true"/>{theme.content.studio.contacts.address}</dd></div>}
        {confirmed && <div><dt>Услуга</dt><dd>{visit.service}</dd></div>}
        {visit.carClass && <div><dt>Класс автомобиля</dt><dd>{visit.carClass}</dd></div>}
        {typeof visit.priceRub === 'number' && <div className="p-visit-price"><dt>{visit.fixedPrice ? 'Стоимость' : 'Стоимость от'}</dt><dd>{money(visit.priceRub)}</dd></div>}
      </dl>
      {theme.livePushKey && visit.status === 'PENDING' &&
        <VisitNotifications slug={theme.studioSlug} access={visit.access} publicKey={theme.livePushKey}/>}
    </div>
  </article>
}
