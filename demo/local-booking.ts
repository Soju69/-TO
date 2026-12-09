import { DateTime } from 'luxon'
import type { StudioRequest } from '@/components/public-interactions'
import { availableBox, calculateSlots, dailyCapacity } from '@/lib/schedule'
import { dateLabel, price, ru } from '@/lib/ru'
import { boxCount, previewKey, serviceNamed } from './owner-storage'
import { studio } from './studio'
import { theme } from '../theme.config'

export type VisitStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'DONE'
export type Visit = { status?: VisitStatus; access: string; serviceId: string; startsAt: string; endsAt: string; boxStartsAt?: string | null; boxNumber?: number; carClass?: string; priceRub?: number; expiresAt?: number }
type Input = { serviceId?: string; startsAt?: string; date?: string; hold?: string; access?: string; question?: string; classId?: string }

export const visitsKey = () => previewKey('studio-pages-demo:visits')
export const localNow = () => DateTime.now().setZone(studio.timezone)

function visits(): Visit[] {
  const stored = JSON.parse(localStorage.getItem(visitsKey()) ?? '[]') as Visit[]
  const now = Date.now()
  return stored.filter((visit) => visit.expiresAt === undefined || visit.expiresAt > now)
}

export function records() {
  return visits().filter((visit) => visit.expiresAt === undefined)
}

export function deleteVisit(access: string) {
  localStorage.setItem(visitsKey(), JSON.stringify(visits().filter((visit) => visit.access !== access)))
  const last = 'studio-record:' + studio.slug
  if (localStorage.getItem(last) === access) localStorage.removeItem(last)
}

export function setVisitStatus(access: string, status: VisitStatus) {
  const current = visits()
  const visit = current.find(item => item.access === access)
  if (!visit) return
  const next = {...visit,status}
  if (visit.status === 'CANCELLED' && status !== 'CANCELLED') {
    const day = DateTime.fromISO(visit.startsAt,{zone:studio.timezone}).toISODate()!
    const busy = dayOccupancy(day, access)
    const box = availableBox(new Date(visit.boxStartsAt ?? visit.startsAt),new Date(visit.endsAt),busy,boxCount())
    if (!box || !underLimit(visit.serviceId,busy)) throw new Error('slotTaken')
    next.boxNumber = box
  }
  localStorage.setItem(visitsKey(), JSON.stringify(current.map(item => item.access === access ? next : item)))
}

function dayOccupancy(date: string, except?: string) {
  return visits().filter(visit => visit.access !== except && visit.status !== 'CANCELLED' &&
    DateTime.fromISO(visit.startsAt,{zone:studio.timezone}).toISODate() === date)
    .map(visit => ({...visit,startsAt:new Date(visit.startsAt),
      boxStartsAt:visit.boxStartsAt ? new Date(visit.boxStartsAt) : null,endsAt:new Date(visit.endsAt)}))
}

function underLimit(serviceId: string, busy: {serviceId:string}[]) {
  return busy.filter(visit => visit.serviceId === serviceId).length < dailyCapacity(serviceNamed(serviceId)?.dailyLimit,boxCount())
}

function timeSlots(serviceId: string, date: string, activeHold?: string, includeUnavailable = false) {
  const service = serviceNamed(serviceId)
  const now = localNow()
  if (!service || date < now.toISODate()! || date > now.plus({ days: 30 }).toISODate()!) return []
  const busy = dayOccupancy(date, activeHold)
  const hours = studio.hours.find(item => item.weekday === DateTime.fromISO(date, {zone:studio.timezone}).weekday)
  if (!hours) return []
  const { opens, closes } = hours
  return calculateSlots({ date, timezone: studio.timezone, duration: service.durationMin, busy, boxCount:boxCount(), now:now.toJSDate(),opens,closes,
    fullDay:service.fullDay,includeUnavailable,limitReached:!underLimit(serviceId,busy)})
}

function reserve(input: Input, hold: boolean) {
  const { serviceId, startsAt } = input
  const service = serviceNamed(serviceId ?? '')
  if (!service || !startsAt) throw new Error('invalid')
  const existing = visits()
  const held = input.hold && existing.find((visit) => visit.access === input.hold)
  if (input.hold && (!held || !held.expiresAt || held.serviceId !== service.id || held.startsAt !== startsAt)) {
    throw new Error('slotTaken')
  }
  const time = DateTime.fromISO(startsAt, { zone: studio.timezone })
  const date = time.toISODate()
  const slot = date ? timeSlots(service.id,date,input.hold).find(item => item.startsAt === startsAt) : undefined
  if (!date || !slot) throw new Error('slotTaken')
  const access = (held && held.access) || btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const boxNumber = availableBox(new Date(slot.boxStartsAt ?? startsAt),new Date(slot.endsAt),dayOccupancy(date,input.hold),boxCount())
  if (!boxNumber) throw new Error('slotTaken')
  const car = theme.showCarClass ? theme.content.classes.find(item => item.id === input.classId) : undefined
  const visit: Visit = {access,serviceId:service.id,startsAt,endsAt:slot.endsAt,boxStartsAt:slot.boxStartsAt,boxNumber,
    carClass:car?.name,priceRub:car ? Math.round(service.priceRub * car.factor / 100) * 100 : service.priceRub,
    status:'PENDING',expiresAt:hold ? Date.now() + 5 * 60_000 : undefined}
  localStorage.setItem(visitsKey(), JSON.stringify([...existing.filter((item) => item.access !== access), visit]))
  return { access, startsAt, endsAt:visit.endsAt, status: visit.status, carClass:visit.carClass, priceRub:visit.priceRub, fixedPrice:service.fixedPrice }
}

function catalogAnswer(input: Input, question: string) {
  const tokenize = (text: string) => (text.toLocaleLowerCase('ru').replace(/ё/g,'е').match(/[а-яa-z]{3,}/g) ?? [])
    .map(word => word.slice(0,4))
  const words = new Set(tokenize(question))
  const catalog = studio.services.map(item => serviceNamed(item.id) ?? item)
  const exact = catalog.flatMap(item => [item.name,...item.searchTerms ?? []].map(term => ({
    item,term:term.toLocaleLowerCase('ru').replace(/ё/g,'е'),
  }))).filter(entry => question.includes(entry.term)).sort((a,b) => b.term.length - a.term.length)
  const related = catalog.map(item => ({item,score:tokenize(item.name).filter(word => words.has(word)).length}))
    .sort((a,b) => b.score - a.score)
  const matching = exact[0] ? [exact[0].item]
    : related.filter(entry => entry.score > 0 && entry.score === related[0]?.score).map(entry => entry.item)
  if (/срок|долго|сколько\s+(?:час|времен)|времени займ/.test(question)) {
    return {text:'Продолжительность оклейки зависит от выбранной услуги. Уточнить её можно у мастера: ' + studio.phone + '.'}
  }
  if (/адрес|контакт|позвон|где студи|как добрат|телефон/.test(question)) return {text:[studio.address,studio.phone].join(' · ')}
  if (/часы работы|график|закрыва|открыва/.test(question)) {
    return {text:'Фактические часы работы уточняйте в Яндекс Картах или по телефону ' + studio.phone + '.'}
  }
  const wantsBooking = /запи[сш]|брон|свобод|слот|ближай|окно|сегодня|завтра/.test(question)
  const previous = catalog.find(item => item.id === input.serviceId)
  const service = matching.length === 1 ? matching[0] : !matching.length ? previous : undefined
  if (wantsBooking && service) {
    const from = question.includes('завтра') ? 1 : 0
    const length = from || question.includes('сегодня') ? 1 : 7
    const now = localNow()
    const choices = Array.from({length},(_,index) => timeSlots(service.id,now.plus({days:from + index}).toISODate()!))
      .flat().slice(0,4).map(({startsAt}) => ({serviceId:service.id,startsAt,label:dateLabel(startsAt,studio.timezone)}))
    return {text:choices.length ? 'Выберите время записи на услугу «' + service.name + '».' : ru.noNextTimes,choices,serviceId:service.id}
  }
  const items = matching.length ? matching : previous && /стоим|цен|сколько/.test(question) ? [previous] : []
  if (items.length) {
    return {text:items.map(item => item.name + ' — ' + (item.fixedPrice ? '' : 'от ') + price(item.priceRub)
      + (item.description ? '. ' + item.description : '')).join('\n\n'),
      serviceId:items.length === 1 ? items[0].id : undefined,
      serviceIds:items.length > 1 ? items.map(item => item.id) : undefined}
  }
  return {text:'Могу подсказать цену оклейки и помочь с записью. Напишите название детали или выберите услугу.',
    serviceIds:catalog.slice(0,4).map(item => item.id)}
}

function answer(input: Input) {
  const question = input.question?.toLocaleLowerCase('ru').replace(/ё/g, 'е') ?? ''
  if (!theme.showCarClass) return catalogAnswer(input,question)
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
    case 'slots': {
      const schedule = timeSlots(input.serviceId ?? '',input.date ?? '',input.hold,true)
      response = {slots:schedule.filter(slot => slot.available),unavailableSlots:schedule.filter(slot => !slot.available)}
      break
    }
    case 'booking': response = reserve(input, false); break
    case 'hold': response = reserve(input, true); break
    case 'assistant': response = answer(input); break
    case 'record': {
      const record = records().find((item) => item.access === input.access)
      if (!record) throw new Error('notFound')
      const service = serviceNamed(record.serviceId)
      response = { ...record, fixedPrice:service?.fixedPrice, service: service?.name ?? (record.serviceId === 'wash' ? 'Детейлинг-мойка' : 'Услуга'),
        timezone: studio.timezone, status: record.status ?? 'CONFIRMED' }
      break
    }
    default: throw new Error('notFound')
  }
  return response as T
}
