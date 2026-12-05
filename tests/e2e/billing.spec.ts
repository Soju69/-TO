import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { renewalDetails } from '../../src/lib/subscription'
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

test('renewal shows a partial day and separates grace from paid time', () => {
  const now = new Date('2026-12-05T22:00:00Z')
  expect(renewalDetails(new Date('2026-12-05T23:00:00Z'),now)).toMatchObject({state:'active',remaining:1})
  expect(renewalDetails(new Date('2026-12-05T21:00:00Z'),now,3)).toEqual({
    state:'grace',remaining:0,graceEnd:new Date('2026-12-08T21:00:00Z'),
  })
  expect(renewalDetails(new Date('2026-12-02T22:00:00Z'),now,3)).toMatchObject({state:'expired',remaining:0})
})

test('the owner can see renewal days, checkout and history in Billing', async ({page,request,baseURL}) => {
  const slug = 'plan-' + randomUUID().slice(0,8)
  const email = slug + '@example.test'
  const password = 'test-password-123'
  execFileSync(process.execPath,['scripts/provision-owner.mjs','--email',email,'--slug',slug,'--name','Студия биллинга'],{input:password})
  const client = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})})
  try {
    const studio = await client.business.findUniqueOrThrow({where:{slug}})
    await client.subscription.update({where:{businessId:studio.id},data:{currentPeriodEnd:new Date(Date.now() + 6.5 * 86400_000)}})
    const weakLogin = await request.post('/api/auth',{headers:{origin:baseURL!},data:{action:'login',email:'admin',password:'test'}})
    expect(weakLogin.status()).toBe(401)
    await page.goto('/login')
    await expect(page.locator('.auth-art pattern circle')).toHaveCount(1)
    await expect(page.locator('.auth-art')).toBeVisible()
    await page.getByLabel('Электронная почта').fill(email)
    await page.getByLabel('Пароль').fill(password)
    await page.getByRole('button',{name:'Войти',exact:true}).click()
    await page.getByRole('link',{name:'Биллинг',exact:true}).click()
    await expect(page).toHaveURL(/tab=billing/)
    await expect(page.locator('.billing-count')).toHaveText('7 дней')
    await expect(page.getByRole('heading',{name:'Продление подписки'})).toBeVisible()
    await expect(page.getByRole('heading',{name:'История платежей'})).toBeVisible()
    await page.goto('/owner?tab=subscription')
    await expect(page.getByRole('heading',{name:'Биллинг',exact:true})).toBeVisible()
    await client.subscription.update({where:{businessId:studio.id},data:{currentPeriodEnd:new Date(Date.now() - 10 * 86400_000)}})
    await page.goto('/owner')
    await expect(page.getByRole('heading',{name:'Подписка закончилась'})).toBeVisible()
    await expect(page.getByRole('link',{name:'Биллинг',exact:true})).toHaveAttribute('aria-current','page')
  } finally {await client.$disconnect()}
})
