import { ru } from '@/lib/ru'

export const studio = {
  slug: 'pages-demo',
  demo: true,
  name: 'Контур Детейлинг',
  description: ru.pages.heroDescription,
  address: 'Москва',
  phone: '+7 000 000-00-00',
  email: 'hello@kontur.example',
  telegramUrl: 'https://telegram.org/',
  vkUrl: 'https://vk.com/',
  timezone: 'Europe/Moscow',
  hours: Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, opens: '09:00', closes: '21:00' })),
  services: [
    { id: 'wash', name: 'Детейлинг-мойка', description: 'Бережное очищение кузова, дисков и труднодоступных зон.', durationMin: 60, priceRub: 2500 },
    { id: 'interior', name: 'Химчистка салона', description: 'Глубокая чистка сидений, пластика, ковров и текстиля.', durationMin: 120, priceRub: 6900 },
    { id: 'body', name: 'Защита кузова', description: 'Защитный состав для блеска кузова и простого ухода.', durationMin: 180, priceRub: 12000 },
  ],
}
