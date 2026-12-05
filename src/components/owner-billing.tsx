import type { ReactNode } from 'react'
import { BillingArt } from './billing-art'
import { Card } from '@/components/ui/control'
import { dateLabel, price, ru } from '@/lib/ru'
import { renewalDetails } from '@/lib/subscription'

const t = ru.cabinet
const dayWord = (count:number) => ({one:'день',few:'дня',many:'дней',other:'дня',zero:'дней',two:'дня'})[new Intl.PluralRules('ru').select(count)]

type BillingProps = {
  end?: Date | null
  timezone: string
  amount: number
  period: number
  graceDays?: number
  payments: {id: string; createdAt: Date; status: keyof typeof t.paymentStatus; amountRub: number}[]
  checkout?: ReactNode
  payment?: string
}

export function OwnerBilling({end,timezone,amount,period,graceDays,payments,checkout,payment}: BillingProps) {
  const {state,remaining,graceEnd} = renewalDetails(end, new Date(), graceDays)
  const active = state === 'active'
  return <div className="owner-stack">
    {payment === 'return' && <p className="notice" role="status">Статус подписки обновляется после подтверждения платежа. Результат появится в истории.</p>}
    {payment === 'failed' && <p className="notice" role="status">Страница оплаты закрыта без подтверждения. Проверьте историю платежей перед повторной попыткой.</p>}
    <Card className="owner-card billing-hero" data-state={state}>
      <BillingArt expired={!active}/>
      <div className="billing-glass">
        <span className="billing-status" data-state={state}>{t.subscriptionState[state]}</span>
      <h2>{active ? 'До продления' : state === 'grace' ? 'Пора продлить подписку' : 'Подписка закончилась'}</h2>
      {active && <p className="billing-count"><strong>{remaining}</strong> {dayWord(remaining)}</p>}
      {end && <p className="muted">{active ? 'Подписка действует до' : 'Оплаченный период закончился'} <time dateTime={end.toISOString()}>{dateLabel(end,timezone)}</time></p>}
      {graceEnd && <p>Запись доступна до <time dateTime={graceEnd.toISOString()}>{dateLabel(graceEnd,timezone)}</time>.</p>}
      {checkout && <a className="button button-outline" href="#renew-subscription">Продлить подписку</a>}
      </div>
    </Card>
    <Card className="owner-card billing-plan" id="renew-subscription">
      <div>
        <h2>Продление подписки</h2>
        <p className="muted">Страница студии, онлайн-запись и кабинет для управления визитами.</p>
        <p className="billing-price"><strong>{amount ? price(amount) : 'Тариф уточняется'}</strong>
          {amount > 0 && <span> за {period} {dayWord(period)}</span>}</p>
        <p className="muted">{active ? 'После оплаты новый период добавится к текущему.' : 'Новый период начнётся после подтверждения оплаты.'}</p>
      </div>
      {checkout ?? <p className="notice">Оплата станет доступна после подключения платёжной системы.</p>}
    </Card>
    <Card className="owner-card"><h2>{t.paymentHistory}</h2>
      {payments.length ? <ul className="record-list billing-history">{payments.map(item => <li key={item.id}>
        <time dateTime={item.createdAt.toISOString()}>{dateLabel(item.createdAt,timezone)}</time>
        <span>{t.paymentStatus[item.status]}</span><strong>{price(item.amountRub)}</strong>
      </li>)}</ul> : <p className="muted">{t.noPayments}</p>}
    </Card>
  </div>
}
