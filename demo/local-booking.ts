import { DateTime } from 'luxon'
import type { StudioRequest } from '@/components/public-interactions'
import { calculateSlots } from '@/lib/schedule'
import { dateLabel, price, ru } from '@/lib/ru'
import { studio } from './studio'

type Visit = { access: string; serviceId: string; startsAt: string; endsAt: string; expiresAt?: number }
type Input = { serviceId?: string; startsAt?: string; date?: string; hold?: string; access?: string; question?: string }

const key = 'studio-pages-demo:visits'
export const localNow = () => DateTime.now().setZone(studio.timezone)

function visits(): Visit[] {
  const stored = JSON.parse(localStorage.getItem(key) ?? '[]') as Visit[]
  const now = Date.now()
  return stored.filter((visit) => visit.expiresAt === undefined || visit.expiresAt > now)
}

export function records() {
  return visits().filter((visit) => visit.expiresAt === undefined)
}

export function deleteVisit(access: string) {
  localStorage.setItem(key, JSON.stringify(visits().filter((visit) => visit.access !== access)))
  const last = 'studio-record:' + studio.slug
  if (localStorage.getItem(last) === access) localStorage.removeItem(last)
}

function timeSlots(serviceId: string, date: string, activeHold?: string) {
  const service = studio.services.find((item) => item.id === serviceId)
  const now = localNow()
  if (!service || date < now.toISODate()! || date > now.plus({ days: 30 }).toISODate()!) return []
  const busy = visits().filter((visit) => visit.access !== activeHold)
    .map((visit) => ({ startsAt: new Date(visit.startsAt), endsAt: new Date(visit.endsAt) }))
  const { opens, closes } = studio.hours[0]
  return calculateSlots({ date, timezone: studio.timezone, duration: service.durationMin, busy, now: now.toJSDate(), opens, closes })
}

function reserve(input: Input, hold: boolean) {
  const { serviceId, startsAt } = input
  const service = studio.services.find((item) => item.id === serviceId)
  if (!service || !startsAt) throw new Error('invalid')
  const existing = visits()
  const held = input.hold && existing.find((visit) => visit.access === input.hold)
  if (input.hold && (!held || !held.expiresAt || held.serviceId !== service.id || held.startsAt !== startsAt)) {
    throw new Error('slotTaken')
  }
  const time = DateTime.fromISO(startsAt, { zone: studio.timezone })
  const date = time.toISODate()
  if (!date || !timeSlots(service.id, date, input.hold).some((item) => item.startsAt === startsAt)) throw new Error('slotTaken')
  const access = (held && held.access) || btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const visit = { access, serviceId: service.id, startsAt, endsAt: time.plus({ minutes: service.durationMin }).toUTC().toISO()!,
    expiresAt: hold ? Date.now() + 5 * 60_000 : undefined }
  localStorage.setItem(key, JSON.stringify([...existing.filter((item) => item.access !== access), visit]))
  return { access, startsAt, status: 'CONFIRMED' }
}

function answer(input: Input) {
  const question = input.question?.toLocaleLowerCase('ru') ?? ''
  const named = studio.services.find((item) => question.includes(item.name.toLocaleLowerCase('ru')))
  if (/врем|окн|ближай|запис|слот|сегодня|завтра/.test(question)) {
    const service = named ?? studio.services.find((item) => item.id === input.serviceId) ?? studio.services[0]
    const from = question.includes('завтра') ? 1 : 0
    const length = from || question.includes('сегодня') ? 1 : 7
    const now = localNow()
    const choices = Array.from({ length }, (_, day) => timeSlots(service.id, now.plus({ days: from + day }).toISODate()!))
      .flat().slice(0, 4).map(({ startsAt }) => ({ serviceId: service.id, startsAt, label: dateLabel(startsAt, studio.timezone) }))
    return { text: choices.length ? service.name + ' · ' + ru.chooseTime : ru.noNextTimes, choices }
  }
  if (/график|часы|открыт|рабоч/.test(question)) return { text: studio.contacts.hours }
  if (/адрес|где|контакт/.test(question)) return { text: studio.address }
  if (named || /цен|услуг|стоим|сколько/.test(question)) {
    return { text: (named ? [named] : studio.services).map((service) => service.name + ' · ' + price(service.priceRub) + '\n' + service.description).join('\n\n') }
  }
  return { text: ru.assistantHint }
}

export const localRequest: StudioRequest = async <T>(_slug: string, operation: string, body: unknown, signal?: AbortSignal) => {
  signal?.throwIfAborted()
  const input = body as Input
  let response: unknown
  switch (operation) {
    case 'slots': response = { slots: timeSlots(input.serviceId ?? '', input.date ?? '', input.hold) }; break
    case 'booking': response = reserve(input, false); break
    case 'hold': response = reserve(input, true); break
    case 'assistant': response = answer(input); break
    case 'record': {
      const record = records().find((item) => item.access === input.access)
      if (!record) throw new Error('notFound')
      response = { ...record, service: studio.services.find((item) => item.id === record.serviceId)?.name ?? (record.serviceId === 'wash' ? 'Детейлинг-мойка' : 'Услуга'),
        timezone: studio.timezone, status: 'CONFIRMED' }
      break
    }
    default: throw new Error('notFound')
  }
  return response as T
}
