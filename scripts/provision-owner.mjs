import { randomBytes, scrypt } from 'node:crypto'
import { parseArgs, promisify } from 'node:util'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { z } from 'zod'

const {values} = parseArgs({options:{email:{type:'string'},slug:{type:'string'},name:{type:'string'}}})
// Read the initial password from stdin, keeping it outside command-line arguments and output.
let entered = ''
for await (const chunk of process.stdin) entered += chunk
const input = z.object({
  email:z.email().max(254).toLowerCase(),
  slug:z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  name:z.string().trim().min(2).max(90).optional(),
  password:z.string().min(10).max(128),
}).safeParse({...values,password:entered.replace(/\r?\n$/,'')})
if (!input.success || !process.env.DATABASE_URL) {
  console.error('Укажите DATABASE_URL, --email, --slug, имя новой студии в --name и пароль от 10 символов через stdin.')
  process.exitCode = 1
} else {
  const {email,slug,name,password} = input.data
  const db = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})})
  try {
    const salt = randomBytes(16).toString('hex')
    const key = await promisify(scrypt)(password,salt,64)
    await db.$transaction(async tx => {
      const studio = await tx.business.findUnique({where:{slug}})
      if (studio?.ownerId) throw new Error('Владелец уже назначен.')
      if (!studio && !name) throw new Error('Для новой студии требуется --name.')
      const owner = await tx.owner.create({data:{email,passwordHash:salt + ':' + key.toString('hex'),consentAt:new Date()}})
      if (studio) {
        const changed = await tx.business.updateMany({where:{id:studio.id,ownerId:null},data:{ownerId:owner.id}})
        if (!changed.count) throw new Error('Владелец уже назначен.')
      } else {
        const trial = Number(process.env.TRIAL_DAYS)
        const days = Number.isSafeInteger(trial) && trial > 0 ? trial : 14
        await tx.business.create({data:{ownerId:owner.id,slug,name,
          subscription:{create:{currentPeriodEnd:new Date(Date.now() + days * 86400_000)}},
          hours:{create:Array.from({length:7},(_,i) => ({weekday:i + 1,opens:i < 5 ? '10:00' : '11:00',closes:i < 5 ? '19:00' : '18:00'}))},
        }})
      }
    })
    console.log('Кабинет создан для студии ' + slug)
  } catch (error) {
    console.error(error?.code === 'P2002' ? 'Email или адрес студии уже используется.'
      : error?.constructor === Error ? error.message : 'Не удалось создать владельца.')
    process.exitCode = 1
  } finally {await db.$disconnect()}
}
