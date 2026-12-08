import { DateTime } from 'luxon'
import { after } from 'next/server'
import { z } from 'zod'
import { lockBusiness } from '@/lib/bookings'
import { db } from '@/lib/db'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { changeBookingStatus, ownerBookingStatus } from '@/lib/owner-booking-status'
import { equal, hash, limited } from '@/lib/security'
import { renewalDetails, subscriptionState } from '@/lib/subscription'
import { day, id, phone, slug as studioSlug } from '@/lib/validation'
import { pushBookingConfirmed } from '@/lib/web-push'

type Context = { params: Promise<{slug:string; resource:string[]}> }
const tokenHashes = z.record(studioSlug,z.string().regex(/^[a-f0-9]{64}$/))
const serviceFields = z.strictObject({
  name:z.string().trim().min(2).max(100),
  description:z.string().trim().max(700),
  priceRub:z.number().int().min(0).max(2_000_000),
  durationMin:z.number().int().min(5).max(720),
  dailyLimit:z.number().int().min(1).max(2).nullable(),
  fullDay:z.boolean(),
  active:z.boolean(),
})
const profileChanges = z.strictObject({
  name:z.string().trim().min(2).max(90),
  description:z.string().trim().max(500),
  address:z.string().trim().max(250),
  phone:z.union([z.literal(''),phone]),
}).partial()
const newService = serviceFields.extend({
  description:serviceFields.shape.description.default(''),
  dailyLimit:serviceFields.shape.dailyLimit.default(null),
  fullDay:serviceFields.shape.fullDay.default(false),
  active:serviceFields.shape.active.default(true),
})
const serviceSelect = {
  id:true,name:true,description:true,priceRub:true,durationMin:true,dailyLimit:true,fullDay:true,active:true,
} as const
const pageSize = 50

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw new AppError('invalid')
  return parsed.data
}

function json(data: unknown, status = 200) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
}

function credentials() {
  try {
    return tokenHashes.parse(JSON.parse(process.env.STUDIO_PANEL_TOKEN_HASHES || '{}'))
  } catch {
    throw new AppError('unavailable',503)
  }
}

async function serve(request: Request, {params}: Context) {
  try {
    const {slug,resource} = await params
    validate(studioSlug,slug)
    const authorization = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)
    const expectedHash = credentials()[slug]
    if (!authorization || typeof expectedHash !== 'string' || !equal(hash(authorization[1]),expectedHash)) {
      throw new AppError('unauthorized',401)
    }

    const business = await db.business.findUnique({where:{slug},include:{subscription:true}})
    if (!business) throw new AppError('notFound',404)
    const businessId = business.id
    if (await limited(request,'studio-panel',120,businessId)) throw new AppError('rate',429)
    const [entity,objectId] = resource
    if (resource.length > 2) throw new AppError('notFound',404)
    if (request.method === 'GET') {
      if (objectId) throw new AppError('notFound',404)
      if (entity === 'profile') {
        const {name,description,address,phone,telegramUrl,timezone,boxCount} = business
        const currentPeriodEnd = business.subscription?.currentPeriodEnd ?? null
        return json({slug,name,description,address,phone,telegramUrl,timezone,boxCount,
          subscription:{currentPeriodEnd,...renewalDetails(currentPeriodEnd)}})
      }
      if (entity === 'services') {
        const items = await db.service.findMany({where:{businessId},select:serviceSelect,orderBy:{createdAt:'asc'}})
        return json({items})
      }
      if (entity === 'bookings') {
        const query = new URL(request.url).searchParams
        const date = validate(day,query.get('date'))
        const status = query.has('status') ? validate(ownerBookingStatus,query.get('status')) : undefined
        const page = validate(z.coerce.number().int().min(1).max(1000),query.get('page') ?? '1')
        const start = DateTime.fromISO(date,{zone:business.timezone}).startOf('day')
        if (!start.isValid || start.toISODate() !== date) throw new AppError('invalid')
        const items = await db.booking.findMany({
          where:{businessId,status:status ?? {not:'HELD'},
            startsAt:{gte:start.toJSDate(),lt:start.plus({days:1}).toJSDate()}},
          select:{id:true,startsAt:true,boxStartsAt:true,endsAt:true,status:true,boxNumber:true,priceRub:true,
            clientName:true,clientPhone:true,carClass:true,service:{select:{id:true,name:true}}},
          orderBy:[{startsAt:'asc'},{id:'asc'}],skip:(page - 1) * pageSize,take:pageSize + 1,
        })
        return json({date,timezone:business.timezone,items:items.slice(0,pageSize),nextPage:items.length > pageSize ? page + 1 : null})
      }
      throw new AppError('notFound',404)
    }

    const creatingService = request.method === 'POST' && entity === 'services' && !objectId
    const editingService = request.method === 'PATCH' && entity === 'services' && !!objectId
    const editingBooking = request.method === 'PATCH' && entity === 'bookings' && !!objectId
    const editingProfile = request.method === 'PATCH' && entity === 'profile' && !objectId
    if (!creatingService && !editingService && !editingBooking && !editingProfile) throw new AppError('notFound',404)
    const itemId = objectId ? validate(id,objectId) : undefined
    const body = await readJson(request)
    let pushId: string | undefined
    const result = await db.$transaction(async tx => {
      await lockBusiness(tx,businessId)
      const subscription = await tx.subscription.findUnique({where:{businessId}})
      if (subscriptionState(subscription?.currentPeriodEnd) === 'expired') throw new AppError('unavailable',403)
      if (creatingService) {
        const service = await tx.service.create({
          data:{...validate(newService,body),businessId},select:serviceSelect,
        })
        await tx.audit.create({data:{businessId,action:'service.created',objectId:service.id}})
        return service
      }
      if (editingService && itemId) {
        const changes = validate(serviceFields.partial(),body)
        if (!Object.keys(changes).length) throw new AppError('invalid')
        const where = {id_businessId:{id:itemId,businessId}}
        if (!await tx.service.findUnique({where,select:{id:true}})) throw new AppError('notFound',404)
        const service = await tx.service.update({where,data:changes,select:serviceSelect})
        await tx.audit.create({data:{businessId,action:'service.updated',objectId:service.id}})
        return service
      }
      if (editingBooking && itemId) {
        const {status} = validate(z.strictObject({status:ownerBookingStatus}),body)
        const {newlyConfirmed,...booking} = await changeBookingStatus(tx,businessId,itemId,status)
        if (newlyConfirmed) pushId = itemId
        await tx.audit.create({data:{businessId,action:'booking.status',objectId:itemId}})
        return booking
      }
      const changes = validate(profileChanges,body)
      if (!Object.keys(changes).length) throw new AppError('invalid')
      const profile = await tx.business.update({where:{id:businessId},data:changes,
        select:{slug:true,name:true,description:true,address:true,phone:true}})
      await tx.audit.create({data:{businessId,action:'profile.updated'}})
      return profile
    })
    const confirmation = pushId
    if (confirmation) after(() => pushBookingConfirmed(confirmation))
    return json(result,creatingService ? 201 : 200)
  } catch (error) {
    return errorResponse(error)
  }
}

export const GET = serve
export const POST = serve
export const PATCH = serve
