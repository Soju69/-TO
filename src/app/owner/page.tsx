import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { CalendarDays, CarFront, Check, ChevronLeft, ChevronRight, Clock3, CreditCard, ExternalLink, LayoutDashboard, LayoutGrid, LogOut, Settings2, X } from 'lucide-react'
import { DateTime } from 'luxon'
import type { Service } from '@prisma/client'
import { Button, Card, Field, Input } from '@/components/ui/control'
import { currentBusiness } from '@/lib/security'
import { db } from '@/lib/db'
import { dateLabel, message, price, ru } from '@/lib/ru'
import { renewalDetails, subscriptionState } from '@/lib/subscription'
import { billingAmount, billingEnabled, billingPeriodDays } from '@/lib/payments'
import { day } from '@/lib/validation'
import { emailEnabled, telegramName } from '@/lib/telegram'
import { vapid } from '@/lib/web-push'
import { PushSettings } from '@/components/push-settings'
import { logout, save } from './actions'

const t = ru.cabinet
const tabs = [
  ['overview', t.overview, LayoutDashboard],
  ['bookings', 'По дням', CalendarDays],
  ['pending', 'Ожидают подтверждения', Clock3],
  ['services', t.services, LayoutGrid],
  ['schedule', t.schedule, Clock3],
  ['profile', t.profile, Settings2],
  ['billing', 'Биллинг', CreditCard],
] as const

function Action({ operation, id, children, className = 'form' }: { operation: string; id?: string; children: React.ReactNode; className?: string }) {
  return <form action={save} className={className}>
    <input type="hidden" name="operation" value={operation} />
    {id && <input type="hidden" name="id" value={id} />}
    {children}
  </form>
}

function ServiceForm({ item }: { item?: Service }) {
  return <Card className="owner-card">
    <Action operation="service" id={item?.id}>
      <Field label={t.serviceName}><Input name="name" defaultValue={item?.name} required minLength={2} maxLength={100} /></Field>
      <Field label={t.serviceDesc}><textarea className="control" name="description" rows={2} defaultValue={item?.description} maxLength={700} /></Field>
      <div className="form-grid">
        <Field label={t.price}><Input name="priceRub" type="number" defaultValue={item?.priceRub} min={0} max={2_000_000} required /></Field>
        <Field label={t.duration}><Input name="durationMin" type="number" defaultValue={item?.durationMin ?? 60} min={5} max={720} required /></Field>
      </div>
      {item && <label className="consent"><input name="active" type="checkbox" defaultChecked={item.active} /> {t.active}</label>}
      <Button type="submit">{item ? t.save : t.addService}</Button>
    </Action>
    {item && <Action operation="archive" id={item.id} className="remove-form"><Button type="submit" variant="quiet">{t.remove}</Button></Action>}
  </Card>
}

type Studio = NonNullable<Awaited<ReturnType<typeof currentBusiness>>>

async function Overview({ studio, period }: { studio: Studio; period: number }) {
  const now = DateTime.now().setZone(studio.timezone)
  const since = now.minus({ days: period - 1 }).startOf('day').toJSDate()
  const end = now.plus({ days: 1 }).startOf('day').toJSDate()
  const [statistics, upcoming] = await Promise.all([
    db.booking.groupBy({
      by: ['serviceId'], where: { businessId: studio.id, startsAt: { gte: since, lt: end }, status: { in: ['CONFIRMED', 'DONE', 'PENDING'] } },
      _count: { _all: true }, orderBy: { _count: { serviceId: 'desc' } },
    }),
    db.booking.findMany({
      where: { businessId: studio.id, startsAt: { gte: now.toJSDate() }, status: { in: ['CONFIRMED', 'PENDING'] } },
      orderBy: { startsAt: 'asc' }, take: 8, include: { service: { select: { name: true } } },
    }),
  ])
  const services = await db.service.findMany({ where: { businessId: studio.id, id: { in: statistics.map((row) => row.serviceId) } } })
  return <>
    <div className="row"><Link href="/owner?tab=bookings" className="button button-outline">Записи на сегодня</Link><Link href="/owner?tab=pending" className="button button-outline">Ожидают подтверждения</Link></div>
    <div className="row filters"><Link href="/owner?period=7" aria-current={period === 7 ? 'true' : undefined}>{t.week}</Link><Link href="/owner?period=30" aria-current={period === 30 ? 'true' : undefined}>{t.month}</Link></div>
    <div className="stat-grid">
      <Card className="owner-card"><p className="muted">{t.bookings}</p><strong className="stat-number">{statistics.reduce((total, row) => total + row._count._all, 0)}</strong></Card>
      <Card className="owner-card"><p className="muted">{t.popular}</p>
        {statistics.length ? <ul className="record-list">{statistics.slice(0, 5).map((row) =>
          <li key={row.serviceId}><span>{services.find((service) => service.id === row.serviceId)?.name}</span><strong>{row._count._all}</strong></li>)}</ul> : <p>{t.noBookings}</p>}
      </Card>
    </div>
    <h2>{t.upcoming}</h2><Card className="owner-card">
      {upcoming.length ? <ul className="record-list">{upcoming.map((item) => <li key={item.id}><strong>{item.service.name}</strong><time>{dateLabel(item.startsAt, studio.timezone)}</time></li>)}</ul> : <p className="muted">{t.noBookings}</p>}
    </Card>
  </>
}

const bookingFields = {service:{select:{name:true,priceRub:true}}} as const

async function Bookings({studio, date}: {studio:Studio; date?:string}) {
  const today = DateTime.now().setZone(studio.timezone).startOf('day')
  const selected = date && day.safeParse(date).success ? DateTime.fromISO(date,{zone:studio.timezone}) : today
  const href = (value:DateTime) => '/owner?tab=bookings&date=' + value.toISODate()
  const records = await db.booking.findMany({
    where:{businessId:studio.id,startsAt:{gte:selected.toJSDate(),lt:selected.plus({days:1}).toJSDate()},status:{not:'HELD'}},
    orderBy:{startsAt:'asc'},include:bookingFields,
  })
  const confirmed = records.filter(item => item.status === 'CONFIRMED' || item.status === 'DONE').length
  const pending = records.filter(item => item.status === 'PENDING').length
  return <>
    <div className="day-toolbar">
      <Link href={href(selected.minus({days:1}))} className="button button-outline" aria-label="Предыдущий день"><ChevronLeft size={20}/></Link>
      <time dateTime={selected.toISODate()!}>{selected.setLocale('ru').toFormat('cccc, d MMMM')}</time>
      <Link href={href(selected.plus({days:1}))} className="button button-outline" aria-label="Следующий день"><ChevronRight size={20}/></Link>
      {!selected.hasSame(today,'day') && <Link href={href(today)} className="button button-quiet">Сегодня</Link>}
    </div>
    <div className="stat-grid owner-day-stats">
      <Card className="owner-card"><p className="muted">Всего записей</p><strong className="stat-number">{records.length}</strong></Card>
      <Card className="owner-card"><p className="muted">Подтверждены и завершены</p><strong className="stat-number">{confirmed}</strong></Card>
      <Card className="owner-card"><Link href="/owner?tab=pending">Ожидают подтверждения</Link><strong className="stat-number">{pending}</strong></Card>
    </div>
    {records.length ? <div className="owner-stack">{records.map(item => <Card className="owner-card booking-row" key={item.id}>
      <div><time className="muted">{dateLabel(item.startsAt,studio.timezone)}</time><h3>{item.service.name}</h3>
        <p>{item.clientName ?? t.anonymous}{item.clientPhone && <> · <a href={'tel:' + item.clientPhone}>{item.clientPhone}</a></>}</p></div>
      <Action operation="status" id={item.id} className="row">
        <input type="hidden" name="date" value={selected.toISODate()!}/>
        <Field label={t.status}><select className="control" name="status" defaultValue={item.status}>
          {(['PENDING','CONFIRMED','CANCELLED','DONE'] as const).map(status => <option key={status} value={status}>{ru.status[status]}</option>)}
        </select></Field><Button type="submit" variant="outline">{t.save}</Button>
      </Action>
      {(item.clientName || item.clientPhone) && <Action operation="anonymize" id={item.id} className="row">
        <input type="hidden" name="date" value={selected.toISODate()!}/>
        <Button type="submit" variant="quiet">{t.anonymize}</Button>
      </Action>}
    </Card>)}</div> : <Card className="empty">На эту дату записей нет.</Card>}
  </>
}

async function PendingBookings({studio}: {studio:Studio}) {
  const records = await db.booking.findMany({
    where:{businessId:studio.id,status:'PENDING'},orderBy:{startsAt:'asc'},include:bookingFields,
  })
  return records.length ? <div className="owner-stack">{records.map(item => <Card className="owner-card owner-pending-row" key={item.id}>
    <div><time className="muted">{dateLabel(item.startsAt,studio.timezone)}</time><h3>{item.service.name}</h3>
      <p>{item.clientName ?? t.anonymous}{item.clientPhone && <> · <a href={'tel:' + item.clientPhone}>{item.clientPhone}</a></>}</p>
    </div>
    <Action operation="decision" id={item.id} className="row">
      <Button className="owner-decision-yes" type="submit" name="status" value="CONFIRMED" aria-label="Подтвердить запись" title="Подтвердить"><Check size={23} aria-hidden="true"/></Button>
      <Button className="owner-decision-no" type="submit" name="status" value="CANCELLED" aria-label="Отменить запись" title="Отменить"><X size={23} aria-hidden="true"/></Button>
    </Action>
  </Card>)}</div> : <Card className="empty">Нет записей, которые нужно подтвердить.</Card>
}

async function Schedule({ studio }: { studio: Studio }) {
  const [hours, exceptions] = await Promise.all([
    db.workingHour.findMany({ where: { businessId: studio.id } }),
    db.scheduleException.findMany({ where: { businessId: studio.id }, orderBy: { date: 'asc' } }),
  ])
  return <div className="owner-stack">
    <Card className="owner-card"><Action operation="hours">
      <div className="owner-stack">{ru.weekdays.map((label, index) => {
        const key = index + 1
        const work = hours.find((item) => item.weekday === key)
        return <div className="hour-row" key={label}>
          <label className="consent"><input type="checkbox" name={'open' + key} defaultChecked={Boolean(work)} /> {label}</label>
          <Field label={t.open}><Input type="time" name={'start' + key} defaultValue={work?.opens ?? '09:00'} /></Field>
          <Field label={t.close}><Input type="time" name={'end' + key} defaultValue={work?.closes ?? '18:00'} /></Field>
        </div>
      })}</div><Button type="submit">{t.save}</Button>
    </Action></Card>
    <Card className="owner-card"><h2>{t.daysOff}</h2>
      <Action operation="exception" className="row filters">
        <Field label={ru.date}><Input type="date" name="date" required /></Field><Button type="submit" variant="outline">{t.addDayOff}</Button>
      </Action>
      {exceptions.map((item) => <Action operation="removeDay" key={item.date} className="row exception">
        <input type="hidden" name="date" value={item.date} /><time dateTime={item.date}>{item.date}</time><Button type="submit" variant="quiet">{t.remove}</Button>
      </Action>)}
    </Card>
  </div>
}

async function Profile({ studio }: { studio: Studio }) {
  const publicKey = vapid()?.publicKey
  const [images, telegram] = await Promise.all([
    db.media.findMany({ where: { businessId: studio.id }, select: { id: true, kind: true } }),
    db.telegramConnection.findUnique({ where: { businessId: studio.id }, select: { chatId: true } }),
  ])
  return <div className="owner-stack">
    <Card className="owner-card"><Action operation="profile">
      <Field label={ru.studioName}><Input name="name" defaultValue={studio.name} required minLength={2} maxLength={90} /></Field>
      <Field label={t.serviceDesc}><textarea className="control" name="description" rows={3} defaultValue={studio.description} maxLength={500} /></Field>
      <Field label={t.address}><Input name="address" defaultValue={studio.address} maxLength={250} /></Field>
      <div className="form-grid">
        <Field label={ru.phone}><Input type="tel" name="phone" defaultValue={studio.phone} maxLength={30} /></Field>
        <Field label={ru.email}><Input type="email" name="email" defaultValue={studio.email} maxLength={254} /></Field>
      </div>
      <div className="form-grid">
        <Field label={ru.location.latitude}><Input type="number" step="any" min={-85} max={85} name="mapLatitude" defaultValue={studio.mapLatitude ?? ''} /></Field>
        <Field label={ru.location.longitude}><Input type="number" step="any" min={-180} max={180} name="mapLongitude" defaultValue={studio.mapLongitude ?? ''} /></Field>
        <Field label={ru.location.telegram}><Input type="url" name="telegramUrl" defaultValue={studio.telegramUrl} maxLength={300} /></Field>
        <Field label={ru.location.vkUrl}><Input type="url" name="vkUrl" defaultValue={studio.vkUrl} maxLength={300} /></Field>
      </div>
      <Field label={t.timezone}><Input name="timezone" defaultValue={studio.timezone} required maxLength={60} /></Field>
      <Button type="submit">{t.save}</Button>
    </Action></Card>
    <Card className="owner-card">
      <h2>{t.telegram}</h2>
      {telegram?.chatId ? <><p>{t.telegramConnected}</p><Action operation="disconnectTelegram">
        <Button type="submit" variant="outline">{t.disconnectTelegram}</Button></Action></> :
        telegramName() ? <Action operation="telegram"><Button type="submit" variant="outline">{t.connectTelegram}</Button></Action>
          : <p className="muted">{t.telegramOff}</p>}
    </Card>
    {publicKey && <PushSettings keyValue={publicKey} />}
    {emailEnabled() && <Card className="owner-card">
      <Action operation="email">
        <label className="consent"><input type="checkbox" name="enabled" defaultChecked={studio.renewalEmail} />{t.renewalEmail}</label>
        <Button type="submit">{t.save}</Button>
      </Action>
    </Card>}
    {([['logo', t.logo], ['hero', t.hero], ['gallery', t.photo]] as const).map(([kind, label]) => <Card key={kind} className="owner-card">
      <h2>{label}</h2><p className="muted">{t.imageHint}</p>
      <Action operation="upload" className="row filters">
        <input type="hidden" name="kind" value={kind} />
        <Input type="file" name="file" aria-label={label} accept="image/jpeg,image/png,image/webp" required />
        <Button type="submit" variant="outline">{t.upload}</Button>
      </Action>
      <div className="preview-grid">{images.filter((item) => item.kind === kind).map((image) =>
        <Action key={image.id} operation="removeMedia" id={image.id}>
          <Image className="preview-image" src={'/api/media/' + image.id} alt={label} width={176} height={118} />
          <Button type="submit" variant="quiet">{t.remove}</Button>
        </Action>)}</div>
    </Card>)}
  </div>
}

const dayWord = (count:number) => ({one:'день',few:'дня',many:'дней',other:'дня',zero:'дней',two:'дня'})[new Intl.PluralRules('ru').select(count)]

async function Billing({studio, payment}: {studio:Studio; payment?:string}) {
  const payments = await db.payment.findMany({where:{businessId:studio.id},orderBy:{createdAt:'desc'},take:30})
  const end = studio.subscription?.currentPeriodEnd
  const {state,remaining,graceEnd} = renewalDetails(end)
  const amount = billingAmount()
  const period = billingPeriodDays()
  const active = state === 'active'
  return <div className="owner-stack">
    {payment === 'return' && <p className="notice" role="status">Статус подписки обновляется после подтверждения платежа. Результат появится в истории.</p>}
    {payment === 'failed' && <p className="notice" role="status">Страница оплаты закрыта без подтверждения. Проверьте историю платежей перед повторной попыткой.</p>}
    <Card className="owner-card billing-hero">
      <span className="billing-status" data-state={state}>{t.subscriptionState[state]}</span>
      <h2>{active ? 'До продления' : state === 'grace' ? 'Пора продлить подписку' : 'Подписка закончилась'}</h2>
      {active && <p className="billing-count"><strong>{remaining}</strong> {dayWord(remaining)}</p>}
      {end && <p className="muted">{active ? 'Подписка действует до' : 'Оплаченный период закончился'} <time dateTime={end.toISOString()}>{dateLabel(end,studio.timezone)}</time></p>}
      {graceEnd && <p>Запись доступна до <time dateTime={graceEnd.toISOString()}>{dateLabel(graceEnd,studio.timezone)}</time>.</p>}
    </Card>
    <Card className="owner-card billing-plan">
      <div>
        <h2>Продление подписки</h2>
        <p className="muted">Страница студии, онлайн-запись и кабинет для управления визитами.</p>
        <p className="billing-price"><strong>{amount ? price(amount) : 'Тариф уточняется'}</strong>
          {amount > 0 && <span> за {period} {dayWord(period)}</span>}</p>
        <p className="muted">{active ? 'После оплаты новый период добавится к текущему.' : 'Новый период начнётся после подтверждения оплаты.'}</p>
      </div>
      {billingEnabled() ? <Action operation="payment" className="billing-actions">
        <Button type="submit" name="method" value="sbp">{t.sbp}</Button>
        <Button type="submit" variant="outline" name="method" value="card">{t.card}</Button>
        <p className="muted">Оплата проходит на защищённой странице Platega.</p>
      </Action> : <p className="notice">Оплата станет доступна после подключения платёжной системы.</p>}
    </Card>
    <Card className="owner-card"><h2>{t.paymentHistory}</h2>
      {payments.length ? <ul className="record-list billing-history">{payments.map(item => <li key={item.id}>
        <time dateTime={item.createdAt.toISOString()}>{dateLabel(item.createdAt,studio.timezone)}</time>
        <span>{t.paymentStatus[item.status]}</span><strong>{price(item.amountRub)}</strong>
      </li>)}</ul> : <p className="muted">{t.noPayments}</p>}
    </Card>
  </div>
}

export default async function Owner({ searchParams }: { searchParams: Promise<{ tab?: string; period?: string; saved?: string; error?: string; from?: string; to?: string; date?: string; payment?: string }> }) {
  const studio = await currentBusiness()
  if (!studio) redirect('/login')
  const params = await searchParams
  const expired = subscriptionState(studio.subscription?.currentPeriodEnd) === 'expired'
  const selectedTab = params.tab === 'subscription' ? 'billing' : params.tab
  const tab = expired ? tabs[tabs.length - 1] : tabs.find(([key]) => selectedTab === key) ?? tabs[0]

  return <div className="frame owner-shell">
    <header className="site-header">
      <Link href="/owner" className="brand"><span className="brand-mark"><CarFront size={21} aria-hidden="true" /></span>{studio.name}</Link>
      <div className="row">
        <Link className="header-link" href={'/studio/' + studio.slug}><ExternalLink size={17} aria-hidden="true" /><span>{t.publicPage}</span></Link>
        <form action={logout}><Button type="submit" variant="quiet"><LogOut size={18} aria-hidden="true" />{ru.logout}</Button></form>
      </div>
    </header>
    <div className="owner-layout">
      <nav className="owner-nav" aria-label={t.title}>
        {(expired ? [tabs[tabs.length - 1]] : tabs).map(([key, title, Icon]) => <Link key={key} href={'/owner?tab=' + key} aria-current={tab[0] === key ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true" />{title}
        </Link>)}
      </nav>
      <main className="owner-content">
        <h1>{tab[1]}</h1>
        {expired && <p className="notice">{t.expired}</p>}
        {params.error && <p className="error" role="alert">{message(params.error)}</p>}
        {params.saved && <p className="notice" role="status">{t.saved}</p>}
        {tab[0] === 'overview' && <Overview studio={studio} period={params.period === '30' ? 30 : 7} />}
        {tab[0] === 'bookings' && <Bookings studio={studio} date={params.date ?? params.from} />}
        {tab[0] === 'pending' && <PendingBookings studio={studio}/> }
        {tab[0] === 'services' && <div className="owner-stack"><ServiceForm />{(await db.service.findMany({
          where: { businessId: studio.id }, orderBy: { createdAt: 'asc' },
        })).map((item) => <ServiceForm key={item.id} item={item} />)}</div>}
        {tab[0] === 'schedule' && <Schedule studio={studio} />}
        {tab[0] === 'profile' && <Profile studio={studio} />}
        {tab[0] === 'billing' && <Billing studio={studio} payment={params.payment}/>}
      </main>
    </div>
  </div>
}
