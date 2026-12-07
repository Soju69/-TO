import { z } from 'zod'
import { IANAZone } from 'luxon'
import classes from '../../content/class-options.json'

export const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
export const day = z.iso.date()
export const id = z.uuid()
export const secretToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
export const phone = z.string().trim().max(30).transform((value) => {
  const digits = value.replace(/[\s()+-]/g, '')
  return digits.startsWith('8') ? '+7' + digits.slice(1) : '+' + digits
}).pipe(z.string().regex(/^\+7[3489]\d{9}$/))
export const zone = z.string().max(60).refine((value) => IANAZone.isValidZone(value))
export const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const bookingInput = z.object({
  serviceId: id,
  startsAt: z.iso.datetime(),
  name: z.string().trim().min(2).max(100),
  phone,
  consent: z.literal(true),
  hold: secretToken.optional(),
  classId: z.string().refine(value => classes.some(item => item.id === value)).optional(),
})
