'use client'

import { useState } from 'react'
import { CalendarDays, CheckCheck, ChevronDown, Clock3, Gauge, ListChecks } from 'lucide-react'
import { Check, X } from 'lucide'
import { MorphIcon } from 'morphicons/react'
import { Button, Card } from './ui/control'
import { dateLabel, price, ru } from '@/lib/ru'

export type OwnerVisit = {
  id:string; startsAt:string; service:string; status:'PENDING'|'CONFIRMED'|'CANCELLED'|'DONE';
  name?:string|null; phone?:string|null; carClass?:string|null; priceRub?:number|null; boxNumber?:number;
}

export function OwnerOverview({visits, today, timezone, boxes, decide}: {
  visits:OwnerVisit[]; today:string[]; timezone:string; boxes:number; decide:(form:FormData) => void | Promise<void>;
}) {
  const [filter,setFilter] = useState('all')
  const [expanded,setExpanded] = useState<string>()
  const pending = visits.filter(item => item.status === 'PENDING').length
  const days = visits.filter(item => today.includes(item.id))
  const confirmedToday = days.filter(item => item.status === 'CONFIRMED' || item.status === 'DONE').length
  const activeBoxes = new Set(days.flatMap(item => item.status === 'CANCELLED' || !item.boxNumber ? [] : [item.boxNumber])).size
  const stats = [
    ['Записи сегодня',days.length,CalendarDays], ['Ждут подтверждения',pending,Clock3],
    ['Подтверждены сегодня',confirmedToday,CheckCheck], ['Боксы с записями сегодня',activeBoxes + ' / ' + boxes,Gauge],
  ] as const
  const filters = [['all','Все'],['PENDING','Ожидают'],['CONFIRMED','Подтверждены']] as const
  const displayed = visits.filter(item => filter === 'all' || item.status === filter)
  return <>
    <div className="owner-overview-widgets">{stats.map(([label,value,Icon]) => <Card className="overview-widget" key={label}>
      <Icon aria-hidden="true" size={22}/><strong>{value}</strong><span>{label}</span>
    </Card>)}</div>
    <div className="owner-overview-heading"><h2><ListChecks size={20} aria-hidden="true"/> Записи</h2>
      <div className="owner-filter" role="group" aria-label="Статус записей">{filters.map(([key,label]) =>
        <Button type="button" variant="outline" aria-pressed={filter === key} key={key} onClick={() => setFilter(key)}>{label}</Button>)}</div>
    </div>
    {displayed.length ? <div className="owner-stack">{displayed.map(item =>
      <Card className="owner-card owner-visit" key={item.id}>
        <div className="owner-visit-top">
          <button type="button" className="owner-visit-toggle" aria-expanded={expanded === item.id}
            onClick={() => setExpanded(current => current === item.id ? undefined : item.id)}>
            <div><time dateTime={item.startsAt}>{dateLabel(item.startsAt,timezone)}</time><strong>{item.service}</strong></div>
            <span className="owner-visit-status" data-status={item.status}>{ru.status[item.status]}</span>
            <ChevronDown size={18} aria-hidden="true"/>
          </button>
          {item.status === 'PENDING' && <form action={decide} className="owner-visit-actions">
            <input type="hidden" name="operation" value="decision"/>
            <input type="hidden" name="fromOverview" value="1"/>
            <input type="hidden" name="id" value={item.id}/>
            <DecisionButtons/>
          </form>}
        </div>
        {expanded === item.id && <dl className="owner-visit-details">
          {item.name && <div><dt>Клиент</dt><dd>{item.name}</dd></div>}
          {item.phone && <div><dt>Телефон</dt><dd><a href={'tel:' + item.phone}>{item.phone}</a></dd></div>}
          {item.carClass && <div><dt>Класс авто</dt><dd>{item.carClass}</dd></div>}
          {item.boxNumber && <div><dt>Бокс</dt><dd>№ {item.boxNumber}</dd></div>}
          {item.priceRub != null && <div><dt>Стоимость</dt><dd>{price(item.priceRub)}</dd></div>}
        </dl>}
      </Card>)}</div> : <Card className="empty">Записей с этим статусом пока нет.</Card>}
  </>
}

export function DecisionButtons() {
  return <>
    <Button className="owner-decision-yes" type="submit" name="status" value="CONFIRMED" aria-label="Подтвердить запись" title="Подтвердить">
      <MorphIcon icon={Check} size={22} strokeWidth={1.8} reducedMotion="user"/>
    </Button>
    <Button className="owner-decision-no" type="submit" name="status" value="CANCELLED" aria-label="Отменить запись" title="Отменить">
      <MorphIcon icon={X} size={22} strokeWidth={1.8} reducedMotion="user"/>
    </Button>
  </>
}
