import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { db } from './db'

const derive = promisify(scrypt)
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export const token = () => randomBytes(32).toString('base64url')
export const appOrigin = () => process.env.APP_ORIGIN || 'http://localhost:3000'
export function equal(a: string, b: string) {
  return timingSafeEqual(Buffer.from(hash(a), 'hex'), Buffer.from(hash(b), 'hex'))
}

export async function passwordHash(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password, salt, 64) as Buffer
  return salt + ':' + key.toString('hex')
}

const sessionKey = 'studio_session'
export async function signIn(ownerId: string) {
  const value = token()
  const expiresAt = new Date(Date.now() + 14 * 86400_000)
  await db.session.create({ data: { tokenHash: hash(value), ownerId, expiresAt } })
  ;(await cookies()).set(sessionKey, value, {
    httpOnly: true, secure: appOrigin().startsWith('https:'), sameSite: 'lax', path: '/', expires: expiresAt,
  })
}

export async function signOut() {
  const jar = await cookies()
  const value = jar.get(sessionKey)?.value
  if (value) await db.session.deleteMany({ where: { tokenHash: hash(value) } })
  jar.delete(sessionKey)
}

export async function currentBusiness() {
  const value = (await cookies()).get(sessionKey)?.value
  if (!value) return null
  const session = await db.session.findUnique({
    where: { tokenHash: hash(value), expiresAt: { gt: new Date() } },
    include: { owner: { include: { business: { include: { subscription: true } } } } },
  })
  return session?.owner.business ?? null
}

export function sameOrigin(request: Request) {
  return request.headers.get('origin') === new URL(appOrigin()).origin
}

export async function limited(request: Request, scope: string, maximum: number, identity = '') {
  // The deployment proxy overwrites this header with the peer IP.
  const ip = request.headers.get('x-real-ip') ?? 'local'
  const minute = Math.floor(Date.now() / 60_000)
  const key = createHmac('sha256', process.env.RATE_SECRET || 'local-development').update(
    JSON.stringify([scope, identity || ip, minute]),
  ).digest('hex')
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${key}, 1, ${new Date((minute + 2) * 60_000)})
    ON CONFLICT ("key") DO UPDATE SET "count" = LEAST("RateLimit"."count" + 1, ${maximum + 1})
    RETURNING "count"
  `
  return rows[0].count > maximum
}
