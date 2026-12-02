import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { applyCallback } from '../../src/lib/payments'

test('concurrent confirmed webhooks extend the subscription once', async () => {
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
  const now = new Date(Date.now() + 10 * 86400_000)
  const studio = await client.business.create({
    data: { slug: 'billing-' + randomUUID(), name: 'Тест оплаты', subscription: { create: { currentPeriodEnd: now } } },
  })
  try {
    const payment = await client.payment.create({
      data: { businessId: studio.id, amountRub: 950, periodDays: 30, method: 'sbp', providerId: randomUUID() },
    })
    const event = { id: payment.providerId!, amount: 950, currency: 'RUB', status: 'CONFIRMED', payload: payment.id }
    const provider = {
      async status() { return { id: event.id, payload: payment.id, status: 'CONFIRMED', paymentDetails: { amount: 950, currency: 'RUB' } } },
      async create() { throw new Error('Unexpected request to create a checkout') },
    }
    await Promise.all([applyCallback(event, provider), applyCallback(event, provider)])
    const subscription = await client.subscription.findUniqueOrThrow({ where: { businessId: studio.id } })
    expect(subscription.currentPeriodEnd.getTime()).toBe(now.getTime() + 30 * 86400_000)
    expect(await client.audit.count({ where: { businessId: studio.id, action: 'billing.confirmed', objectId: payment.id } })).toBe(1)
  } finally {
    await client.business.delete({ where: { id: studio.id } })
    await client.$disconnect()
  }
})
