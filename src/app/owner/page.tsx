import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { CalendarDays, CarFront, ChevronLeft, ChevronRight, Clock3, CreditCard, ExternalLink, LayoutDashboard, LayoutGrid, LogOut, Settings2 } from 'lucide-react'
import { DateTime } from 'luxon'
import type { Service } from '@prisma/client'
import { Button, Card, Field, Input } from '@/components/ui/control'
import { currentBusiness } from '@/lib/security'
import { db } from '@/lib/db'
import { dateLabel, message, price, ru } from '@/lib/ru'
import { DecisionButtons, OwnerOverview, type OwnerVisit } from '@/components/owner-overview'
import { OwnerBilling } from '@/components/owner-billing'
import { subscriptionState } from '@/lib/subscription'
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

function ServiceForm({ item, photo }: { item?: Service; photo?:string }) {
  return <Card className="owner-card">
    <Action operation="service" id={item?.id}>
      <Field label={t.serviceName}><Input name="name" defaultValue={item?.name} required minLength={2} maxLength={100} /></Field>
      <Field label={t.serviceDesc}><textarea className="control" name="description" rows={2} defaultValue={item?.description} maxLength={700} /></Field>
      <div className="form-grid">
        <Field label={t.price}><Input name="priceRub" type="number" defaultValue={item?.priceRub} min={0} max={2_000_000} required /></Field>
        <Field label={t.duration}><Input name="durationMin" type="number" defaultValue={item?.durationMin ?? 60} min={5} max={720} required /></Field>
      </div>
      {photo && <Image className="preview-image" src={'/api/media/' + photo} alt={item?.name ?? ''} width={176} height={118}/>}
      <Field label="Фото услуги"><Input name="file" type="file" accept="image/jpeg,image/png,image/webp"/></Field>
      <Field label="Лимит записей на услугу в день"><select className="control" name="dailyLimit" defaultValue={item?.dailyLimit ?? ''}>
        <option value="">По свободным боксам</option><option value="1">Одна запись</option><option value="2">До двух записей, с резервом бокса</option>
      </select></Field>
      {item && <label className="consent"><input name="active" type="checkbox" defaultChecked={item.active} /> {t.active}</label>}
      <Button type="submit">{item ? t.save : t.addService}</Button>
    </Action>
    {item && <Action operation="archive" id={item.id} className="remove-form"><Button type="submit" variant="quiet">{t.remove}</Button></Action>}
  </Card>
}

type Studio = NonNullable<Awaited<ReturnType<typeof currentBusiness>>>

async function Overview({studio}: {studio:Studio}) {
  const today = DateTime.now().setZone(studio.timezone).startOf('day')
  const rows = await db.booking.findMany({
    where:{businessId:studio.id,status:{not:'HELD'},OR:[{startsAt:{gte:today.toJSDate()}},{status:'PENDING'}]},
    include:{service:{select:{name:true}}},orderBy:{startsAt:'asc'},
  })
  const visits = rows.flatMap((item):OwnerVisit[] => item.status === 'HELD' ? [] : [{
    id:item.id,service:item.service.name,status:item.status,startsAt:item.startsAt.toISOString(),name:item.clientName,
    phone:item.clientPhone,priceRub:item.priceRub,carClass:item.carClass,boxNumber:item.boxNumber,
  }])
  const todayIds = rows.filter(item => item.startsAt >= today.toJSDate() && item.startsAt < today.plus({days:1}).toJSDate()).map(item => item.id)
  return <OwnerOverview visits={visits} today={todayIds} timezone={studio.timezone} boxes={studio.boxCount} decide={save}/>
}

async function Catalog({studio}: {studio:Studio}) {
  const [services,images] = await Promise.all([
    db.service.findMany({where:{businessId:studio.id},orderBy:{createdAt:'asc'}}),
    db.media.findMany({where:{businessId:studio.id,kind:{startsWith:'service:'}},select:{id:true,kind:true}}),
  ])
  const imagesByKind = new Map(images.map(item => [item.kind,item.id]))
  return <div className="owner-stack">
    <details className="owner-catalog-item" open><summary>{t.addService}</summary><ServiceForm/></details>
    {services.map(item => <details className="owner-catalog-item" key={item.id}>
      <summary>{item.name}<span>{price(item.priceRub)}</span></summary>
      <ServiceForm item={item} photo={imagesByKind.get('service:' + item.id)}/>
    </details>)}
  </div>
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
      <Link scroll={false} href={href(selected.minus({days:1}))} className="button button-outline" aria-label="Предыдущий день"><ChevronLeft size={20}/></Link>
      <time dateTime={selected.toISODate()!}>{selected.setLocale('ru').toFormat('cccc, d MMMM')}</time>
      <Link scroll={false} href={href(selected.plus({days:1}))} className="button button-outline" aria-label="Следующий день"><ChevronRight size={20}/></Link>
      {!selected.hasSame(today,'day') && <Link scroll={false} href={href(today)} className="button button-quiet">Сегодня</Link>}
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
      <DecisionButtons/>
    </Action>
  </Card>)}</div> : <Card className="empty">Нет записей, которые нужно подтвердить.</Card>
}

async function Profile({ studio }: { studio: Studio }) {
  const publicKey = vapid()?.publicKey
  const [images, telegram] = await Promise.all([
    db.media.findMany({ where: { businessId: studio.id }, select: { id: true, kind: true } }),
    db.telegramConnection.findUnique({ where: { businessId: studio.id }, select: { chatId: true } }),
  ])
  return <div className="owner-stack">
    <Card className="owner-card"><Action operation="boxes">
      <Field label="Сколько боксов работает одновременно"><select className="control" name="boxCount" defaultValue={studio.boxCount}>
        <option value="2">2 бокса</option><option value="3">3 бокса</option>
      </select></Field><Button type="submit">{t.save}</Button>
    </Action></Card>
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

async function Billing({studio, payment}: {studio:Studio; payment?:string}) {
  const payments = await db.payment.findMany({where:{businessId:studio.id},orderBy:{createdAt:'desc'},take:30})
  return <OwnerBilling end={studio.subscription?.currentPeriodEnd} timezone={studio.timezone}
    amount={billingAmount()} period={billingPeriodDays()} payments={payments} payment={payment}
    checkout={billingEnabled() ? <Action operation="payment" className="billing-actions">
      <Button type="submit" name="method" value="sbp">{t.sbp}</Button>
      <Button type="submit" variant="outline" name="method" value="card">{t.card}</Button>
      <p className="muted">Оплата проходит на защищённой странице Platega.</p>
    </Action> : undefined}/>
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
        {(expired ? [tabs[tabs.length - 1]] : tabs).map(([key, title, Icon]) => <Link key={key} scroll={false} href={'/owner?tab=' + key} aria-current={tab[0] === key ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true" />{title}
        </Link>)}
      </nav>
      <main className="owner-content">
        <h1>{tab[1]}</h1>
        {expired && <p className="notice">{t.expired}</p>}
        {params.error && <p className="error" role="alert">{message(params.error)}</p>}
        {params.saved && <p className="notice" role="status">{t.saved}</p>}
        {tab[0] === 'overview' && <Overview studio={studio}/>}
        {tab[0] === 'bookings' && <Bookings studio={studio} date={params.date ?? params.from} />}
        {tab[0] === 'pending' && <PendingBookings studio={studio}/> }
        {tab[0] === 'services' && <Catalog studio={studio}/>}
        {tab[0] === 'profile' && <Profile studio={studio} />}
        {tab[0] === 'billing' && <Billing studio={studio} payment={params.payment}/>}
      </main>
    </div>
  </div>
}
