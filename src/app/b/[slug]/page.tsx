import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DateTime } from 'luxon'
import { vapid } from '@/lib/web-push'
import { db } from '@/lib/db'
import { ru } from '@/lib/ru'
import { subscriptionState } from '@/lib/subscription'
import { slug as slugSchema } from '@/lib/validation'
import { PublicInteractions } from '@/components/public-interactions'
import { StudioView } from '@/components/studio-view'

export const dynamic = 'force-dynamic'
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
  const heroUrl = hero ? mediaUrl(hero.id) : null
  const now = DateTime.now().setZone(studio.timezone)
  const canBook = studio.demo || subscriptionState(studio.subscription?.currentPeriodEnd) !== 'expired'

  const displayStudio = studio.demo ? { ...studio, description: ru.pages.heroDescription } : studio
  return <StudioView studio={displayStudio} canBook={canBook}
    logo={logo && <Image src={mediaUrl(logo.id)} width={36} height={36} alt="" />}
    hero={heroUrl && <Image className="hero-image" src={heroUrl} fill loading="eager" fetchPriority="high"
      sizes="(max-width: 800px) 100vw, 1180px" alt={studio.name} />}
    car={studio.demo && !heroUrl ? <Image className="hero-car" src="/demo-car.webp" width={1440} height={480}
      loading="eager" fetchPriority="high" alt={ru.location.heroCar} /> : undefined}
    servicePhotos={studio.demo ? '/demo-service-photos.webp' : undefined}
    serviceImages={Object.fromEntries(studio.images.filter(item => item.kind.startsWith('service:')).map(item => [item.kind.slice(8),mediaUrl(item.id)]))}
    ownerLink={<Link href="/owner" prefetch={false} className="header-link">{ru.owner}</Link>}
    gallery={gallery.length ? <div className="service-grid gallery-grid">{gallery.map((image, index) => <div key={image.id} className="gallery-image">
      <Image src={mediaUrl(image.id)} alt={ru.gallery + ' · ' + (index + 1)} fill sizes="(max-width: 640px) 100vw, 400px" />
    </div>)}</div> : null}
    privacyLink={<Link href="/privacy" prefetch={false}>{ru.policy}</Link>}>
    <PublicInteractions slug={slug} services={studio.services} timezone={studio.timezone} today={now.toISODate()!}
      lastDay={now.plus({ days: 30 }).toISODate()!} enabled={canBook} pushPublicKey={vapid()?.publicKey} />
  </StudioView>
}
