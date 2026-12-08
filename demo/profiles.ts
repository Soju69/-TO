import armorCar from '../content/armor-car.json'
import korolev from '../content/korolev.json'
import { theme } from '../theme.config'

type ContactProfile = {
  name:string; descriptor:string; heroTitle:string; description:string;
  contacts:{address:string; phone:string; telegram:string; mapUrl:string; addressUrl?:string; galleryUrl?:string};
  priceList?:boolean;
  heroImage?:'ppf';
  services:{id:string; name:string; description?:string; priceRub:number; fixedPrice?:boolean; image?:string; group?:string}[];
  rating?: (typeof theme.content.ratings)[number];
  reviews?:string[];
  seo:{title:string;url:string};
}

export const profiles: Record<'korolev' | 'armor-car', ContactProfile> = {'korolev':korolev,'armor-car':{
  ...armorCar,heroImage:armorCar.heroImage === 'ppf' ? 'ppf' : undefined,
}}
export type ProfileId = keyof typeof profiles

export function isProfile(value: string | undefined): value is ProfileId {
  return typeof value === 'string' && Object.hasOwn(profiles,value)
}

export function configureProfile(id: ProfileId) {
  const profile: ContactProfile = profiles[id]
  theme.contactOnly = true
  theme.studioSlug = id
  theme.catalogAsPriceList = profile.priceList ?? false
  theme.profileHero = profile.heroImage ?? ''
  Object.assign(theme.sections,{booking:false,consultation:false,reviews:!!profile.rating,process:false})
  const {studio} = theme.content
  studio.name = profile.name
  studio.descriptor = profile.descriptor
  studio.hero.title = profile.heroTitle
  studio.hero.description = profile.description
  const {address,phone,telegram,mapUrl,addressUrl,galleryUrl} = profile.contacts
  Object.assign(studio.contacts,{address,phone,telegram,mapUrl,cityOnly:false})
  theme.addressUrl = addressUrl ?? ''
  theme.galleryUrl = galleryUrl ?? ''
  theme.content.services = profile.services.map(item => ({
    ...item,description:item.description ?? '',image:item.image ?? '',fit:'',durationLabel:'',durationMin:0,
    fixedPrice:item.fixedPrice ?? true,
  }))
  theme.content.ratings = profile.rating ? [profile.rating] : []
  theme.content.reviews = (profile.reviews ?? []).map(text => ({name:'Отзыв из Яндекс Карт',text}))
}
