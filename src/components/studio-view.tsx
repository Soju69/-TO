import type { ReactNode } from 'react'
import { CalendarDays, CarFront, Clock3, Droplets, Image as ImageIcon, Mail, MapPin, Phone, ShieldCheck, Sparkles } from 'lucide-react'
import { price, ru } from '@/lib/ru'
import { Reveal } from './public-interactions'
import { Button, Card } from './ui/control'

const serviceIcons = [Droplets, Sparkles, ShieldCheck]

type Studio = {
  name: string; description: string; demo: boolean; phone: string; email: string; address: string;
  hours: { weekday: number; opens: string; closes: string }[];
  services: { id: string; name: string; description: string; durationMin: number; priceRub: number }[];
}

export function StudioView({ studio, canBook, logo, hero, ownerLink, gallery, privacyLink, demoNotice, children }: {
  studio: Studio; canBook: boolean; logo?: ReactNode; hero?: ReactNode; ownerLink?: ReactNode;
  gallery?: ReactNode; privacyLink: ReactNode; demoNotice?: string; children: ReactNode;
}) {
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
        <section className="hero">
          {hero ?? <div className="hero-placeholder"><CarFront size={100} strokeWidth={0.75} aria-hidden="true" /></div>}
          <div className="hero-scrim" />
          <div className="hero-copy">
            {studio.demo && <p className="hero-category">{ru.demo}</p>}
            <h1>{studio.name}</h1>
            {studio.description && <p>{studio.description}</p>}
          </div>
          {canBook && <a href="#booking" className="hero-book glass"><CalendarDays size={20} aria-hidden="true" /><span>{ru.book}</span></a>}
        </section>

        <section id="services" className="section" data-reveal>
          <h2>{ru.services}</h2><p className="muted section-intro">{ru.servicesIntro}</p>
          {studio.services.length ? <div className="service-grid">{studio.services.map((item, index) => {
            const Icon = serviceIcons[index % serviceIcons.length]
            return <Card className="service-card" key={item.id}>
              <div className="service-top"><span className="service-icon"><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
                <span className="muted duration"><Clock3 size={15} aria-hidden="true" />{item.durationMin} {ru.minutes}</span></div>
              <h3>{item.name}</h3><p className="muted service-desc">{item.description}</p>
              <div className="service-bottom"><strong>{price(item.priceRub)}</strong>
                {canBook && <Button asChild variant="outline"><a href="#booking" data-service={item.id}>{ru.select}</a></Button>}</div>
            </Card>
          })}</div> : <Card className="empty">{ru.emptyServices}</Card>}
        </section>

        <section className="section" data-reveal>
          <h2>{ru.gallery}</h2>
          {gallery ?? <Card className="empty photo-empty"><ImageIcon size={24} aria-hidden="true" />{ru.photoEmpty}</Card>}
        </section>

        <section className="section" data-reveal>
          <h2>{ru.contacts}</h2>
          <div className="contact-grid">
            <Card className="contact-card">
              {studio.address && <p><MapPin size={19} aria-hidden="true" />{studio.address}</p>}
              {studio.phone && <p><Phone size={19} aria-hidden="true" /><a href={'tel:' + studio.phone}>{studio.phone}</a></p>}
              {studio.email && <p><Mail size={19} aria-hidden="true" /><a href={'mailto:' + studio.email}>{studio.email}</a></p>}
              {!studio.address && !studio.phone && !studio.email && <p className="muted">{ru.emptyContacts}</p>}
            </Card>
            <Card className="contact-card">
              <h3>{ru.hours}</h3>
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
    <footer className="frame site-footer">{studio.demo && <span>{demoNotice ?? ru.demoNotice}</span>}privacyLink</footer>
  </div>
}
