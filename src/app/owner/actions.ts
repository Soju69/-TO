'use server'

import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { pushBookingConfirmed } from '@/lib/web-push'
import { z } from 'zod'
import sharp from 'sharp'
import { currentBusiness, hash, limited, signOut, token } from '@/lib/security'
import { db } from '@/lib/db'
import { AppError } from '@/lib/http'
import { day, hour, id, phone, zone } from '@/lib/validation'
import { subscriptionState } from '@/lib/subscription'
import { boxForBooking, lockBusiness } from '@/lib/bookings'
import { beginPayment, billingPlanIds } from '@/lib/payments'
import { emailEnabled, telegramName } from '@/lib/telegram'

const text = (form: FormData, key: string) => {
  const value = form.get(key)
  return typeof value === 'string' ? value : ''
}
function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) throw new AppError('invalid')
  return result.data
}

export async function logout() {
  await signOut()
  redirect('/login')
}

export async function save(form: FormData) {
  const studio = await currentBusiness()
  if (!studio) redirect('/login')
  const businessId = studio.id
  const operation = text(form, 'operation')
  const tab = ({ payment: 'billing', service: 'services', archive: 'services', hours: 'schedule',
    exception: 'schedule', removeDay: 'schedule', status: 'bookings', deleteBooking: 'bookings', decision: 'pending', anonymize: 'bookings',
    boxes: 'profile', upload: 'profile', removeMedia: 'profile', profile: 'profile', telegram: 'profile', disconnectTelegram: 'profile', email: 'profile' } as Record<string, string>)[operation] ?? 'overview'
  const date = day.safeParse(text(form,'date'))
  const target = '/owner?tab=' + (operation === 'decision' && text(form,'fromOverview') === '1' ? 'overview' : tab) + (tab === 'bookings' && date.success ? '&date=' + date.data : '')
  let destination = target
  let confirmedBooking: string | undefined
  try {
    if (await limited(new Request('http://localhost', { headers: await headers() }), 'owner-action', 35, businessId)) throw new AppError('rate', 429)
    if (operation === 'payment') {
      const plan = parse(z.enum(billingPlanIds), text(form,'plan') || 'standard')
      destination = await beginPayment(businessId, parse(z.enum(['sbp', 'card']), text(form, 'method')),undefined,plan)
    } else if (operation === 'telegram') {
      const name = telegramName()
      if (!name || subscriptionState(studio.subscription?.currentPeriodEnd) === 'expired') throw new AppError('unavailable')
      const secret = token()
      const data = { linkHash: hash(secret), linkExpires: new Date(Date.now() + 10 * 60_000) }
      await db.telegramConnection.upsert({ where: { businessId }, create: { businessId, ...data }, update: data })
      destination = 'https://t.me/' + name + '?start=' + secret
    } else {
      if (subscriptionState(studio.subscription?.currentPeriodEnd) === 'expired') throw new AppError('unavailable', 403)
      const photo = form.get('file')
      let media: { kind: string; bytes: Buffer } | undefined
      if (operation === 'upload' || operation === 'service' && photo instanceof File && photo.size > 0) {
        const file = photo
        const kind = operation === 'service' ? 'service' : parse(z.enum(['logo', 'hero', 'gallery']), text(form, 'kind'))
        if (!(file instanceof File) || !file.size || file.size > 5_242_880 ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new AppError('invalid')
        try {
          const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 })
          const metadata = await image.metadata()
          if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '')) throw new AppError('invalid')
          const size = kind === 'logo' ? 320 : 1600
          media = { kind, bytes: await image.rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer() }
        } catch { throw new AppError('invalid') }
      }
      await db.$transaction(async (tx) => {
        await lockBusiness(tx, businessId)
        const audit = (action: string, objectId?: string) => tx.audit.create({ data: { businessId, action, objectId } })
        const object = text(form, 'id')
        switch (operation) {
          case 'boxes': {
            const boxCount = Number(parse(z.enum(['2','3']),text(form,'boxCount')))
            if (await tx.booking.count({where:{businessId,boxNumber:{gt:boxCount},endsAt:{gt:new Date()},
              OR:[{status:{in:['PENDING','CONFIRMED','DONE']}},{status:'HELD',holdExpiresAt:{gt:new Date()}}]}})) throw new AppError('unavailable')
            await tx.business.update({where:{id:businessId},data:{boxCount}})
            await audit('boxes.updated')
            break
          }
          case 'profile': {
            const coordinate = (min: number, max: number) => z.string().trim().regex(/^(?:-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|)$/i).transform((value) => value === '' ? null : Number(value))
              .pipe(z.number().min(min).max(max).nullable())
            const socialUrl = (hostname: RegExp) => z.union([z.literal(''),
              z.url({ protocol: /^https$/, hostname }).max(300).refine((value) => {
                const url = new URL(value)
                return !url.username && !url.password && !url.port && url.pathname.length > 1
              }),
            ])
            const profile = z.object({
              name: z.string().trim().min(2).max(90), description: z.string().trim().max(500),
              address: z.string().trim().max(250), phone: z.union([z.literal(''), phone]),
              email: z.union([z.literal(''), z.email().max(254)]), timezone: zone,
              mapLatitude: coordinate(-85, 85), mapLongitude: coordinate(-180, 180),
              telegramUrl: socialUrl(/^t\.me$/), vkUrl: socialUrl(/^(www\.)?vk\.(com|ru)$/),
            }).refine((value) => (value.mapLatitude === null) === (value.mapLongitude === null))
            const fields = ['name', 'description', 'address', 'phone', 'email', 'timezone', 'mapLatitude', 'mapLongitude', 'telegramUrl', 'vkUrl']
            const values = parse(profile, Object.fromEntries(fields.map((key) => [key, text(form, key)])))
            if (values.timezone !== studio.timezone && await tx.booking.count({
              where: { businessId, startsAt: { gt: new Date() }, status: { in: ['HELD', 'PENDING', 'CONFIRMED'] } },
            })) throw new AppError('unavailable')
            await tx.business.update({ where: { id: businessId }, data: values })
            await audit('profile.updated')
            break
          }
          case 'service': {
            const data = parse(z.object({
              name: z.string().trim().min(2).max(100), description: z.string().trim().max(700),
              priceRub: z.coerce.number().int().min(0).max(2_000_000), durationMin: z.coerce.number().int().min(5).max(720),
              dailyLimit:z.union([z.literal('').transform(() => null),z.coerce.number().int().min(1).max(2)]),
            }), { name: text(form, 'name'), description: text(form, 'description'), priceRub: text(form, 'priceRub'), durationMin: text(form, 'durationMin'), dailyLimit:text(form,'dailyLimit') })
            const fullDay = form.has('fullDay')
            const service = object
              ? await tx.service.update({where:{id_businessId:{id:parse(id,object),businessId}},data:{...data,fullDay,active:form.has('active')}})
              : await tx.service.create({data:{...data,fullDay,businessId}})
            if (media) {
              const kind = 'service:' + service.id
              await tx.media.deleteMany({where:{businessId,kind}})
              await tx.media.create({data:{businessId,kind,bytes:new Uint8Array(media.bytes)}})
            }
            await audit(object ? 'service.updated' : 'service.created', service.id)
            break
          }
          case 'archive': {
            const serviceId = parse(id, object)
            const where = { id: serviceId, businessId }
            if (await tx.booking.count({ where: { serviceId, businessId } })) {
              await tx.service.updateMany({ where, data: { active: false } })
            } else {
              await tx.service.deleteMany({ where })
              await tx.media.deleteMany({where:{businessId,kind:'service:' + serviceId}})
            }
            await audit('service.removed', serviceId)
            break
          }
          case 'hours': {
            const hours = Array.from({ length: 7 }, (_, index) => index + 1).filter((weekday) => form.has('open' + weekday))
              .map((weekday) => ({ weekday, businessId, opens: parse(hour, text(form, 'start' + weekday)), closes: parse(hour, text(form, 'end' + weekday)) }))
            if (hours.some((item) => item.opens >= item.closes)) throw new AppError('invalid')
            await tx.workingHour.deleteMany({ where: { businessId } })
            await tx.workingHour.createMany({ data: hours })
            await audit('hours.updated')
            break
          }
          case 'exception':
          case 'removeDay': {
            const date = parse(day, text(form, 'date'))
            if (operation === 'exception') {
              await tx.scheduleException.upsert({
                where: { businessId_date: { businessId, date } }, create: { businessId, date }, update: {},
              })
            } else await tx.scheduleException.deleteMany({ where: { businessId, date } })
            await audit('hours.exception')
            break
          }
          case 'decision':
          case 'status':
          case 'deleteBooking':
          case 'anonymize': {
            const bookingId = parse(id, object)
            const where = { id: bookingId, businessId, status: { not: 'HELD' as const } }
            if (operation === 'decision') {
              const status = parse(z.enum(['CONFIRMED','CANCELLED']),text(form,'status'))
              const changed = await tx.booking.updateMany({where:{id:bookingId,businessId,status:'PENDING'},data:{status}})
              if (!changed.count) throw new AppError('notFound',404)
              if (status === 'CONFIRMED') confirmedBooking = bookingId
            } else if (operation === 'status') {
              const status = parse(z.enum(['CONFIRMED', 'CANCELLED', 'DONE', 'PENDING']), text(form, 'status'))
              const item = await tx.booking.findFirst({where,include:{service:true}})
              if (!item) throw new AppError('notFound',404)
              let boxNumber = item.boxNumber
              if (item.status === 'CANCELLED' && status !== 'CANCELLED') {
                const current = await tx.business.findUniqueOrThrow({where:{id:businessId}})
                boxNumber = await boxForBooking(tx,current,item.service,item.startsAt,item.endsAt,{id:{not:item.id}})
              }
              await tx.booking.update({where:{id:item.id},data:{status,boxNumber}})
              if (item.status !== 'CONFIRMED' && status === 'CONFIRMED') confirmedBooking = bookingId
            } else if (operation === 'deleteBooking') {
              const deleted = await tx.booking.deleteMany({where})
              if (!deleted.count) throw new AppError('notFound',404)
            } else {
              await tx.booking.updateMany({where,data:{clientName:null,clientPhone:null,consentAt:null}})
              await tx.bookingPushDestination.deleteMany({where:{bookingId,booking:{businessId}}})
            }
            await audit('booking.' + operation, bookingId)
            break
          }
          case 'upload': {
            if (!media) throw new AppError('invalid')
            if (media.kind !== 'gallery') await tx.media.deleteMany({ where: { businessId, kind: media.kind } })
            else if (await tx.media.count({ where: { businessId, kind: 'gallery' } }) >= 12) throw new AppError('unavailable')
            const image = await tx.media.create({ data: { businessId, kind: media.kind, bytes: new Uint8Array(media.bytes) } })
            await audit('media.uploaded', image.id)
            break
          }
          case 'removeMedia': {
            const mediaId = parse(id, object)
            await tx.media.deleteMany({ where: { id: mediaId, businessId } })
            await audit('media.removed', mediaId)
            break
          }
          case 'email':
            if (!emailEnabled()) throw new AppError('unavailable')
            await tx.business.update({ where: { id: businessId }, data: { renewalEmail: form.has('enabled') } })
            await audit('email.updated')
            break
          case 'disconnectTelegram':
            await tx.telegramConnection.deleteMany({ where: { businessId } })
            await audit('telegram.disconnected')
            break
          default: throw new AppError('invalid')
        }
      })
      const confirmation = confirmedBooking
      if (confirmation) after(() => pushBookingConfirmed(confirmation))
      destination += '&saved=1'
    }
  } catch (error) {
    destination = target + '&error=' + (error instanceof AppError ? error.code : 'unavailable')
  }
  redirect(destination)
}
