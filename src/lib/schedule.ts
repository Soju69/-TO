import { DateTime } from 'luxon'

type BusyInterval = {startsAt: Date; endsAt: Date; boxStartsAt?: Date | null; boxNumber?: number}

export function availableBox(startsAt: Date, endsAt: Date, busy: BusyInterval[], boxCount: number) {
  const occupied = new Set(busy.filter(item => (item.boxStartsAt ?? item.startsAt) < endsAt && startsAt < item.endsAt).map(item => item.boxNumber ?? 1))
  return Array.from({length:boxCount}, (_, index) => index + 1).find(box => !occupied.has(box))
}

export function dailyCapacity(limit: number | null | undefined, boxes: number) {
  return limit == null ? Infinity : Math.min(limit, boxes - 1)
}

export type TimeChoice = {startsAt:string; label:string; available?:boolean}
export type TimeChoices = {slots:TimeChoice[]; unavailableSlots?:TimeChoice[]}

export function displaySlots({slots,unavailableSlots = []}: TimeChoices) {
  return [...slots,...unavailableSlots.map(item => ({...item,available:false}))]
    .sort((a,b) => a.startsAt.localeCompare(b.startsAt))
}

export function calculateSlots({
  date, timezone, opens, closes, duration, busy, now, boxCount = 1, fullDay = false, includeUnavailable = false, limitReached = false,
}: {
  date: string; timezone: string; opens: string; closes: string; duration: number;
  busy: BusyInterval[]; now: Date; boxCount?: number; fullDay?: boolean; includeUnavailable?: boolean; limitReached?:boolean;
}) {
  const start = DateTime.fromISO(date + 'T' + opens, { zone: timezone })
  const end = DateTime.fromISO(date + 'T' + closes, { zone: timezone })
  if (!start.isValid || !end.isValid || duration < 1 || opens >= closes) return []
  if (start.toFormat('HH:mm') !== opens || end.toFormat('HH:mm') !== closes) return []
  const first = start.getPossibleOffsets().reduce((a, b) => a < b ? a : b)
  const last = end.getPossibleOffsets().reduce((a, b) => a > b ? a : b)
  const boxStartsAt = fullDay ? first.toJSDate() : null
  const wholeDayBoxAvailable = boxStartsAt !== null && availableBox(boxStartsAt,last.toJSDate(),busy,boxCount) !== undefined
  const slots = []
  for (let cursor = first; cursor < last; cursor = cursor.plus({ minutes: 30 })) {
    const slotEnd = fullDay ? last : cursor.plus({ minutes: duration })
    if (slotEnd > last) break
    const startsAt = cursor.toJSDate()
    const endsAt = slotEnd.toJSDate()
    if (startsAt > now) {
      const available = !limitReached && (fullDay ? wholeDayBoxAvailable : availableBox(startsAt, endsAt, busy, boxCount) !== undefined)
      if (available || includeUnavailable) {
        const label = cursor.toFormat('HH:mm')
        slots.push({ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), boxStartsAt: boxStartsAt?.toISOString() ?? null, available, label: cursor.isInDST || cursor.getPossibleOffsets().length < 2
          ? label : label + ' (UTC' + cursor.toFormat('ZZ') + ')' })
      }
    }
  }
  return slots.map((slot, _, all) => all.some((item) => item !== slot && item.label === slot.label)
    ? { ...slot, label: DateTime.fromISO(slot.startsAt).setZone(timezone).toFormat("HH:mm ('UTC'ZZ)") } : slot)
}
