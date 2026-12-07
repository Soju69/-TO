import { z } from 'zod'
import { db } from './db'
import { AppError } from './http'
import { equal, appOrigin } from './security'
import { lockBusiness } from './bookings'
import { extendPeriod, positiveInt } from './subscription'

export type Method = 'sbp' | 'card'
interface PaymentProvider {
  create(input: { id: string; businessId: string; amount: number; method: Method }): Promise<{ transactionId: string; redirect: string }>
  status(id: string): Promise<{ id: string; status: string; paymentDetails: { amount: number; currency: string }; payload: string }>
}

const transaction = z.object({
  id: z.uuid(), status: z.string(), paymentDetails: z.object({ amount: z.number(), currency: z.string() }), payload: z.string(),
})
const checkout = z.object({ transactionId: z.uuid(), redirect: z.url({ protocol: /^https$/ }) })
export const callback = z.object({
  id: z.uuid(), status: z.string(), amount: z.number(), currency: z.string(), payload: z.string().max(200),
})

export const billingAmount = () => positiveInt(process.env.SUBSCRIPTION_PRICE_RUB, 0)
export const billingPeriodDays = () => positiveInt(process.env.SUBSCRIPTION_PERIOD_DAYS, 30)
export const billingPlanIds = ['fortnight','standard'] as const
export type BillingPlanId = typeof billingPlanIds[number]

export function billingPlans() {
  const standard = {id:'standard' as const,days:billingPeriodDays(),amount:billingAmount()}
  if (standard.days === 14) return [standard]
  return [{id:'fortnight' as const,days:14,amount:positiveInt(process.env.SUBSCRIPTION_PRICE_14_DAYS_RUB,0)},standard]
}

export function billingEnabled() {
  return billingPlans().some(plan => plan.amount > 0) && Boolean(process.env.PLATEGA_MERCHANT_ID && process.env.PLATEGA_SECRET)
}

export function validCallback(request: Request) {
  const { PLATEGA_MERCHANT_ID, PLATEGA_SECRET } = process.env
  return Boolean(PLATEGA_MERCHANT_ID && PLATEGA_SECRET &&
    equal(request.headers.get('x-merchantid') ?? '', PLATEGA_MERCHANT_ID) &&
    equal(request.headers.get('x-secret') ?? '', PLATEGA_SECRET))
}

class PlategaProvider implements PaymentProvider {
  async call(path: string, input?: unknown) {
    const { PLATEGA_MERCHANT_ID, PLATEGA_SECRET } = process.env
    if (!PLATEGA_MERCHANT_ID || !PLATEGA_SECRET) throw new AppError('unavailable', 503)
    const result = await fetch('https://api.payplatform.cc' + path, {
      method: input ? 'POST' : 'GET', body: input ? JSON.stringify(input) : undefined,
      signal: AbortSignal.timeout(6000), redirect: 'error',
      headers: { 'X-MerchantId': PLATEGA_MERCHANT_ID, 'X-Secret': PLATEGA_SECRET, 'Content-Type': 'application/json' },
    })
    if (!result.ok) throw new AppError('unavailable', 502)
    return result.json() as Promise<unknown>
  }

  async create({ id, businessId, amount, method }: Parameters<PaymentProvider['create']>[0]) {
    const billing = '/owner?tab=billing&payment='
    return checkout.parse(await this.call('/transaction/process', {
      paymentMethod: method === 'sbp' ? 2 : 11,
      paymentDetails: { amount, currency: 'RUB' },
      description: 'Подписка на онлайн-запись',
      return: new URL(billing + 'return', appOrigin()).href, failedUrl: new URL(billing + 'failed', appOrigin()).href, payload: id,
      metadata: { userId: businessId, user_email: businessId + '@mail.ru' },
    }))
  }
  async status(id: string) {
    return transaction.parse(await this.call('/transaction/' + encodeURIComponent(id)))
  }
}

export async function beginPayment(businessId: string, method: Method, provider: PaymentProvider = new PlategaProvider(), planId: BillingPlanId = 'standard') {
  const plan = billingPlans().find(item => item.id === planId)
  if (!billingEnabled() || !plan?.amount) throw new AppError('unavailable', 503)
  const amountRub = plan.amount
  const payment = await db.payment.create({ data: {
    businessId, amountRub, method, periodDays: plan.days,
  } })
  const checkout = await provider.create({ id: payment.id, businessId, amount: amountRub, method })
  const saved = await db.payment.update({ where: { id: payment.id }, data: { providerId: checkout.transactionId } })
  if (saved.providerId !== checkout.transactionId) throw new AppError('unavailable', 502)
  return checkout.redirect
}

export async function applyCallback(event: z.infer<typeof callback>, provider: PaymentProvider = new PlategaProvider()) {
  if (event.status !== 'CONFIRMED' && event.status !== 'CANCELED') return
  const localId = z.uuid().safeParse(event.payload)
  const payment = await db.payment.findUnique({ where: { providerId: event.id } }) ??
    (localId.success ? await db.payment.findUnique({ where: { id: localId.data } }) : null)
  if (!payment) {
    console.info(JSON.stringify({ event: 'payment_callback_unknown' }))
    return
  }
  if (payment.status !== 'PENDING') return
  if (event.payload !== payment.id || event.currency !== 'RUB' || event.amount !== payment.amountRub ||
      (payment.providerId && payment.providerId !== event.id)) throw new AppError('invalid')
  const actual = await provider.status(event.id)
  if (actual.id !== event.id || actual.payload !== payment.id || actual.paymentDetails.currency !== 'RUB' ||
    actual.paymentDetails.amount !== payment.amountRub) throw new AppError('invalid')
  if (actual.status !== event.status) throw new AppError('unavailable', 503)
  await db.$transaction(async (tx) => {
    await lockBusiness(tx, payment.businessId)
    const now = new Date()
    const paid = event.status === 'CONFIRMED'
    const changed = await tx.payment.updateMany({
      where: { id: payment.id, status: 'PENDING', OR: [{ providerId: null }, { providerId: event.id }] },
      data: { providerId: event.id, status: paid ? 'PAID' : 'CANCELLED', paidAt: paid ? now : null },
    })
    if (!changed.count || !paid) return
    const before = await tx.subscription.findUnique({ where: { businessId: payment.businessId } })
    const currentPeriodEnd = extendPeriod(before?.currentPeriodEnd, now, payment.periodDays)
    await tx.subscription.upsert({
      where: { businessId: payment.businessId }, update: { currentPeriodEnd },
      create: { businessId: payment.businessId, currentPeriodEnd },
    })
    await tx.audit.create({ data: { businessId: payment.businessId, action: 'billing.confirmed', objectId: payment.id } })
  })
}
