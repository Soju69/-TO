/// <reference types="vite/client" />
import { useState } from 'react'
import { CalendarDays, CarFront } from 'lucide-react'
import { PublicInteractions } from '@/components/public-interactions'
import { StudioView } from '@/components/studio-view'
import { Button, Card } from '@/components/ui/control'
import { dateLabel, ru } from '@/lib/ru'
import { deleteVisit, localNow, localRequest, records, setVisitStatus, type VisitStatus } from './local-booking'
import { studio } from './studio'

const carUrl = new URL('../public/demo-car.webp', import.meta.url).href
const servicePhotos = new URL('../public/demo-service-photos.webp', import.meta.url).href
export function OwnerPreview() {
  const [bookings, setBookings] = useState(records)
  return <div className="frame owner-shell">
    <header className="site-header">
      <a href="./" className="brand"><span className="brand-mark"><CarFront size={21} aria-hidden="true" /></span>{studio.name}</a>
      <a href="./" className="header-link">{ru.pages.home}</a>
    </header>
    <div className="owner-layout">
      <nav className="owner-nav" aria-label={ru.cabinet.title}>
        <a href="#records" aria-current="page"><CalendarDays size={20} aria-hidden="true" />{ru.cabinet.bookings}</a>
      </nav>
      <main className="owner-content" id="records">
        <h1>{ru.pages.owner}</h1>
        <p className="notice">{ru.pages.notice}</p>
        <div className="owner-stack">
          {bookings.length ? bookings.map((item) => <Card className="owner-card" key={item.access}>
            <h2>{studio.services.find((service) => service.id === item.serviceId)?.name ?? (item.serviceId === 'wash' ? 'Детейлинг-мойка' : 'Услуга')}</h2>
            <time dateTime={item.startsAt}>{dateLabel(item.startsAt, studio.timezone)}</time>
            <label className="field"><span>Статус записи</span><select className="control" value={item.status ?? 'CONFIRMED'} onChange={event => {
              setVisitStatus(item.access, event.target.value as VisitStatus)
              setBookings(records())
            }}>
              <option value="PENDING">В обработке</option><option value="CONFIRMED">Подтверждена</option>
              <option value="CANCELLED">Отменена</option><option value="DONE">Завершена</option>
            </select></label>
            <div><Button variant="outline" type="button" onClick={() => { deleteVisit(item.access); setBookings(records()) }}>
              {ru.pages.remove}
            </Button></div>
          </Card>) : <Card className="owner-card">{ru.pages.empty}</Card>}
        </div>
      </main>
    </div>
  </div>
}

export function ClassicPreview() {
  const now = localNow()
  return <StudioView studio={studio} canBook demoNotice={ru.pages.notice}
    car={<img className="hero-car" src={carUrl} alt={ru.location.heroCar} fetchPriority="high" width={1440} height={480} />}
    servicePhotos={servicePhotos}
    ownerLink={<a href="?cabinet" className="header-link">{ru.pages.owner}</a>}
    privacyLink={null}>
    <PublicInteractions slug={studio.slug} services={studio.services} timezone={studio.timezone} today={now.toISODate()!}
      lastDay={now.plus({ days: 30 }).toISODate()!} enabled demo request={localRequest} />
  </StudioView>
}
