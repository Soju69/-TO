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
