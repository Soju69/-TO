'use client'

import { useId, useRef, useTransition, type ReactNode } from 'react'
import { CalendarDays, CarFront, Layers2, Trash2 } from 'lucide-react'
import { Button, Card } from './ui/control'
import { GlassSelect } from './ui/glass-select'
import { DateTime } from 'luxon'
import { dateLabel, price, ru } from '@/lib/ru'
import type { OwnerVisit } from './owner-overview'

const statuses = ['PENDING','CONFIRMED','CANCELLED','DONE'] as const
const options = statuses.map(value => ({value,label:ru.status[value]}))

export function OwnerDay({visits,timezone,date,toolbar,week,save,isToday}: {
  visits:OwnerVisit[]; timezone:string; date:string; toolbar:ReactNode; week:ReactNode; isToday:boolean; save:(form:FormData)=>void|Promise<void>
}) {
  const active = visits.filter(item => item.status !== 'CANCELLED')
  return <>
    <Card className="owner-day-widget">
      <div className="day-widget-main">
        <span className="owner-widget-icon"><CalendarDays size={20} aria-hidden="true"/></span>
        <div><p>{isToday ? 'Записей сегодня' : 'Записей на эту дату'}</p><strong>{active.length}</strong></div>
      </div>
      <div className="day-widget-side">{toolbar}
        <p>{visits.filter(item => item.status === 'PENDING').length} ожидают · {visits.filter(item => item.status === 'CONFIRMED' || item.status === 'DONE').length} подтверждены или завершены</p>
      </div>
      {week}
    </Card>
    {visits.length ? <div className="owner-timeline">{visits.map(item =>
      <div className="owner-timeline-entry" key={item.id}>
        <time dateTime={item.startsAt}>{DateTime.fromISO(item.startsAt,{zone:timezone}).toFormat('HH:mm')}</time>
        <DayVisit item={item} timezone={timezone} date={date} save={save}/>
      </div>
    )}</div> : <Card className="empty">На эту дату записей нет.</Card>}
  </>
}

function DayVisit({item,timezone,date,save}: {item:OwnerVisit;timezone:string;date:string;save:(form:FormData)=>void|Promise<void>}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const [saving,startTransition] = useTransition()
  function submit(operation:string, status?:OwnerVisit['status']) {
    if (saving) return
    const form = new FormData()
    form.set('operation',operation)
    form.set('id',item.id)
    form.set('date',date)
    if (status) form.set('status', status)
    startTransition(async () => { await save(form) })
  }
  return <Card className="owner-card owner-day-visit" data-saving={saving} aria-busy={saving}>
    <div className="day-visit-heading">
      <h3>{item.service}</h3>
      {item.priceRub != null && <strong>{price(item.priceRub)}</strong>}
    </div>
    {item.description && <p className="muted">{item.description}</p>}
    <div className="day-visit-meta">
      {item.carClass && <span><CarFront size={17} aria-hidden="true"/>{item.carClass}</span>}
      {item.boxNumber && <span><Layers2 size={17} aria-hidden="true"/>Бокс {item.boxNumber}</span>}
      {item.name && <span>{item.name}</span>}{item.phone && <a href={'tel:' + item.phone}>{item.phone}</a>}
    </div>
    <div className="day-visit-actions">
      <GlassSelect label="Статус записи" selected={item.status} options={options} compact onPick={status => submit('status',status)}/>
      <Button variant="quiet" type="button" className="owner-delete" disabled={saving} onClick={() => dialog.current?.showModal()}>
        <Trash2 size={16} aria-hidden="true"/>Удалить запись
      </Button>
      {(item.name || item.phone) && <Button variant="quiet" type="button" disabled={saving} onClick={() => submit('anonymize')}>Удалить контакты</Button>}
    </div>
    <dialog ref={dialog} className="owner-delete-dialog" aria-labelledby={title}>
      <form method="dialog" className="form" onSubmit={event => {
        if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'delete') submit('deleteBooking')
      }}>
        <h2 id={title}>Удалить запись?</h2>
        <p className="muted">{item.service} · {dateLabel(item.startsAt,timezone)}. Запись будет удалена из расписания.</p>
        <div className="row">
          <Button type="submit" variant="outline" value="cancel">Оставить запись</Button>
          <Button type="submit" variant="quiet" className="owner-delete" value="delete">Удалить запись</Button>
        </div>
      </form>
    </dialog>
  </Card>
}
