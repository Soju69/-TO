import nodemailer from 'nodemailer'
import { db } from './db'
import { appOrigin, hash } from './security'
import { positiveInt } from './subscription'

export function telegramName() {
  const name = process.env.TELEGRAM_BOT_NAME || ''
  return process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET && /^[a-zA-Z0-9_]{5,32}$/.test(name) ? name : ''
}

async function send(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token || !/^\d+:[-A-Za-z0-9_]+$/.test(token)) return false
  try {
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4500),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
    })
    return response.ok
  } catch { return false }
}

export async function connectTelegram(chatId: string, token: string) {
  const result = await db.telegramConnection.updateMany({
    where: { linkHash: hash(token), linkExpires: { gt: new Date() } },
    data: { chatId, linkHash: null, linkExpires: null },
  })
  if (result.count) await send(chatId, 'Уведомления студии подключены.')
}

export async function notifyBooking(businessId: string) {
  if (!telegramName()) return
  const destination = await db.telegramConnection.findUnique({ where: { businessId } })
  if (!destination?.chatId) return
  const link = new URL('/owner?tab=bookings', appOrigin()).href
  if (!await send(destination.chatId, 'В студии появилась новая запись. ' + link)) {
    console.warn(JSON.stringify({ event: 'telegram_booking_delivery_failed' }))
  }
}

export function emailEnabled() {
  return Boolean(process.env.SMTP_URL && process.env.SMTP_FROM)
}

export function emailTransport() {
  const smtp = emailEnabled() ? new URL(process.env.SMTP_URL!) : null
  return smtp && ['smtp:', 'smtps:'].includes(smtp.protocol) ? nodemailer.createTransport({
    host: smtp.hostname, port: smtp.port ? Number(smtp.port) : undefined, secure: smtp.protocol === 'smtps:',
    auth: smtp.username ? { user: decodeURIComponent(smtp.username), pass: decodeURIComponent(smtp.password) } : undefined,
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000, requireTLS: true,
  }) : null
}

export async function remindRenewals(now: Date) {
  const telegram = Boolean(telegramName())
  const email = emailEnabled()
  if (!telegram && !email) return 0
  const transport = emailTransport()
  const until = new Date(now.getTime() + positiveInt(process.env.RENEWAL_NOTICE_DAYS, 3) * 86400_000)
  const pending = await db.subscription.findMany({
    where: { currentPeriodEnd: { gt: now, lte: until }, business: {
      OR: [{ telegram: { chatId: { not: null } } }, { renewalEmail: true }],
    } },
    include: { business: { select: {
      telegram: { select: { chatId: true } }, renewalEmail: true, owner: { select: { email: true } },
    } } },
    orderBy: { currentPeriodEnd: 'asc' },
  })
  const link = new URL('/owner?tab=subscription', appOrigin()).href
  const text = 'Срок подписки студии скоро закончится. Продлить подписку можно в кабинете. ' + link
  let sent = 0
  for (const item of pending) {
    const { businessId, currentPeriodEnd: periodEnd, business } = item
    const deliver = async (channel: string, operation: () => Promise<boolean>) => {
      const key = { businessId, periodEnd, channel }
      const claim = await db.renewalNotice.createMany({ data: key, skipDuplicates: true })
      if (!claim.count) return
      if (await operation().catch(() => false)) sent++
      else await db.renewalNotice.deleteMany({ where: key })
    }
    const chatId = business.telegram?.chatId
    if (telegram && chatId) await deliver('telegram', () => send(chatId, text))
    const recipient = business.owner?.email
    if (transport && business.renewalEmail && recipient) await deliver('email', async () => {
      await transport.sendMail({ from: process.env.SMTP_FROM, to: recipient, subject: 'Продление подписки студии', text })
      return true
    })
  }
  return sent
}
