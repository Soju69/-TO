import { describe, expect, it } from 'vitest'
import { calculateSlots } from '../src/lib/schedule'
import { extendPeriod, subscriptionState } from '../src/lib/subscription'

describe('availability', () => {
  it('respects the studio zone and half-open busy intervals', () => {
    const slots = calculateSlots({
      date: '2030-01-03', timezone: 'Europe/Moscow', opens: '09:00', closes: '12:00', duration: 60,
      now: new Date('2030-01-03T05:30:00Z'),
      busy: [{ startsAt: new Date('2030-01-03T07:00:00Z'), endsAt: new Date('2030-01-03T08:00:00Z') }],
    })
    expect(slots.map((slot) => slot.label)).toEqual(['09:00', '11:00'])
  })
  it('offers later arrivals today only while a box is free for the entire workday', () => {
    const schedule = {
      date:'2030-01-03',timezone:'Europe/Moscow',opens:'09:00',closes:'12:00',duration:360,fullDay:true,
      now:new Date('2030-01-03T07:15:00Z'),boxCount:2,
    }
    const shortVisit = {startsAt:new Date('2030-01-03T06:00:00Z'),endsAt:new Date('2030-01-03T07:00:00Z')}
    const slots = calculateSlots({...schedule,busy:[shortVisit]})
    expect(slots.map(slot => slot.label)).toEqual(['10:30','11:00','11:30'])
    expect(slots.every(slot => slot.boxStartsAt === '2030-01-03T06:00:00.000Z')).toBe(true)
    const fullDayVisit = {startsAt:new Date('2030-01-03T08:30:00Z'),endsAt:new Date('2030-01-03T09:00:00Z'),
      boxStartsAt:new Date('2030-01-03T06:00:00Z'),boxNumber:2}
    expect(calculateSlots({...schedule,busy:[shortVisit,fullDayVisit]})).toEqual([])
    expect(calculateSlots({...schedule,now:new Date('2030-01-03T05:30:00Z'),fullDay:false,duration:60,boxCount:1,
      busy:[{...fullDayVisit,boxNumber:1}]})).toEqual([])
  })
  it('keeps both occurrences of a repeated local time distinct', () => {
    const slots = calculateSlots({
      date: '2030-10-27', timezone: 'Europe/Berlin', opens: '01:00', closes: '04:00', duration: 30,
      now: new Date('2030-10-26T20:00:00Z'), busy: [],
    })
    expect(slots).toHaveLength(8)
    expect(new Set(slots.map((item) => item.label)).size).toBe(8)
    expect(slots.filter((item) => item.label.startsWith('02:00'))).toHaveLength(2)
  })
  it('skips nonexistent local times during the spring transition', () => {
    const slots = calculateSlots({
      date: '2030-03-31', timezone: 'Europe/Berlin', opens: '01:00', closes: '04:00', duration: 30,
      now: new Date('2030-03-30T20:00:00Z'), busy: [],
    })
    expect(slots.map((item) => item.label)).toEqual(['01:00', '01:30', '03:00', '03:30'])
  })
})

describe('subscriptions', () => {
  it('switches from active to grace to expired at the boundaries', () => {
    const end = new Date('2030-01-03T00:00:00Z')
    expect(subscriptionState(end, new Date('2030-01-02T23:59:59Z'), 3)).toBe('active')
    expect(subscriptionState(end, end, 3)).toBe('grace')
    expect(subscriptionState(end, new Date('2030-01-06T00:00:00Z'), 3)).toBe('expired')
    expect(subscriptionState(null, end, 3)).toBe('expired')
  })
  it('extends from the later of the current expiry and current time', () => {
    const now = new Date('2030-01-01T00:00:00Z')
    expect(extendPeriod(new Date('2030-01-02T00:00:00Z'), now, 30).toISOString()).toBe('2030-02-01T00:00:00.000Z')
    expect(extendPeriod(new Date('2029-12-30T00:00:00Z'), now, 30).toISOString()).toBe('2030-01-31T00:00:00.000Z')
  })
})
