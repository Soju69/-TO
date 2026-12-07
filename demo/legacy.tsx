/// <reference types="vite/client" />
import { PublicInteractions } from '@/components/public-interactions'
import { StudioView } from '@/components/studio-view'
import { ru } from '@/lib/ru'
import { localNow, localRequest } from './local-booking'
import { studio } from './studio'

const carUrl = new URL('../public/demo-car.webp', import.meta.url).href
const servicePhotos = new URL('../public/demo-service-photos.webp', import.meta.url).href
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
