'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { DateTime } from 'luxon'
import { price } from '@/lib/ru'
import { Card } from './ui/control'
import type { OwnerVisit } from './owner-overview'

const periods = [1, 7, 30] as const
const labels = {1:'24 ч',7:'7 дней',30:'30 дней'}

export function OwnerRevenue({visits, timestamp, timezone}: {
  visits:OwnerVisit[]; timestamp:number; timezone:string
}) {
  const title = useId()
  const [period, setPeriod] = useState<(typeof periods)[number]>(7)
  const start = DateTime.fromMillis(timestamp, {zone:timezone})
  const buckets = Array.from({length:period === 1 ? 24 : period}, (_, index) =>
    (period === 1 ? start.plus({hours:index + 1}) : start.plus({days:index + 1})).toMillis())
  let confirmed = 0
  const amounts = buckets.map(() => 0)
  for (const visit of visits) {
    if (visit.status !== 'PENDING' && visit.status !== 'CONFIRMED') continue
    const time = Date.parse(visit.startsAt)
    if (time < timestamp) continue
    const bucket = buckets.findIndex(end => time < end)
    if (bucket < 0) continue
    const amount = visit.priceRub ?? 0
    amounts[bucket] += amount
    if (visit.status === 'CONFIRMED') confirmed += amount
  }
  const values = [0]
  amounts.forEach(amount => values.push(values[values.length - 1] + amount))
  const total = values[values.length - 1]
  const share = total ? Math.round(confirmed / total * 100) : 0

  return <Card className="overview-widget revenue-widget" role="region" aria-labelledby={title}>
    <div className="revenue-widget-copy">
      <h2 id={title}>Ожидаемый доход</h2>
      <output className="revenue-total" aria-label="Прогноз за выбранный период">{price(total)}</output>
      <div className="revenue-confirmed">
        <span>Подтверждено {price(confirmed)}</span>{total > 0 && <span className="revenue-chip">{share}%</span>}
      </div>
    </div>
    <RevenueCurve values={values}/>
    <div className="revenue-periods" role="group" aria-label="Период прогноза">
      {periods.map(days => <button key={days} type="button" aria-pressed={days === period}
        onClick={() => setPeriod(days)}>{labels[days]}</button>)}
    </div>
  </Card>
}

function RevenueCurve({values}: {values:number[]}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    function draw(width:number,height:number) {
      if (!canvas || !ctx || !width || !height) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)

      const max = Math.max(...values,1)
      const points = values.map((value,index) => ({
        x:width * index / (values.length - 1),
        y:height * (.63 - .53 * value / max),
      }))
      ctx.beginPath()
      ctx.moveTo(points[0].x,points[0].y)
      for (let index = 1; index < points.length; index += 1) {
        const previous = points[index - 1]
        const current = points[index]
        const center = (previous.x + current.x) / 2
        ctx.bezierCurveTo(center,previous.y,center,current.y,current.x,current.y)
      }
      ctx.strokeStyle = max === 1 && values.every(value => !value) ? '#557064' : '#50ed98'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.lineTo(width,height)
      ctx.lineTo(0,height)
      ctx.closePath()
      const fill = ctx.createLinearGradient(0,0,0,height)
      fill.addColorStop(0,'rgba(61, 220, 137, .55)')
      fill.addColorStop(1,'rgba(31, 74, 51, .12)')
      ctx.fillStyle = fill
      ctx.fill()
    }

    const observer = new ResizeObserver(([entry]) => draw(entry.contentRect.width,entry.contentRect.height))
    observer.observe(canvas)
    return () => observer.disconnect()
  },[values])

  return <canvas className="revenue-curve" ref={ref} aria-hidden="true"/>
}
