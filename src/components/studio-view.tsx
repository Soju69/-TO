import type { ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, CarFront, Clock3, Droplets, Image as ImageIcon, Mail, MapPin, Phone, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { price, ru } from '@/lib/ru'
import { Reveal } from './public-interactions'
import { StudioMap } from './studio-map'
import { Button, Card } from './ui/control'

const serviceIcons = [Droplets, Sparkles, ShieldCheck]
const moscow = { latitude: 55.7558, longitude: 37.6176 }

type Studio = {
  name: string; description: string; demo: boolean; phone: string; email: string; address: string;
  mapLatitude?: number | null; mapLongitude?: number | null; telegramUrl?: string; vkUrl?: string;
  hours: { weekday: number; opens: string; closes: string }[];
  services: { id: string; name: string; description: string; durationMin: number; priceRub: number }[];
}

export function StudioView({ studio, canBook, logo, hero, car, servicePhotos, ownerLink, gallery, privacyLink, demoNotice, children }: {
  studio: Studio; canBook: boolean; logo?: ReactNode; hero?: ReactNode; car?: ReactNode;
  servicePhotos?: string; ownerLink?: ReactNode; gallery?: ReactNode; privacyLink: ReactNode;
  demoNotice?: string; children: ReactNode;
}) {
  const hasCoordinates = studio.mapLatitude != null && studio.mapLongitude != null
  const point = hasCoordinates ? { latitude: studio.mapLatitude!, longitude: studio.mapLongitude! } : studio.demo ? moscow : undefined

  return <div id="home" className="public-shell">
    <header className="site-header frame">
      <a href="#home" className="brand">
        <span className="brand-mark">{logo ?? <CarFront size={21} aria-hidden="true" />}</span>
        <span>{studio.name}</span>
      </a>
      {studio.demo && ownerLink}
      {!studio.demo && studio.phone && <a className="header-link" href={'tel:' + studio.phone}><Phone size={17} aria-hidden="true" /><span>{studio.phone}</span></a>}
    </header>
    <main className="frame">
      <Reveal>
        <section className={'hero' + (car ? ' hero-with-car' : '')}>
          {car ? <div className="hero-car-stage">{car}</div> : hero ?? <div className="hero-placeholder"><CarFront size={100} strokeWidth={0.75} aria-hidden="true" /></div>}
          <div className="hero-scrim" />
          <div className="hero-info glass">
            <div className="hero-copy">
              {studio.demo && <p className="hero-category">{ru.demo}</p>}
              <h1>{studio.name}</h1>
              {studio.description && <p>{studio.description}</p>}
            </div>
            {canBook && <a href="#booking" className="hero-book"><CalendarDays size={18} aria-hidden="true" />{ru.book}</a>}
          </div>
        </section>

        <section id="services" className="section" data-reveal>
          <h2>{ru.services}</h2><p className="muted section-intro">{ru.servicesIntro}</p>
          {studio.services.length ? <div className="service-grid">{studio.services.map((item, index) => {
            const Icon = serviceIcons[index % serviceIcons.length]
            const photoIndex = index % serviceIcons.length
            return <Card className="service-card" key={item.id}>
              <div className="service-visual" aria-hidden="true"
                style={servicePhotos ? { backgroundImage: 'url(' + servicePhotos + ')', backgroundPosition: (photoIndex * 50) + '% center' } : undefined}>
                {!servicePhotos && <Icon size={34} strokeWidth={1.2} />}
              </div>
              <div className="service-content">
                <h3>{item.name}</h3>
                <p className="muted service-desc">{item.description}</p>
                <div className="service-bottom">
                  <div className="service-meta"><strong>{price(item.priceRub)}</strong>
                    <span className="muted duration"><Clock3 size={15} aria-hidden="true" />{item.durationMin} {ru.minutes}</span></div>
                  {canBook && <Button asChild variant="outline"><a href="#booking" data-service={item.id}>{ru.select}</a></Button>}
                </div>
              </div>
            </Card>
          })}</div> : <Card className="empty">{ru.emptyServices}</Card>}
        </section>

        <section className="section" data-reveal>
          <h2>{ru.gallery}</h2>
          {gallery ?? <Card className="empty photo-empty"><ImageIcon size={24} aria-hidden="true" />{ru.photoEmpty}</Card>}
        </section>

        <section className="section" data-reveal>
          <h2>{ru.location.title}</h2>
          <div className="location-grid">
            <StudioMap address={studio.address} city={studio.demo && !hasCoordinates} point={point} />
            <Card className="hours-card">
              <h3><Clock3 size={20} aria-hidden="true" />{ru.hours}</h3>
              <dl className="hours-list">{ru.weekdays.map((label, index) => {
                const hours = studio.hours.find((item) => item.weekday === index + 1)
                return <div key={label}><dt>{label}</dt><dd className={hours ? '' : 'muted'}>{hours ? hours.opens + '–' + hours.closes : ru.closed}</dd></div>
              })}</dl>
            </Card>
          </div>
        </section>

        {children}
      </Reveal>
    </main>
    <footer className="frame site-footer">
      <CarFront className="footer-car" size={260} strokeWidth={.45} aria-hidden="true" />
      <div className="footer-content">
        <h2>{ru.contacts}</h2>
        <address className="footer-contacts">
          {studio.address && <span><MapPin size={17} aria-hidden="true" />{studio.address}</span>}
          {studio.phone && <a href={'tel:' + studio.phone}><Phone size={17} aria-hidden="true" />{studio.phone}</a>}
          {studio.email && <a href={'mailto:' + studio.email}><Mail size={17} aria-hidden="true" />{studio.email}</a>}
          {!studio.address && !studio.phone && !studio.email && <span>{ru.emptyContacts}</span>}
        </address>
        {(studio.telegramUrl || studio.vkUrl) && <div className="row footer-socials">
          {studio.telegramUrl && <a href={studio.telegramUrl} target="_blank" rel="noopener noreferrer"><Send size={16} aria-hidden="true" />Telegram</a>}
          {studio.vkUrl && <a href={studio.vkUrl} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={16} aria-hidden="true" />{ru.location.vk}</a>}
        </div>}
        {(studio.demo || privacyLink) && <div className="footer-meta">
          {studio.demo && <span>{demoNotice ?? ru.demoNotice}</span>}{privacyLink}
        </div>}
      </div>
    </footer>
  </div>
}
