import { after } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { appOrigin, equal, hash, limited, passwordHash, sameOrigin, signIn, signOut, token } from '@/lib/security'
import { emailTransport } from '@/lib/telegram'
import { testLoginEnabled, testOwnerEmail } from '@/lib/test-login'
import { secretToken } from '@/lib/validation'

const email = z.email().max(254).transform(value => value.toLowerCase())
const password = z.string().min(10).max(128)
const schema = z.discriminatedUnion('action', [
  z.object({action:z.literal('login'),email:z.string().trim().max(254).toLowerCase(),password:z.string().min(1).max(128)}),
  z.object({action:z.literal('forgot'),email}),
  z.object({action:z.literal('reset'),token:secretToken,password}),
])

async function sendPasswordReset(address: string) {
  try {
    const transport = emailTransport()
    if (!transport) return
    const owner = await db.owner.findUnique({where:{email:address},select:{id:true}})
    if (!owner) return
    const value = token()
    const tokenHash = hash(value)
    const expiresAt = new Date(Date.now() + 30 * 60_000)
    await db.passwordReset.upsert({
      where:{ownerId:owner.id},create:{ownerId:owner.id,tokenHash,expiresAt},update:{tokenHash,expiresAt},
    })
    const link = new URL('/login/reset',appOrigin())
    link.hash = value
    await transport.sendMail({from:process.env.SMTP_FROM,to:address,subject:'Восстановление пароля студии',
      text:'Установите новый пароль по ссылке. Она действует 30 минут.\n\n' + link.href})
  } catch {
    console.warn('studio_password_reset_delivery_failed')
  }
}

export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) throw new AppError('invalid', 403)
    const input = schema.safeParse(await readJson(request))
    if (!input.success) throw new AppError('invalid')
    const data = input.data
    if (await limited(request,'auth-' + data.action,12)) throw new AppError('rate',429)
    if (data.action === 'forgot') {
      if (!await limited(request,'auth-forgot-email',2,data.email)) after(() => sendPasswordReset(data.email))
    } else if (data.action === 'reset') {
      const tokenHash = hash(data.token)
      const now = new Date()
      const reset = await db.passwordReset.findUnique({where:{tokenHash,expiresAt:{gt:now}}})
      if (!reset) throw new AppError('resetExpired',400)
      const replacement = await passwordHash(data.password)
      await db.$transaction(async tx => {
        const used = await tx.passwordReset.deleteMany({where:{tokenHash,expiresAt:{gt:new Date()}}})
        if (!used.count) throw new AppError('resetExpired',400)
        await tx.owner.update({where:{id:reset.ownerId},data:{passwordHash:replacement}})
        await tx.session.deleteMany({where:{ownerId:reset.ownerId}})
      })
    } else {
      const testOwner = data.email === 'admin' && testLoginEnabled()
      const address = testOwner ? testOwnerEmail : email.safeParse(data.email).data
      if (!address || !testOwner && (address === testOwnerEmail || !password.safeParse(data.password).success)) throw new AppError('credentials',401)
      if (await limited(request,'auth-email',6,address)) throw new AppError('rate',429)
      const owner = await db.owner.findUnique({where:{email:address}})
      const expected = owner?.passwordHash ?? '00000000000000000000000000000000:invalid'
      const actual = await passwordHash(data.password,expected.split(':')[0])
      if (!equal(actual,expected) || !owner) throw new AppError('credentials',401)
      await signIn(owner.id)
    }
    return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}})
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return errorResponse(new AppError('invalid',403))
  await signOut()
  return Response.redirect(new URL('/login',appOrigin()),303)
}
