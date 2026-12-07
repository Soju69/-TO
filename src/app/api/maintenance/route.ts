import { db } from '@/lib/db'
import { remindRenewals } from '@/lib/telegram'
import { equal } from '@/lib/security'
import { positiveInt } from '@/lib/subscription'

export async function POST(request: Request) {
  const secret = process.env.MAINTENANCE_SECRET
  if (!secret || !equal(request.headers.get('authorization') ?? '', 'Bearer ' + secret)) {
    return Response.json({ error: 'invalid' }, { status: 403 })
  }
  const now = new Date()
  const retention = positiveInt(process.env.BOOKING_RETENTION_DAYS, 90)
  const cutoff = new Date(now.getTime() - retention * 86400_000)
  const [bookings] = await db.$transaction([
    db.booking.updateMany({
      where: { endsAt: { lt: cutoff }, OR: [{ clientName: { not: null } }, { clientPhone: { not: null } }] },
      data: { clientName: null, clientPhone: null, consentAt: null },
    }),
    db.bookingPushDestination.deleteMany({where:{booking:{endsAt:{lt:new Date(now.getTime() - 86400_000)}}}}),
    db.booking.deleteMany({ where: { status: 'HELD', holdExpiresAt: { lte: now } } }),
    db.rateLimit.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.passwordReset.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.session.deleteMany({ where: { expiresAt: { lte: now } } }),
  ])
  const reminders = await remindRenewals(now)
  return Response.json({ removed: bookings.count, reminders }, { headers: { 'Cache-Control': 'no-store' } })
}
