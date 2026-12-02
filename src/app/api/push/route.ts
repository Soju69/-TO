import { z } from 'zod'
import { db } from '@/lib/db'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { currentBusiness, limited, sameOrigin } from '@/lib/security'
import { endpointSchema, vapid } from '@/lib/web-push'
import { subscriptionState } from '@/lib/subscription'
import { lockBusiness } from '@/lib/bookings'

const subscription = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,90}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{20,24}$/) }),
})
const schema = z.discriminatedUnion('action', [
  subscription.extend({ action: z.literal('subscribe') }),
  z.object({ action: z.literal('unsubscribe'), endpoint: endpointSchema }),
])

export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) throw new AppError('invalid', 403)
    const studio = await currentBusiness()
    if (!studio) throw new AppError('invalid', 401)
    const input = schema.safeParse(await readJson(request))
    if (!input.success) throw new AppError('invalid')
    if (await limited(request, 'push', 15, studio.id)) throw new AppError('rate', 429)
    const { endpoint } = input.data
    if (input.data.action === 'unsubscribe') {
      await db.pushDestination.deleteMany({ where: { endpoint, businessId: studio.id } })
    } else {
      if (!vapid() || subscriptionState(studio.subscription?.currentPeriodEnd) === 'expired') throw new AppError('unavailable')
      const data = { ...input.data.keys, businessId: studio.id }
      await db.$transaction(async (tx) => {
        await lockBusiness(tx, studio.id)
        const others = await tx.pushDestination.count({ where: { businessId: studio.id, endpoint: { not: endpoint } } })
        if (others >= 12) throw new AppError('unavailable')
        await tx.pushDestination.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data })
      })
    }
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) { return errorResponse(error) }
}
