import { theme } from '../theme.config'

export type StudioConfig = {
  slug:string; name:string; description:string; address:string; phone:string; telegram:string; timezone:string;
  heroUrl:string; pushPublicKey?:string; canBook:boolean; hours:NonNullable<typeof theme.liveHours>; services:typeof theme.content.services;
}

export function configureStudio(config: StudioConfig) {
  theme.isDemo = false
  theme.studioSlug = config.slug
  theme.assetBase = '/studio-app'
  theme.liveHeroUrl = config.heroUrl
  theme.livePushKey = config.pushPublicKey ?? ''
  theme.liveHours = config.hours
  theme.bookingEndpoint = '/api/public/' + config.slug
  theme.sections.booking = config.canBook
  theme.sections.consultation = config.canBook
  theme.copy.privacyUrl = '/privacy'
  const studio = theme.content.studio
  studio.name = config.name
  studio.timezone = config.timezone
  studio.hero.description = config.description
  if (config.heroUrl) studio.hero.imageAlt = config.name
  Object.assign(studio.contacts,{address:config.address,phone:config.phone,telegram:config.telegram,
    mapUrl:config.address ? 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(config.address) : ''})
  theme.content.services = config.services
}
