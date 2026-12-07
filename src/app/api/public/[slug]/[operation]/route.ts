import { z } from 'zod'
import { after } from 'next/server'
import { pushAction, pushBooking, vapid } from '@/lib/web-push'
import { notifyBooking } from '@/lib/telegram'
import { answer } from '@/lib/assistant'
import { bookingByToken, freeSlots, lockBusiness, publicBusiness, reserve } from '@/lib/bookings'
import { db } from '@/lib/db'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { limited, sameOrigin } from '@/lib/security'
import { bookingInput, day, id, secretToken, slug as slugSchema } from '@/lib/validation'

type Context = { params: Promise<{ slug: string; operation: string }> }
const slotInput = z.object({ serviceId: id, date: day, hold: secretToken.optional() })
const holdInput = z.object({ serviceId: id, startsAt: z.iso.datetime() })
const chatInput = z.object({ question: z.string().trim().min(1).max(350), serviceId: id.optional() })
const pushInput = pushAction.and(z.object({access:secretToken}))
const recordInput = z.object({ access: secretToken, deleteData: z.literal(true).optional() })

function validate<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) throw new AppError('invalid')
  return result.data
}

export async function POST(request: Request, { params }: Context) {
  try {
    if (!sameOrigin(request)) throw new AppError('invalid', 403)
    const { slug, operation } = await params
    validate(slugSchema, slug)
    const body = await readJson(request)
    let result: unknown
    switch (operation) {
      case 'slots': {
        const input = validate(slotInput, body)
        if (await limited(request, 'slots', 60)) throw new AppError('rate', 429)
        const schedule = await freeSlots(await publicBusiness(slug), input.serviceId, input.date, db, input.hold, true)
        result = {slots:schedule.filter(slot => slot.available),unavailableSlots:schedule.filter(slot => !slot.available)}
        break
      }
      case 'booking': {
        const input = validate(bookingInput, body)
        if (await limited(request, 'booking', 8) || await limited(request, 'booking-phone', 3, input.phone)) throw new AppError('rate', 429)
        const { access, booking } = await reserve(slug, input, input)
        after(async () => {
          await Promise.all([notifyBooking(booking.businessId), pushBooking(booking.businessId,booking.id)])
        })
        result = { access, startsAt: booking.startsAt, endsAt: booking.endsAt, status: booking.status, carClass:booking.carClass, priceRub:booking.priceRub }
        break
      }
      case 'hold': {
        const input = validate(holdInput, body)
        if (await limited(request, 'hold', 1)) throw new AppError('rate', 429)
        const { access } = await reserve(slug, input)
        result = { access }
        break
      }
      case 'assistant': {
        const input = validate(chatInput, body)
        if (await limited(request, 'assistant', 12)) throw new AppError('rate', 429)
        result = await answer(await publicBusiness(slug), input.question, input.serviceId)
        break
      }
      case 'push': {
        const input = validate(pushInput,body)
        if (await limited(request,'booking-push',15)) throw new AppError('rate',429)
        const business = await db.business.findUnique({where:{slug},select:{id:true}})
        if (!business) throw new AppError('notFound',404)
        result = await db.$transaction(async tx => {
          await lockBusiness(tx,business.id)
          const booking = await bookingByToken(slug,input.access,tx)
          if (!booking) throw new AppError('notFound',404)
          const {endpoint} = input
          if (input.action === 'unsubscribe') {
            await tx.bookingPushDestination.deleteMany({where:{bookingId:booking.id,endpoint}})
            return {enabled:false}
          }
          if (!vapid()) throw new AppError('unavailable',503)
          if (booking.status !== 'PENDING') return {enabled:false,status:booking.status}
          const bookingId = booking.id
          const others = await tx.bookingPushDestination.count({where:{bookingId,endpoint:{not:endpoint}}})
          if (others >= 5) throw new AppError('unavailable')
          await tx.bookingPushDestination.upsert({where:{bookingId_endpoint:{bookingId,endpoint}},
            create:{bookingId,endpoint,...input.keys},update:input.keys})
          return {enabled:true}
        })
        break
      }
      case 'record': {
        const input = validate(recordInput, body)
        if (await limited(request, 'record', 30)) throw new AppError('rate', 429)
        const booking = await bookingByToken(slug, input.access)
        if (!booking) throw new AppError('notFound', 404)
        if (input.deleteData) {
          await db.$transaction(async tx => {
            await lockBusiness(tx,booking.businessId)
            await tx.booking.update({where:{id:booking.id},data:{clientName:null,clientPhone:null,consentAt:null}})
            await tx.bookingPushDestination.deleteMany({where:{bookingId:booking.id}})
          })
        }
        result = { status: booking.status, startsAt: booking.startsAt, service: booking.service.name, timezone: booking.business.timezone, carClass:booking.carClass, priceRub:booking.priceRub }
        break
      }
      default: throw new AppError('notFound', 404)
    }
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return errorResponse(error)
  }
}
