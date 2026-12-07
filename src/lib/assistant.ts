import { DateTime } from 'luxon'
import { z } from 'zod'
import { db } from './db'
import { freeSlots } from './bookings'
import { dateLabel, price, ru } from './ru'
import { assistantPrompt } from './assistant-prompt'

const toolPlan = z.object({ serviceId: z.uuid(), days: z.number().int().min(1).max(7) })
const providerResponse = z.object({
  choices: z.array(z.object({ message: z.object({ tool_calls: z.array(z.object({
    function: z.object({ name: z.literal('get_free_slots'), arguments: z.string().max(512) }),
  })).optional() }) })),
})

async function planSlots(serviceId: string, days: number, catalog: Parameters<typeof assistantPrompt>[0]) {
  const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env
  if (!LLM_BASE_URL || !LLM_API_KEY || !LLM_MODEL) return { serviceId, days }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await fetch(LLM_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2200),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + LLM_API_KEY },
        body: JSON.stringify({
          model: LLM_MODEL, max_tokens: 150,
          messages: [
            { role: 'system', content: assistantPrompt(catalog) },
            { role: 'user', content: JSON.stringify({ serviceId, days }) },
          ],
          tools: [{ type: 'function', function: {
            name: 'get_free_slots', description: 'Проверить свободные окна.',
            parameters: { type: 'object', properties: { serviceId: { type: 'string' }, days: { type: 'integer' } },
              required: ['serviceId', 'days'], additionalProperties: false },
          } }],
          tool_choice: { type: 'function', function: { name: 'get_free_slots' } },
        }),
      })
      if (!result.ok) continue
      const value = providerResponse.parse(await result.json()).choices[0]?.message.tool_calls?.[0]
      if (!value) continue
      const plan = toolPlan.parse(JSON.parse(value.function.arguments))
      if (plan.serviceId === serviceId && plan.days === days) return plan
    } catch {
      // The local scheduler is authoritative and can answer without the provider.
    }
  }
  return { serviceId, days }
}

type AssistantBusiness = { boxCount: number; id: string; timezone: string; phone: string; address: string; email: string }

export async function answer(business: AssistantBusiness, question: string, selected?: string) {
  const services = await db.service.findMany({
    where: { businessId: business.id, active: true }, orderBy: { createdAt: 'asc' }, take: 30,
    select: { id: true, name: true, description: true, durationMin: true, priceRub: true },
  })
  const lower = question.toLocaleLowerCase('ru')
  const named = services.find((item) => lower.includes(item.name.toLocaleLowerCase('ru')))
  const service = named ?? services.find((item) => item.id === selected) ?? services[0]
  if (/врем|окн|ближай|запис|слот|сегодня|завтра/.test(lower) && service) {
    const start = lower.includes('завтра') ? 1 : 0
    const plan = await planSlots(service.id, lower.includes('сегодня') || start ? 1 : 7,
      services.map(({ id, durationMin, priceRub }) => ({ id, durationMin, priceRub })))
    const today = DateTime.now().setZone(business.timezone)
    const days = await Promise.all(Array.from({ length: plan.days }, (_, i) =>
      freeSlots(business, plan.serviceId, today.plus({ days: start + i }).toISODate()!)))
    return { text: days.some((slots) => slots.length) ? service.name + ' · ' + ru.chooseTime : ru.noNextTimes,
      choices: days.flat().slice(0, 4).map(({ startsAt }) =>
        ({ serviceId: service.id, startsAt, label: dateLabel(startsAt, business.timezone) })) }
  }
  if (/график|часы|открыт|рабоч/.test(lower)) {
    const hours = await db.workingHour.findMany({ where: { businessId: business.id }, orderBy: { weekday: 'asc' } })
    return { text: hours.map((item) => ru.weekdays[item.weekday - 1] + ' · ' + item.opens + '–' + item.closes).join('\n') || ru.unknown }
  }
  if (/контакт|адрес|телефон|позвон|где/.test(lower)) {
    return { text: [business.address, business.phone, business.email].filter(Boolean).join('\n') || ru.emptyContacts }
  }
  if (/цен|услуг|стоим|сколько/.test(lower) || named) {
    return { text: (named ? [named] : services.slice(0, 10)).map((item) => [
      item.name + ' · ' + price(item.priceRub) + ' · ' + item.durationMin + ' ' + ru.minutes, item.description,
    ].filter(Boolean).join('\n')).join('\n\n') || ru.emptyServices }
  }
  return { text: [ru.unknown, business.phone, business.email].filter(Boolean).join('\n') }
}
