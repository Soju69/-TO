import profile from '../content/korolev.json'
import { theme } from '../theme.config'

export function configureKorolev() {
  theme.contactOnly = true
  theme.studioSlug = 'korolev'
  Object.assign(theme.sections, {booking:false, consultation:false, reviews:true, process:false})
  const {studio} = theme.content
  studio.name = profile.name
  studio.descriptor = profile.descriptor
  studio.hero.title = profile.heroTitle
  studio.hero.description = profile.description
  Object.assign(studio.contacts, profile.contacts, {cityOnly:false})
  theme.galleryUrl = profile.contacts.galleryUrl
  theme.content.services = profile.services.map(item => ({...item, fit:'', durationLabel:'', durationMin:0, fixedPrice:true}))
  theme.content.ratings = [profile.rating]
  theme.content.reviews = profile.reviews.map(text => ({name:'Отзыв из Яндекс Карт', text}))
}
