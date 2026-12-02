import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
try {
  const existing = await db.business.findUnique({ where: { slug: 'demo' } })
  if (existing && !existing.demo) throw new Error('Demo slug is already in use')
  if (!existing) await db.business.create({
    data: {
      slug: 'demo', demo: true, name: 'Контур Детейлинг',
      description: 'Профессиональный уход за автомобилем. Выберите услугу и запишитесь на удобное время.',
      address: 'Москва', timezone: 'Europe/Moscow',
      services: { create: [
        { name: 'Детейлинг-мойка', description: 'Бережное очищение кузова, дисков и труднодоступных зон.', durationMin: 60, priceRub: 2500 },
        { name: 'Химчистка салона', description: 'Глубокая чистка сидений, пластика, ковров и текстиля.', durationMin: 120, priceRub: 6900 },
        { name: 'Защита кузова', description: 'Защитный состав для блеска кузова и простого ухода.', durationMin: 180, priceRub: 12000 },
      ] },
      hours: { create: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, opens: '09:00', closes: '21:00' })) },
    },
  })
} finally { await db.$disconnect() }
