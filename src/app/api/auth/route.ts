import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { db } from '@/lib/db'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { appOrigin, equal, limited, passwordHash, sameOrigin, signIn, signOut } from '@/lib/security'
import { extendPeriod, positiveInt } from '@/lib/subscription'
import { slug } from '@/lib/validation'

const credentials = z.object({ email: z.email().max(254).transform((v) => v.toLowerCase()), password: z.string().min(10).max(128) })
const schema = z.discriminatedUnion('action', [
  credentials.extend({ action: z.literal('login') }),
  credentials.extend({ action: z.literal('register'), name: z.string().trim().min(2).max(90), slug, consent: z.literal(true) }),
])

export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) throw new AppError('invalid', 403)
    const input = schema.safeParse(await readJson(request))
    if (!input.success) throw new AppError('invalid')
    const data = input.data
    if (await limited(request, 'auth-ip', 12) || await limited(request, 'auth-email', 6, data.email)) throw new AppError('rate', 429)
    if (data.action === 'login') {
      const owner = await db.owner.findUnique({ where: { email: data.email } })
      const expected = owner?.passwordHash ?? '00000000000000000000000000000000:invalid'
      const actual = await passwordHash(data.password, expected.split(':')[0])
      if (!equal(actual, expected) || !owner) throw new AppError('credentials', 401)
      await signIn(owner.id)
    } else {
      const now = new Date()
      const owner = await db.owner.create({ data: {
        email: data.email, passwordHash: await passwordHash(data.password), consentAt: now,
        business: { create: {
          name: data.name, slug: data.slug,
          subscription: { create: { currentPeriodEnd: extendPeriod(undefined, now, positiveInt(process.env.TRIAL_DAYS, 14)) } },
          hours: { create: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, opens: '09:00', closes: '18:00' })) },
        } },
      } })
      await signIn(owner.id)
    }
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return errorResponse(new AppError('duplicate', 409))
    }
    return errorResponse(error)
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return errorResponse(new AppError('invalid', 403))
  await signOut()
  return Response.redirect(new URL('/login', appOrigin()), 303)
}
