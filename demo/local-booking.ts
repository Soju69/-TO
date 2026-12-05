import { DateTime } from 'luxon'
import type { StudioRequest } from '@/components/public-interactions'
import { calculateSlots } from '@/lib/schedule'
import { dateLabel, price, ru } from '@/lib/ru'
import { studio } from './studio'
import { theme } from '../theme.config'

export type VisitStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'DONE'
export type Visit = { status?: VisitStatus; access: string; serviceId: string; startsAt: string; endsAt: string; expiresAt?: number }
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

export function setVisitStatus(access: string, status: VisitStatus) {
  localStorage.setItem(key, JSON.stringify(visits().map(visit => visit.access === access ? {...visit,status} : visit)))
}

function timeSlots(serviceId: string, date: string, activeHold?: string) {
  const service = studio.services.find((item) => item.id === serviceId)
  const now = localNow()
  if (!service || date < now.toISODate()! || date > now.plus({ days: 30 }).toISODate()!) return []
  const busy = visits().filter((visit) => visit.access !== activeHold && visit.status !== 'CANCELLED')
    .map((visit) => ({ startsAt: new Date(visit.startsAt), endsAt: new Date(visit.endsAt) }))
  const hours = studio.hours.find(item => item.weekday === DateTime.fromISO(date, {zone:studio.timezone}).weekday)
  if (!hours) return []
  const { opens, closes } = hours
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
    status: 'PENDING', expiresAt: hold ? Date.now() + 5 * 60_000 : undefined }
  localStorage.setItem(key, JSON.stringify([...existing.filter((item) => item.access !== access), visit]))
  return { access, startsAt, status: visit.status }
}

function answer(input: Input) {
  const question = input.question?.toLocaleLowerCase('ru').replace(/ё/g, 'е') ?? ''
  const aliases: Record<string, RegExp> = {
    body: /керамик|покрыти/, ppf: /ppf|пленк|скол(?!ь)/, polish: /полир|царапин/,
    interior: /химчист|салон|сиден/, tint: /тониров|стекл/,
  }
  const matches = studio.services.filter(item => question.includes(item.name.toLocaleLowerCase('ru')) || aliases[item.id]?.test(question))
  const selected = studio.services.find(item => item.id === input.serviceId)
  const service = matches[0] ?? selected
  if (/свобод|окн|ближай|запи[сш]|брон|слот|сегодня|завтра/.test(question)) {
    if (!service) return { text: 'Какую услугу подобрать?', serviceIds: studio.services.map(item => item.id) }
    const from = question.includes('завтра') ? 1 : 0
    const length = from || question.includes('сегодня') ? 1 : 7
    const now = localNow()
    const choices = Array.from({ length }, (_, day) => timeSlots(service.id, now.plus({ days: from + day }).toISODate()!))
      .flat().slice(0, 4).map(({ startsAt }) => ({ serviceId: service.id, startsAt, label: dateLabel(startsAt, studio.timezone) }))
    return { text: choices.length ? 'Свободное время для услуги «' + service.name + '». Выберите удобный слот.' : ru.noNextTimes, choices, serviceId: service.id }
  }
  if (/график|часы работы|открыт|рабоч/.test(question)) return { text: studio.contacts.hours }
  if (/адрес|контакт|позвон|где студия/.test(question)) return { text: [studio.address,studio.contacts.phone].filter(Boolean).join(' · ') }
  if (/перенес|перенос/.test(question)) return { text: theme.content.faq.find(item => /перенести/.test(item.question))?.answer ?? ru.assistantHint }
  if (matches.length || /цен|услуг|стоим|сколько|врем|срок/.test(question)) {
    const catalog = matches.length ? matches : selected ? [selected] : studio.services
    return { text: catalog.map(item => item.name + ' — от ' + price(item.priceRub) + ', ' + item.durationLabel + '. ' + item.description).join('\n\n'),
      serviceId: catalog.length === 1 ? catalog[0].id : undefined }
  }
  return { text: 'Подскажу цены, сроки и свободное время. Напишите название услуги или выберите вопрос ниже.' }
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
        timezone: studio.timezone, status: record.status ?? 'CONFIRMED' }
      break
    }
    default: throw new Error('notFound')
  }
  return response as T
}
