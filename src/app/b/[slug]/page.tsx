import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, CarFront, Clock3, Droplets, Image as ImageIcon, Mail, MapPin, Phone, ShieldCheck, Sparkles } from 'lucide-react'
import { DateTime } from 'luxon'
import { db } from '@/lib/db'
import { price, ru } from '@/lib/ru'
import { subscriptionState } from '@/lib/subscription'
import { slug as slugSchema } from '@/lib/validation'
import { PublicInteractions, Reveal } from '@/components/public-interactions'
import { Button, Card } from '@/components/ui/control'

export const dynamic = 'force-dynamic'
const serviceIcons = [Droplets, Sparkles, ShieldCheck]
const mediaUrl = (id: string) => '/api/media/' + id

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  if (!slugSchema.safeParse(slug).success) return {}
  return { manifest: '/b/' + slug + '/manifest.webmanifest' }
}

export default async function StudioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!slugSchema.safeParse(slug).success) notFound()
  const studio = await db.business.findUnique({
    where: { slug },
    include: {
      subscription: true, services: { where: { active: true }, orderBy: { createdAt: 'asc' } },
      hours: { orderBy: { weekday: 'asc' } },
      images: { select: { id: true, kind: true }, orderBy: { createdAt: 'asc' } },
    },
  })
  if (!studio) notFound()
  const hero = studio.images.find((item) => item.kind === 'hero')
  const logo = studio.images.find((item) => item.kind === 'logo')
  const gallery = studio.images.filter((item) => item.kind === 'gallery')
  const heroUrl = hero ? mediaUrl(hero.id) : studio.demo ? '/demo-hero.webp' : null
  const now = DateTime.now().setZone(studio.timezone)
  const canBook = studio.demo || subscriptionState(studio.subscription?.currentPeriodEnd) !== 'expired'

  return <div id="home" className="public-shell">
    <header className="site-header frame">
      <a href="#home" className="brand">
        <span className="brand-mark">{logo ? <Image src={mediaUrl(logo.id)} width={36} height={36} alt="" /> : <CarFront size={21} aria-hidden="true" />}</span>
        <span>{studio.name}</span>
      </a>
      {studio.demo && <Link href="/owner" prefetch={false} className="header-link">{ru.owner}</Link>}
      {!studio.demo && studio.phone && <a className="header-link" href={'tel:' + studio.phone}><Phone size={17} aria-hidden="true" /><span>{studio.phone}</span></a>}
    </header>
    <main className="frame">
      <Reveal>
        <section className="hero">
          {heroUrl ? <Image className="hero-image" src={heroUrl} fill loading="eager" fetchPriority="high" sizes="(max-width: 800px) 100vw, 1180px" alt={studio.name} />
            : <div className="hero-placeholder"><CarFront size={100} strokeWidth={0.75} aria-hidden="true" /></div>}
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
          {gallery.length ? <div className="service-grid gallery-grid">{gallery.map((image, index) => <div key={image.id} className="gallery-image">
            <Image src={mediaUrl(image.id)} alt={ru.gallery + ' · ' + (index + 1)} fill sizes="(max-width: 640px) 100vw, 400px" />
          </div>)}</div> : <Card className="empty photo-empty"><ImageIcon size={24} aria-hidden="true" />{ru.photoEmpty}</Card>}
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

        <PublicInteractions slug={slug} services={studio.services} timezone={studio.timezone} today={now.toISODate()!}
          lastDay={now.plus({ days: 30 }).toISODate()!} enabled={canBook} />
      </Reveal>
    </main>
    <footer className="frame site-footer">{studio.demo && <span>{ru.demoNotice}</span>}<Link href="/privacy" prefetch={false}>{ru.policy}</Link></footer>
  </div>
}
