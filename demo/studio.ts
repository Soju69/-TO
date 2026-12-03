import { theme } from '../theme.config'

const { studio: data, services } = theme.content

export const studio = {
  ...data,
  slug: 'pages-demo',
  demo: theme.isDemo,
  description: data.hero.description,
  address: data.contacts.address,
  phone: data.contacts.phone,
  email: '',
  telegramUrl: data.contacts.telegram,
  hours: Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, opens: data.contacts.opens, closes: data.contacts.closes })),
  services,
}
