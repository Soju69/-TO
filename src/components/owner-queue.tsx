import { CalendarClock, CarFront, CircleCheck, Layers2 } from 'lucide-react'
import { Card } from './ui/control'
import { DecisionButtons, type OwnerVisit } from './owner-overview'
import { dateLabel, price } from '@/lib/ru'

export function OwnerQueue({visits,timezone,decide}: {
  visits:OwnerVisit[]; timezone:string; decide:(form:FormData)=>void|Promise<void>
}) {
  return <>
    <Card className="owner-queue-summary">
      <span className="owner-widget-icon"><CalendarClock size={23} aria-hidden="true"/></span>
      <div><p>Заявки на рассмотрении</p><strong>{visits.length}</strong></div>
    </Card>
    {visits.length ? <div className="owner-stack">{visits.map(item => <Card className="owner-card owner-pending-row owner-queue-row" key={item.id}>
      <time dateTime={item.startsAt}><CalendarClock size={16} aria-hidden="true"/>{dateLabel(item.startsAt,timezone)}</time>
      <div className="queue-visit"><h3>{item.service}</h3>
        <div className="day-visit-meta">
          {item.carClass && <span><CarFront size={15} aria-hidden="true"/>{item.carClass}</span>}
          {!!item.boxNumber && <span><Layers2 size={15} aria-hidden="true"/>Бокс {item.boxNumber}</span>}
          {item.name && <span>{item.name}</span>}{item.phone && <a href={'tel:' + item.phone}>{item.phone}</a>}
        </div>
      </div>
      {item.priceRub != null && <strong className="queue-price">{price(item.priceRub)}</strong>}
      <form className="row queue-actions" action={decide}>
        <input type="hidden" name="operation" value="decision"/>
        <input type="hidden" name="id" value={item.id}/>
        <DecisionButtons/>
      </form>
    </Card>)}</div> : <Card className="empty owner-queue-empty">
      <CircleCheck size={26} aria-hidden="true"/><p>Нет записей, которые нужно подтвердить.</p>
    </Card>}
  </>
}
