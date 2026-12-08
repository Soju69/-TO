import { Prisma, type Business } from '@prisma/client'
import { DateTime } from 'luxon'
import type { z } from 'zod'
import { db } from './db'
import { AppError } from './http'
import { hash, token } from './security'
import { subscriptionState } from './subscription'
import { availableBox, calculateSlots, dailyCapacity } from './schedule'
import classes from '../../content/class-options.json'
import type { bookingInput } from './validation'

const blocking = ['HELD', 'PENDING', 'CONFIRMED', 'DONE'] as const
type BusinessSchedule = Pick<Business, 'id' | 'timezone' | 'boxCount'>
type Tx = Prisma.TransactionClient

export async function lockBusiness(tx: Tx, businessId: string) {
  await tx.$queryRaw`SELECT 1 FROM "Business" WHERE "id" = ${businessId}::uuid FOR UPDATE`
}

export async function publicBusiness(slug: string, tx: Tx = db) {
  const business = await tx.business.findUnique({ where: { slug }, include: { subscription: true } })
  if (!business) throw new AppError('notFound', 404)
  if (!business.demo && subscriptionState(business.subscription?.currentPeriodEnd) === 'expired') {
    throw new AppError('unavailable', 403)
  }
  return business
}

export async function freeSlots(business: BusinessSchedule, serviceId: string, date: string, tx: Tx = db, hold?: string, includeUnavailable = false) {
  const now = new Date()
  const localDay = DateTime.fromISO(date, { zone: business.timezone })
  const today = DateTime.fromJSDate(now, { zone: business.timezone }).startOf('day')
  if (!localDay.isValid || localDay < today || localDay > today.plus({ days: 30 })) return []
  const service = await tx.service.findFirst({ where: { id: serviceId, active: true, businessId: business.id } })
  if (!service) return []
  const hours = await tx.workingHour.findUnique({
    where: { businessId_weekday: { businessId: business.id, weekday: localDay.weekday } },
  })
  if (!hours) return []
  const exception = await tx.scheduleException.findUnique({ where: { businessId_date: { businessId: business.id, date } } })
  if (exception) return []
  const busy = await occupiedBookings(tx, business.id, localDay, now, hold ? {accessHash: {not:hash(hold)}} : {})
  return calculateSlots({date,timezone:business.timezone,...hours,duration:service.durationMin,busy,now,boxCount:business.boxCount,
    fullDay:service.fullDay,includeUnavailable,limitReached:!withinLimit(service,business,localDay,busy)})
}

function occupiedBookings(tx: Tx, businessId: string, day: DateTime, now: Date, exclude: Prisma.BookingWhereInput = {}) {
  const nextDay = day.plus({days:1}).toJSDate()
  return tx.booking.findMany({
    where:{
      ...exclude, businessId, status:{in:[...blocking]}, endsAt:{gt:day.toJSDate()},
      AND:[
        {OR:[{startsAt:{lt:nextDay}},{boxStartsAt:{lt:nextDay}}]},
        {OR:[{status:{not:'HELD'}},{holdExpiresAt:{gt:now}}]},
      ],
    },
    select:{startsAt:true,boxStartsAt:true,endsAt:true,boxNumber:true,serviceId:true},
  })
}

function withinLimit(service: {id:string; dailyLimit:number | null}, business: BusinessSchedule, day: DateTime, busy: {serviceId:string;startsAt:Date}[]) {
  return busy.filter(item => item.serviceId === service.id && item.startsAt >= day.toJSDate()).length < dailyCapacity(service.dailyLimit,business.boxCount)
}

export async function boxForBooking(tx: Tx, business: BusinessSchedule, service: {id:string; dailyLimit:number | null},
  startsAt: Date, endsAt: Date, exclude: Prisma.BookingWhereInput = {}) {
  const day = DateTime.fromJSDate(startsAt,{zone:business.timezone}).startOf('day')
  const busy = await occupiedBookings(tx,business.id,day,new Date(),exclude)
  const box = withinLimit(service,business,day,busy) && availableBox(startsAt,endsAt,busy,business.boxCount)
  if (!box) throw new AppError('slotTaken',409)
  return box
}

type Reservation = { serviceId: string; startsAt: string }
type Customer = z.infer<typeof bookingInput>

export async function reserve(slug: string, input: Reservation, customer?: Customer) {
  const access = customer?.hold ?? token()
  const accessHash = hash(access)
  try {
    const booking = await db.$transaction(async (tx) => {
      const identified = await publicBusiness(slug, tx)
      await lockBusiness(tx, identified.id)
      const business = await publicBusiness(slug, tx)
      const now = new Date()
      await tx.booking.deleteMany({ where: { businessId: business.id, status: 'HELD', holdExpiresAt: { lte: now } } })
      const startsAt = new Date(input.startsAt)
      const date = DateTime.fromJSDate(startsAt, { zone: business.timezone }).toISODate()
      const slots = date ? await freeSlots(business, input.serviceId, date, tx, customer?.hold) : []
      const slot = slots.find(item => item.startsAt === startsAt.toISOString())
      if (!slot) throw new AppError('slotTaken', 409)
      const service = await tx.service.findUniqueOrThrow({ where: { id_businessId: { id: input.serviceId, businessId: business.id } } })
      const endsAt = new Date(slot.endsAt)
      const boxStartsAt = slot.boxStartsAt ? new Date(slot.boxStartsAt) : null
      const boxNumber = await boxForBooking(tx,business,service,boxStartsAt ?? startsAt,endsAt,customer?.hold ? {accessHash:{not:accessHash}} : {})
      const car = classes.find(item => item.id === customer?.classId)
      const data = {
        boxNumber,
        boxStartsAt,
        status: customer ? business.demo ? 'CONFIRMED' as const : 'PENDING' as const : 'HELD' as const,
        carClass: car?.name,
        priceRub: customer ? car ? Math.round(service.priceRub * car.factor / 100) * 100 : service.priceRub : undefined,
        clientName: customer?.name,
        clientPhone: customer?.phone,
        consentAt: customer ? now : undefined,
        holdExpiresAt: customer ? null : new Date(now.getTime() + 5 * 60_000),
      }
      if (customer?.hold) {
        const existing = await tx.booking.findUnique({ where: { accessHash } })
        if (!existing || existing.status !== 'HELD' || existing.businessId !== business.id ||
          existing.serviceId !== service.id || existing.startsAt.getTime() !== startsAt.getTime()) {
          throw new AppError('slotTaken', 409)
        }
        return tx.booking.update({ where: { id: existing.id }, data: { ...data, endsAt } })
      }
      return tx.booking.create({ data: { businessId: business.id, serviceId: service.id, startsAt, endsAt, accessHash, ...data } })
    })
    return { access, booking, slug }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2004' || error.code === 'P2034')) throw new AppError('slotTaken', 409)
    throw error
  }
}

export async function bookingByToken(slug: string, access: string, tx: Tx = db) {
  return tx.booking.findFirst({
    where: { accessHash: hash(access), business: { slug }, status: { not: 'HELD' } },
    select: { id: true, businessId:true, status: true, startsAt: true, carClass: true, priceRub: true, service: { select: { name: true } }, business: { select: { timezone: true } } },
  })
}
