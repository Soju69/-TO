import { DateTime } from 'luxon'

export function calculateSlots({
  date, timezone, opens, closes, duration, busy, now,
}: {
  date: string; timezone: string; opens: string; closes: string; duration: number;
  busy: { startsAt: Date; endsAt: Date }[]; now: Date;
}) {
  const start = DateTime.fromISO(date + 'T' + opens, { zone: timezone })
  const end = DateTime.fromISO(date + 'T' + closes, { zone: timezone })
  if (!start.isValid || !end.isValid || duration < 1 || opens >= closes) return []
  if (start.toFormat('HH:mm') !== opens || end.toFormat('HH:mm') !== closes) return []
  const first = start.getPossibleOffsets().reduce((a, b) => a < b ? a : b)
  const last = end.getPossibleOffsets().reduce((a, b) => a > b ? a : b)
  const slots = []
  for (let cursor = first; cursor.plus({ minutes: duration }) <= last; cursor = cursor.plus({ minutes: 30 })) {
    const startsAt = cursor.toJSDate()
    const endsAt = cursor.plus({ minutes: duration }).toJSDate()
    if (startsAt <= now || busy.some((item) => item.startsAt < endsAt && startsAt < item.endsAt)) continue
    const label = cursor.toFormat('HH:mm')
    slots.push({ startsAt: startsAt.toISOString(), label: cursor.isInDST || cursor.getPossibleOffsets().length < 2
      ? label : label + ' (UTC' + cursor.toFormat('ZZ') + ')' })
  }
  return slots.map((slot, _, all) => all.some((item) => item !== slot && item.label === slot.label)
    ? { ...slot, label: DateTime.fromISO(slot.startsAt).setZone(timezone).toFormat("HH:mm ('UTC'ZZ)") } : slot)
}
