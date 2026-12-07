import { sendNotification } from 'web-push'
import { z } from 'zod'
import { db } from './db'

const hosts = new Set([
  'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com', 'web.push.apple.com',
])
export const endpointSchema = z.url().max(2048).refine((value) => {
  const url = new URL(value)
  return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash &&
    (hosts.has(url.hostname) || url.hostname.endsWith('.push.apple.com'))
})

export const pushAction = z.discriminatedUnion('action', [
  z.object({action:z.literal('subscribe'),endpoint:endpointSchema,
    keys:z.object({p256dh:z.string().regex(/^[A-Za-z0-9_-]{80,90}$/),auth:z.string().regex(/^[A-Za-z0-9_-]{20,24}$/)})}),
  z.object({action:z.literal('unsubscribe'),endpoint:endpointSchema}),
])

export function vapid() {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env
  if (subject && publicKey && privateKey) return { subject, publicKey, privateKey }
  return null
}

type Destination = {endpoint:string;p256dh:string;auth:string}
type Notice = {title:string;body:string;url:string;tag:string}

async function deliver(devices: Destination[], payload: Notice, vapidDetails: NonNullable<ReturnType<typeof vapid>>,
  onGone: (device: Destination) => Promise<unknown>) {
  await Promise.all(devices.map(async device => {
    const {endpoint,p256dh,auth} = device
    if (!endpointSchema.safeParse(endpoint).success) return
    try {
      await sendNotification({endpoint,keys:{p256dh,auth}},JSON.stringify(payload),{vapidDetails,timeout:5000,TTL:86400})
    } catch (error) {
      const status = (error as {statusCode?:number}).statusCode
      if (status === 404 || status === 410) await onGone(device)
      else console.warn(JSON.stringify({event:'push_delivery_failed',status}))
    }
  }))
}

export async function pushBooking(businessId: string, bookingId: string) {
  const config = vapid()
  if (!config) return
  const devices = await db.pushDestination.findMany({where:{businessId}})
  await deliver(devices,{title:'Новая запись',body:'В студии появилась новая запись.',
    url:'/owner?tab=pending',tag:'new-' + bookingId},config,device =>
    db.pushDestination.deleteMany({where:{businessId,...device}}))
}

export async function pushBookingConfirmed(bookingId: string) {
  const config = vapid()
  if (!config) return
  const booking = await db.booking.findUnique({where:{id:bookingId},
    select:{status:true,business:{select:{slug:true}},push:true}})
  if (booking?.status !== 'CONFIRMED') return
  await deliver(booking.push,{title:'Запись подтверждена',body:'Студия ждёт вас в выбранное время.',
    url:'/studio/' + booking.business.slug,tag:'confirmed-' + bookingId},config,device =>
    db.bookingPushDestination.deleteMany({where:{bookingId,...device}}))
}
