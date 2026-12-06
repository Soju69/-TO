import { useEffect, useState, type MouseEvent, type FormEvent } from 'react'
import { CalendarDays, CarFront, ChevronLeft, ChevronRight, Clock3, CreditCard, ExternalLink, LayoutDashboard, LayoutGrid, LogOut, Settings2 } from 'lucide-react'
import { DateTime } from 'luxon'
import { AuthFields } from '@/components/auth-fields'
import { AuthLayout } from '@/components/auth-layout'
import { OwnerDay } from '@/components/owner-day'
import { OwnerNavigation } from '@/components/owner-navigation'
import { CapacityFields, ProfileSummary } from '@/components/owner-profile'
import { GlassSelect, serviceLimitOptions } from '@/components/ui/glass-select'
import { OwnerBilling } from '@/components/owner-billing'
import { DecisionButtons, OwnerOverview, type OwnerVisit } from '@/components/owner-overview'
import { Button, Card, Field, Input } from '@/components/ui/control'
import { dateLabel, message, price, ru } from '@/lib/ru'
import { deleteVisit, localNow, records, setVisitStatus, type Visit, type VisitStatus } from './local-booking'
import { boxCount, saveBoxCount, saveCatalogService, serviceNamed } from './owner-storage'
import { Photo } from './product/media'
import { studio } from './studio'
import type { CatalogService } from '../theme.config'

const t = ru.cabinet
const session = 'studio-pages-demo:owner-signed-in'
const tabs = [
  ['overview', t.overview, LayoutDashboard],
  ['bookings', 'По дням', CalendarDays],
  ['pending', 'Ожидают подтверждения', Clock3],
  ['services', t.services, LayoutGrid],
  ['profile', t.profile, Settings2],
  ['billing', 'Биллинг', CreditCard],
] as const
const nameOf = (id: string) => serviceNamed(id)?.name ?? (id === 'wash' ? 'Детейлинг-мойка' : 'Услуга')
const statusOf = (visit: Visit) => visit.status ?? 'CONFIRMED'
const href = (tab: string, date?: string | null) => '?cabinet&tab=' + tab + (date ? '&date=' + date : '')

export default function OwnerPreview() {
  const [signedIn, setSignedIn] = useState(() => sessionStorage.getItem(session) === '1')
  if (!signedIn) return <AuthLayout home="./">
    <AuthFields testLogin recoveryNotice="Для повторного входа используйте admin и test. Сброс по почте доступен в рабочем кабинете."
      authenticate={async (_action, fields) => {
        if (String(fields.email).trim().toLowerCase() !== 'admin' || fields.password !== 'test') return 'Неверный логин или пароль.'
        sessionStorage.setItem(session, '1')
        setSignedIn(true)
      }}/>
    <p className="notice">Для входа используйте <strong>admin</strong> и пароль <strong>test</strong>.</p>
  </AuthLayout>
  return <Cabinet onLogout={() => { sessionStorage.removeItem(session); setSignedIn(false) }}/>
}

function Cabinet({onLogout}: {onLogout: () => void}) {
  const [bookings, setBookings] = useState(records)
  const [search, setSearch] = useState(() => location.search)
  const [capacity, setCapacity] = useState(boxCount)
  const [error,setError] = useState('')
  const [saved,setSaved] = useState(false)
  const params = new URLSearchParams(search)
  const [tab, title] = tabs.find(([key]) => params.get('tab') === key) ?? tabs[0]
  const now = localNow()
  const day = DateTime.fromISO(params.get('date') ?? '', {zone:studio.timezone})
  const selected = day.isValid ? day : now
  const byTime = [...bookings].sort((a,b) => a.startsAt.localeCompare(b.startsAt))
  const pending = byTime.filter(item => statusOf(item) === 'PENDING')
  const visitDay = (item:Visit) => DateTime.fromISO(item.startsAt,{zone:studio.timezone})
  const byDay = byTime.filter(item => visitDay(item).hasSame(selected,'day'))
  const toVisit = (item:Visit):OwnerVisit => ({
    id:item.access,service:nameOf(item.serviceId),description:serviceNamed(item.serviceId)?.description,status:statusOf(item),
    startsAt:item.startsAt,priceRub:item.priceRub,carClass:item.carClass,boxNumber:item.boxNumber ?? 1,
  })
  const overviewVisits = byTime.filter(item => visitDay(item) >= now.startOf('day') || statusOf(item) === 'PENDING').map(toVisit)
  const today = byTime.filter(item => visitDay(item).hasSame(now,'day')).map(item => item.access)
  const projected = byTime.reduce((total,item) => visitDay(item) >= now && ['PENDING','CONFIRMED'].includes(statusOf(item)) ? total + (item.priceRub ?? 0) : total,0)
  const earned = byTime.reduce((total,item) => statusOf(item) === 'DONE' && visitDay(item).hasSame(now,'month') ? total + (item.priceRub ?? 0) : total,0)
  const subscriptionExpired = params.get('subscription') === 'expired'

  useEffect(() => {
    const sync = () => { setSearch(location.search); setSaved(false); setError('') }
    window.addEventListener('popstate',sync)
    const syncRecords = () => setBookings(records())
    window.addEventListener('storage',syncRecords)
    return () => {
      window.removeEventListener('popstate',sync)
      window.removeEventListener('storage',syncRecords)
    }
  }, [])

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const next = event.currentTarget.search
    if (location.search === next) return
    history.pushState(null,'',next)
    setSearch(next)
    setSaved(false)
    setError('')
  }

  function update(access: string, status: VisitStatus) {
    try {
      setVisitStatus(access,status)
      setBookings(records())
      setError('')
    } catch { setError(message('slotTaken')) }
  }

  function decide(form: FormData) {
    update(String(form.get('id')),form.get('status') === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED')
  }

  function saveDay(form: FormData) {
    const access = String(form.get('id'))
    if (form.get('operation') === 'deleteBooking') {
      deleteVisit(access)
      setBookings(records())
    } else update(access,form.get('status') as VisitStatus)
  }

  function saveBoxes(form: FormData) {
    const next = Number(form.get('boxCount'))
    if (next !== 2 && next !== 3) return
    if (records().some(item => item.status !== 'CANCELLED' && (item.boxNumber ?? 1) > next && Date.parse(item.endsAt) > Date.now())) {
      setError('В третьем боксе ещё есть записи.')
      setSaved(false)
      return
    }
    saveBoxCount(next)
    setCapacity(next)
    setError('')
    setSaved(true)
  }

  return <div className="frame owner-shell">
    <header className="site-header">
      <a href={href('overview')} onClick={navigate} className="brand"><span className="brand-mark"><CarFront size={21} aria-hidden="true"/></span>{studio.name}</a>
      <div className="row">
        <a href="./" className="header-link"><ExternalLink size={17} aria-hidden="true"/>{t.publicPage}</a>
        <Button type="button" variant="quiet" onClick={onLogout}><LogOut size={18} aria-hidden="true"/>{ru.logout}</Button>
      </div>
    </header>
    <div className="owner-layout">
      <OwnerNavigation label={t.title} active={tab}>
        {tabs.map(([key,label,Icon]) => <a key={key} href={href(key)} onClick={navigate} aria-current={tab === key ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true"/>{label}
        </a>)}
      </OwnerNavigation>
      <main className="owner-content">
        <h1>{title}</h1>
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="notice" role="status">{t.saved}</p>}
        {tab === 'overview' && <OwnerOverview visits={overviewVisits} today={today} timezone={studio.timezone} projected={projected} earned={earned} decide={decide}/>}
        {tab === 'bookings' && <OwnerDay timezone={studio.timezone} date={selected.toISODate()!}
          isToday={selected.hasSame(now,'day')} visits={byDay.map(toVisit)} save={saveDay}
          toolbar={<div className="day-toolbar">
            <a className="button button-outline" href={href(tab,selected.minus({days:1}).toISODate())} onClick={navigate} aria-label="Предыдущий день"><ChevronLeft size={20}/></a>
            <time dateTime={selected.toISODate()!}>{selected.setLocale('ru').toFormat('cccc, d MMMM')}</time>
            <a className="button button-outline" href={href(tab,selected.plus({days:1}).toISODate())} onClick={navigate} aria-label="Следующий день"><ChevronRight size={20}/></a>
            {!selected.hasSame(now,'day') && <a className="button button-quiet" href={href(tab)} onClick={navigate}>Сегодня</a>}
          </div>}/>}
        {tab === 'pending' && (pending.length ? <div className="owner-stack">{pending.map(item => <Card className="owner-card owner-pending-row" key={item.access}>
          <VisitHeading item={item}/>
          <form action={decide} className="row"><input type="hidden" name="id" value={item.access}/><DecisionButtons/></form>
        </Card>)}</div> : <Card className="empty">Нет записей, которые нужно подтвердить.</Card>)}
        {tab === 'services' && <div className="owner-stack">{studio.services.map(item => <CatalogEditor key={item.id} initial={serviceNamed(item.id) ?? item}/>)}</div>}
        {tab === 'profile' && <div className="owner-profile-grid">
          <ProfileSummary name={studio.name} address={studio.address} timezone={studio.timezone}/>
          <Card className="owner-card owner-profile-card owner-profile-capacity"><form className="form" action={saveBoxes}>
            <CapacityFields count={capacity}/><Button type="submit">{t.save}</Button>
          </form></Card>
          <Card className="owner-card owner-profile-card owner-profile-details"><h2>Контакты</h2>
            <p>{studio.phone ? <a href={'tel:' + studio.phone}>{studio.phone}</a> : 'Телефон не указан'}</p>
          </Card>
        </div>}
        {tab === 'billing' && <OwnerBilling end={now.plus({hours:subscriptionExpired ? -96 : 336}).toJSDate()}
          timezone={studio.timezone} graceDays={3} plans={[{id:'fortnight',days:14,amount:1090},{id:'standard',days:30,amount:1990}]}
          payments={[{id:'sample-renewal',createdAt:now.minus({days:16}).toJSDate(),status:'PAID',amountRub:1990}]}
          planNote="Пример цен и истории платежей. Оплата доступна в рабочем кабинете." />}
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

function CatalogEditor({initial}: {initial: CatalogService}) {
  const [item,setItem] = useState(initial)
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const [pending,setPending] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setPending(true)
    setError('')
    setNotice('')
    try {
      setItem(await saveCatalogService(item, new FormData(form)))
      const file = form.elements.namedItem('file')
      if (file instanceof HTMLInputElement) file.value = ''
      setNotice(t.saved)
    } catch { setError('Не удалось сохранить услугу. Проверьте формат и размер фото.') }
    finally { setPending(false) }
  }

  return <details className="owner-catalog-item">
    <summary>{item.name}<span>{price(item.priceRub)}</span></summary>
    <div className="owner-card"><form className="form" onSubmit={save}>
      <div className="catalog-edit-photo"><Photo id={item.image} alt={item.name} customUrl={item.photoUrl}/></div>
      <Field label="Фото услуги"><Input name="file" type="file" accept="image/jpeg,image/png,image/webp"/></Field>
      <Field label={t.serviceDesc}><textarea className="control" name="description" rows={3} defaultValue={item.description} maxLength={700}/></Field>
      <Field label={t.price}><Input name="priceRub" type="number" defaultValue={item.priceRub} min={0} max={2_000_000} required/></Field>
      <GlassSelect label="Лимит записей на услугу в день" name="dailyLimit" initial={String(item.dailyLimit ?? '')} options={serviceLimitOptions}/>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? ru.sending : t.save}</Button>
    </form></div>
  </details>
}
