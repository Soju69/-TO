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

export function vapid() {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env
  if (subject && publicKey && privateKey) return { subject, publicKey, privateKey }
  return null
}

export async function pushBooking(businessId: string) {
  const vapidDetails = vapid()
  if (!vapidDetails) return
  const devices = await db.pushDestination.findMany({ where: { businessId } })
  await Promise.all(devices.map(async ({ endpoint, p256dh, auth }) => {
    if (!endpointSchema.safeParse(endpoint).success) return
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify({
        title: 'Новая запись', body: 'В студии появилась новая запись.',
      }), { vapidDetails, timeout: 5000, TTL: 60 })
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await db.pushDestination.deleteMany({ where: { businessId, endpoint } })
      else console.warn(JSON.stringify({ event: 'push_booking_delivery_failed', status }))
    }
  }))
}
