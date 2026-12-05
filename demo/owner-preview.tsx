import { useState } from 'react'
import { CalendarDays, CarFront, Check, ChevronLeft, ChevronRight, Clock3, CreditCard, ExternalLink, LayoutDashboard, LayoutGrid, LogOut, Settings2, X } from 'lucide-react'
import { DateTime } from 'luxon'
import { AuthFields } from '@/components/auth-fields'
import { AuthLayout } from '@/components/auth-layout'
import { OwnerBilling } from '@/components/owner-billing'
import { Button, Card, Field } from '@/components/ui/control'
import { dateLabel, price, ru } from '@/lib/ru'
import { deleteVisit, localNow, records, setVisitStatus, type Visit, type VisitStatus } from './local-booking'
import { studio } from './studio'

const t = ru.cabinet
const session = 'studio-pages-demo:owner-signed-in'
const tabs = [
  ['overview', t.overview, LayoutDashboard],
  ['bookings', 'По дням', CalendarDays],
  ['pending', 'Ожидают подтверждения', Clock3],
  ['services', t.services, LayoutGrid],
  ['schedule', t.schedule, Clock3],
  ['profile', t.profile, Settings2],
  ['billing', 'Биллинг', CreditCard],
] as const
const statuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'DONE'] as const
const nameOf = (id: string) => studio.services.find(service => service.id === id)?.name ?? (id === 'wash' ? 'Детейлинг-мойка' : 'Услуга')
const statusOf = (visit: Visit) => visit.status ?? 'CONFIRMED'
const href = (tab: string, date?: string | null) => '?cabinet&tab=' + tab + (date ? '&date=' + date : '')

export default function OwnerPreview() {
  const [signedIn, setSignedIn] = useState(() => sessionStorage.getItem(session) === '1')
  if (!signedIn) return <AuthLayout home="./">
    <p className="notice">Демо-кабинет. Логин <strong>admin</strong>, пароль <strong>test</strong>.</p>
    <AuthFields testLogin recoveryNotice="Для повторного входа используйте admin и test. Сброс по почте доступен в рабочем кабинете."
      authenticate={async (_action, fields) => {
        if (String(fields.email).trim().toLowerCase() !== 'admin' || fields.password !== 'test') return 'Неверный логин или пароль.'
        sessionStorage.setItem(session, '1')
        setSignedIn(true)
      }}/>
  </AuthLayout>
  return <Cabinet onLogout={() => { sessionStorage.removeItem(session); setSignedIn(false) }}/>
}

function Cabinet({onLogout}: {onLogout: () => void}) {
  const [bookings, setBookings] = useState(records)
  const params = new URLSearchParams(location.search)
  const [tab, title] = tabs.find(([key]) => params.get('tab') === key) ?? tabs[0]
  const now = localNow()
  const day = DateTime.fromISO(params.get('date') ?? '', {zone:studio.timezone})
  const selected = day.isValid ? day : now
  const byTime = [...bookings].sort((a,b) => a.startsAt.localeCompare(b.startsAt))
  const pending = byTime.filter(item => statusOf(item) === 'PENDING')
  const byDay = byTime.filter(item => DateTime.fromISO(item.startsAt, {zone:studio.timezone}).hasSame(selected, 'day'))
  const upcoming = byTime.filter(item => Date.parse(item.startsAt) >= now.toMillis() && ['PENDING','CONFIRMED'].includes(statusOf(item)))
  const counts = Object.entries(byTime.reduce<Record<string, number>>((totals, visit) => {
    if (statusOf(visit) !== 'CANCELLED') totals[visit.serviceId] = (totals[visit.serviceId] ?? 0) + 1
    return totals
  }, {})).sort((a,b) => b[1] - a[1])

  function update(visit: Visit, status: VisitStatus) {
    setVisitStatus(visit.access, status)
    setBookings(records())
  }

  return <div className="frame owner-shell">
    <header className="site-header">
      <a href={href('overview')} className="brand"><span className="brand-mark"><CarFront size={21} aria-hidden="true"/></span>{studio.name}</a>
      <div className="row">
        <a href="./" className="header-link"><ExternalLink size={17} aria-hidden="true"/>{t.publicPage}</a>
        <Button type="button" variant="quiet" onClick={onLogout}><LogOut size={18} aria-hidden="true"/>{ru.logout}</Button>
      </div>
    </header>
    <div className="owner-layout">
      <nav className="owner-nav" aria-label={t.title}>
        {tabs.map(([key,label,Icon]) => <a key={key} href={href(key)} aria-current={tab === key ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true"/>{label}
        </a>)}
      </nav>
      <main className="owner-content">
        <h1>{title}</h1>
        <p className="notice">Демо-кабинет. Записи и их статусы сохраняются только в этом браузере.</p>
        {tab === 'overview' && <>
          <div className="row">
            <a className="button button-outline" href={href('bookings')}>Записи на сегодня</a>
            <a className="button button-outline" href={href('pending')}>Ожидают подтверждения</a>
            <a className="button button-quiet" href="./#booking">Создать тестовую запись</a>
          </div>
          <div className="stat-grid">
            <Card className="owner-card"><p className="muted">{t.bookings}</p><strong className="stat-number">{bookings.length}</strong></Card>
            <Card className="owner-card"><p className="muted">{t.popular}</p>
              {counts.length ? <ul className="record-list">{counts.slice(0,5).map(([id,count]) => <li key={id}><span>{nameOf(id)}</span><strong>{count}</strong></li>)}</ul> : <p>{ru.pages.empty}</p>}
            </Card>
          </div>
          <h2>{t.upcoming}</h2><Card className="owner-card">
            {upcoming.length ? <ul className="record-list">{upcoming.slice(0,8).map(item => <li key={item.access}>
              <strong>{nameOf(item.serviceId)}</strong><time dateTime={item.startsAt}>{dateLabel(item.startsAt,studio.timezone)}</time>
            </li>)}</ul> : <p className="muted">{ru.pages.empty}</p>}
          </Card>
        </>}
        {tab === 'bookings' && <>
          <div className="day-toolbar">
            <a className="button button-outline" href={href(tab,selected.minus({days:1}).toISODate())} aria-label="Предыдущий день"><ChevronLeft size={20}/></a>
            <time dateTime={selected.toISODate()!}>{selected.setLocale('ru').toFormat('cccc, d MMMM')}</time>
            <a className="button button-outline" href={href(tab,selected.plus({days:1}).toISODate())} aria-label="Следующий день"><ChevronRight size={20}/></a>
            {!selected.hasSame(now, 'day') && <a className="button button-quiet" href={href(tab)}>Сегодня</a>}
          </div>
          {byDay.length ? <div className="owner-stack">{byDay.map(item => <Card className="owner-card booking-row" key={item.access}>
            <VisitHeading item={item}/>
            <Field label="Статус записи"><select className="control" value={statusOf(item)} onChange={event => update(item, event.currentTarget.value as VisitStatus)}>
              {statuses.map(status => <option key={status} value={status}>{ru.status[status]}</option>)}
            </select></Field>
            <div className="row"><Button variant="quiet" type="button" onClick={() => {deleteVisit(item.access); setBookings(records())}}>{ru.pages.remove}</Button></div>
          </Card>)}</div> : <Card className="empty">На эту дату записей нет.</Card>}
        </>}
        {tab === 'pending' && (pending.length ? <div className="owner-stack">{pending.map(item => <Card className="owner-card owner-pending-row" key={item.access}>
          <VisitHeading item={item}/>
          <div className="row">
            <Button className="owner-decision-yes" type="button" aria-label="Подтвердить запись" title="Подтвердить" onClick={() => update(item,'CONFIRMED')}><Check size={23} aria-hidden="true"/></Button>
            <Button className="owner-decision-no" type="button" aria-label="Отменить запись" title="Отменить" onClick={() => update(item,'CANCELLED')}><X size={23} aria-hidden="true"/></Button>
          </div>
        </Card>)}</div> : <Card className="empty">Нет записей, которые нужно подтвердить.</Card>)}
        {tab === 'services' && <div className="owner-stack">{studio.services.map(item => <Card className="owner-card" key={item.id}>
          <h2>{item.name}</h2><p>{item.description}</p><p>{item.durationLabel} · от {price(item.priceRub)}</p>
        </Card>)}</div>}
        {tab === 'schedule' && <Card className="owner-card"><ul className="record-list">{studio.hours.map(item => <li key={item.weekday}>
          <span>{ru.weekdays[item.weekday - 1]}</span><strong>{item.opens}–{item.closes}</strong>
        </li>)}</ul></Card>}
        {tab === 'profile' && <Card className="owner-card"><h2>{studio.name}</h2><p>{studio.address}</p><p>{studio.phone}</p><p>{t.timezone} · {studio.timezone}</p></Card>}
        {tab === 'billing' && <OwnerBilling end={now.plus({hours:336}).toJSDate()}
          timezone={studio.timezone} amount={1990} period={30} graceDays={3}
          payments={[{id:'sample-renewal',createdAt:now.minus({days:16}).toJSDate(),status:'PAID',amountRub:1990}]}
          checkout={<p className="notice">В демо показан пример тарифа и платежа. Оплата доступна в рабочем кабинете.</p>}/>}
      </main>
    </div>
  </div>
}

function VisitHeading({item}: {item: Visit}) {
  return <div>
    <time className="muted" dateTime={item.startsAt}>{dateLabel(item.startsAt,studio.timezone)}</time>
    <h3>{nameOf(item.serviceId)}</h3>
  </div>
}
