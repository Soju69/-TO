import { profiles, type ProfileId } from '../profiles'
import { theme } from '../../theme.config'

export const themeCss = [
  ...theme.neutral.map((value, index) => '--p-n' + index + ':' + value),
  '--p-accent:' + theme.accent, '--p-ink:' + theme.accentInk, '--p-border:' + theme.border,
  '--p-danger:' + theme.danger, '--p-radius:' + theme.radius + 'px', '--p-heading:' + theme.fonts.heading,
  '--p-body:' + theme.fonts.body, 'color-scheme:' + theme.scheme,
].join(';')

const { studio, faq, services } = theme.content
const { seo, contacts } = studio
const businessId = seo.url + '#studio'
export const metadata = {
  title: seo.title,
  description: seo.description,
  canonical: seo.url,
  structured: {
    '@context':'https://schema.org',
    '@graph': [
      { '@id':businessId, '@type':['LocalBusiness','AutomotiveBusiness'], name:studio.name, description:seo.description, url:seo.url,
        address:{'@type':'PostalAddress',addressLocality:contacts.cityOnly ? contacts.address : undefined,
          streetAddress:contacts.cityOnly ? undefined : contacts.address,addressCountry:'RU'},
        telephone:contacts.phone || undefined, openingHours:['Mo-Fr ' + contacts.weekdays.opens + '-' + contacts.weekdays.closes,'Sa-Su ' + contacts.weekends.opens + '-' + contacts.weekends.closes],
        logo:theme.logo || undefined, sameAs:[contacts.whatsapp,contacts.telegram,contacts.max].filter(Boolean) },
      ...services.map(item => ({'@type':'Service', name:item.name, description:item.description,
        provider:{'@id':businessId}, offers:{'@type':'Offer',priceSpecification:{'@type':'PriceSpecification',minPrice:item.priceRub,priceCurrency:'RUB'}}})),
      ...(theme.sections.faq && faq.length ? [{'@type':'FAQPage',mainEntity:faq.map(item => ({'@type':'Question',name:item.question,
        acceptedAnswer:{'@type':'Answer',text:item.answer}}))}] : []),
    ],
  },
}

export const manifestTheme = {
  name: studio.name + ' · ' + studio.descriptor, short_name:studio.name,
  theme_color:theme.neutral[0], background_color:theme.neutral[0],
}

export function profileMetadata(id: ProfileId) {
  const profile = profiles[id]
  const profileId = profile.seo.url + '#studio'
  return {
    title:profile.seo.title,description:profile.description,canonical:profile.seo.url,
    structured:{
      '@context':'https://schema.org',
      '@graph':[
        {'@id':profileId,'@type':'AutomotiveBusiness',name:profile.name,url:profile.seo.url,
          address:{'@type':'PostalAddress',streetAddress:profile.contacts.address,addressCountry:'RU'},
          telephone:profile.contacts.phone,
          openingHours:profile.schedule ? ['Mo-Su ' + profile.schedule.opens + '-' + profile.schedule.closes] : undefined,
          hasMap:profile.contacts.mapUrl,sameAs:[profile.contacts.telegram]},
        ...profile.services.map(item => ({
          '@type':'Service',name:item.name,description:item.description,provider:{'@id':profileId},
          offers:{'@type':'Offer',...('fixedPrice' in item && item.fixedPrice === false
            ? {priceSpecification:{'@type':'PriceSpecification',minPrice:item.priceRub,priceCurrency:'RUB'}}
            : {price:item.priceRub,priceCurrency:'RUB'})},
        })),
      ],
    },
  }
}

export const profileManifests = Object.fromEntries(Object.entries(profiles).map(([id,profile]) =>
  [id,{...manifestTheme,name:profile.heroTitle,short_name:profile.name}]))
