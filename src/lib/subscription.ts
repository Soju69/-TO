const DAY = 86400_000

export function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function subscriptionState(end?: Date | null, now = new Date(), grace = positiveInt(process.env.GRACE_DAYS, 3)) {
  if (!end) return 'expired'
  if (end > now) return 'active'
  return end.getTime() + grace * DAY > now.getTime() ? 'grace' : 'expired'
}

export function extendPeriod(current: Date | undefined, now: Date, days: number) {
  return new Date(Math.max(current?.getTime() ?? 0, now.getTime()) + days * DAY)
}
