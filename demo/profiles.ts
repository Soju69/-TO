import armorCar from '../content/armor-car.json'
import korolev from '../content/korolev.json'
import { theme } from '../theme.config'

type StudioProfile = {
  name:string; descriptor:string; heroTitle:string; description:string;
  contacts:{address:string; phone:string; telegram:string; mapUrl:string; addressUrl?:string; galleryUrl?:string};
  previewBooking?:boolean;
  schedule?:{opens:string;closes:string};
  serviceImages?:Record<string,string>;
  heroImage?:'ppf';
  services:{id:string; name:string; description?:string; priceRub:number; fixedPrice?:boolean; image?:string; group?:string; searchTerms?:string[]}[];
  rating?: (typeof theme.content.ratings)[number];
  reviews?:string[];
  seo:{title:string;url:string};
}

export const profiles: Record<'korolev' | 'armor-car', StudioProfile> = {'korolev':korolev,'armor-car':{
  ...armorCar,heroImage:armorCar.heroImage === 'ppf' ? 'ppf' : undefined,
}}
export type ProfileId = keyof typeof profiles

export function isProfile(value: string | undefined): value is ProfileId {
  return typeof value === 'string' && Object.hasOwn(profiles,value)
}

export function configureProfile(id: ProfileId) {
  const profile: StudioProfile = profiles[id]
  const canBook = profile.previewBooking ?? false
  theme.contactOnly = !canBook
  theme.showCarClass = !canBook
  theme.studioSlug = id
  theme.profileHero = profile.heroImage ?? ''
  Object.assign(theme.sections,{booking:canBook,consultation:canBook,reviews:!!profile.rating,process:canBook})
  const {studio} = theme.content
  studio.name = profile.name
  studio.descriptor = profile.descriptor
  studio.hero.title = profile.heroTitle
  studio.hero.description = profile.description
  const {address,phone,telegram,mapUrl,addressUrl,galleryUrl} = profile.contacts
  Object.assign(studio.contacts,{address,phone,telegram,mapUrl,cityOnly:false})
  if (profile.schedule) {
    studio.contacts.weekdays = profile.schedule
    studio.contacts.weekends = profile.schedule
    studio.contacts.hours = 'Ежедневно ' + profile.schedule.opens + '–' + profile.schedule.closes
  }
  theme.addressUrl = addressUrl ?? ''
  theme.galleryUrl = galleryUrl ?? ''
  if (canBook) theme.copy.demo = 'Запись для показа сохранится в этом браузере. Введённые контакты не сохраняются.'
  theme.content.services = profile.services.map(item => ({
    ...item,description:item.description ?? '',image:item.image ?? profile.serviceImages?.[item.group ?? ''] ?? profile.heroImage ?? '',fit:'',durationLabel:'',durationMin:canBook ? 60 : 0,
    fixedPrice:item.fixedPrice ?? true,
  }))
  theme.content.ratings = profile.rating ? [profile.rating] : []
  theme.content.reviews = (profile.reviews ?? []).map(text => ({name:'Отзыв из Яндекс Карт',text}))
}
