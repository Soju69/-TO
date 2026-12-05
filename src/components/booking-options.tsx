'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DateTime } from 'luxon'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ru } from '@/lib/ru'

export function BookingRail({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  function sync() {
    const node = rail.current
    if (!node) return
    const next = { start: node.scrollLeft < 2, end: node.scrollLeft + node.clientWidth > node.scrollWidth - 2 }
    setEdges((current) => current.start === next.start && current.end === next.end ? current : next)
  }

  useEffect(() => {
    const node = rail.current
    if (!node) return
    const observer = new ResizeObserver(sync)
    observer.observe(node)
    for (const child of node.children) observer.observe(child)
    return () => observer.disconnect()
  }, [children])

  function scroll(direction: number) {
    if (rail.current) rail.current.scrollBy({ left: direction * rail.current.clientWidth * .72 })
  }

  return <section className="booking-choice" aria-label={label}>
    <div className="booking-choice-heading">
      <h3>{label}</h3>
      {(!edges.start || !edges.end) && <div className="booking-arrows">
        <button type="button" aria-label={ru.bookingUi.previous} disabled={edges.start} onClick={() => scroll(-1)}><ChevronLeft size={17} aria-hidden="true" /></button>
        <button type="button" aria-label={ru.bookingUi.next} disabled={edges.end} onClick={() => scroll(1)}><ChevronRight size={17} aria-hidden="true" /></button>
      </div>}
    </div>
    <div ref={rail} className={'booking-rail ' + className} onScroll={sync}>{children}</div>
  </section>
}

export function BookingCalendar({ date, today, lastDay, onChange }: {
  date: string; today: string; lastDay: string; onChange: (day: string) => void
}) {
  const [view, setView] = useState<{ date: string; month: string }>()
  const month = DateTime.fromISO(view?.date === date ? view.month : date, { zone: 'UTC' }).startOf('month')
  const previous = month.minus({ months: 1 })
  const next = month.plus({ months: 1 })
  const days = Array.from({ length: month.daysInMonth ?? 0 }, (_, index) => month.plus({ days: index }))

  function showMonth(value: DateTime) {
    const iso = value.toISODate()
    if (iso) setView({ date, month: iso })
  }

  return <section className="booking-choice booking-calendar" aria-label={ru.date}>
    <h3>{ru.date}</h3>
    <div className="calendar-month">
      <span aria-live="polite">{month.setLocale('ru').toFormat('LLLL yyyy')}</span>
      <div className="booking-arrows">
        <button type="button" disabled={month.toISODate()! <= today} aria-label={ru.bookingUi.previousMonth}
          onClick={() => showMonth(previous)}><ChevronLeft size={17} aria-hidden="true" /></button>
        <button type="button" disabled={next.toISODate()! > lastDay} aria-label={ru.bookingUi.nextMonth}
          onClick={() => showMonth(next)}><ChevronRight size={17} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="calendar-days">
      {ru.bookingUi.week.map((day) => <span key={day} className="calendar-weekday" aria-hidden="true">{day}</span>)}
      {Array.from({ length: month.weekday - 1 }, (_, index) => <span key={'empty-' + index} aria-hidden="true" />)}
      {days.map((day) => {
        const value = day.toISODate()!
        return <button key={value} type="button" data-date={value}
          aria-label={day.setLocale('ru').toLocaleString(DateTime.DATE_FULL)}
          aria-current={value === today ? 'date' : undefined} aria-pressed={value === date}
          disabled={value < today || value > lastDay} onClick={() => onChange(value)}>
          {day.day}
        </button>
      })}
    </div>
  </section>
}
