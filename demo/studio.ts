import { theme } from '../theme.config'

const { studio: data, services } = theme.content

export const studio = {
  ...data,
  slug: theme.studioSlug,
  demo: theme.isDemo,
  description: data.hero.description,
  address: data.contacts.address,
  phone: data.contacts.phone,
  email: '',
  telegramUrl: data.contacts.telegram,
  hours: Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, ...(index < 5 ? data.contacts.weekdays : data.contacts.weekends) })),
  services,
}
