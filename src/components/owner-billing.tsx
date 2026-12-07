import type { ReactNode } from 'react'
import { ArrowDown, CalendarDays, CreditCard } from 'lucide-react'
import { BillingArt } from './billing-art'
import { Card } from '@/components/ui/control'
import { dateLabel, price, ru } from '@/lib/ru'
import { renewalDetails } from '@/lib/subscription'

const t = ru.cabinet
const dayWord = (count:number) => ({one:'день',few:'дня',many:'дней',other:'дня',zero:'дней',two:'дня'})[new Intl.PluralRules('ru').select(count)]

type BillingProps = {
  end?: Date | null
  timezone: string
  plans: {id:string;days:number;amount:number;checkout?:ReactNode}[]
  graceDays?: number
  payments: {id: string; createdAt: Date; status: keyof typeof t.paymentStatus; amountRub: number; periodDays?: number}[]
  planNote?: string
  payment?: string
}

export function OwnerBilling({end,timezone,plans,graceDays,payments,planNote,payment}: BillingProps) {
  const {state,remaining,graceEnd} = renewalDetails(end, new Date(), graceDays)
  const active = state === 'active'
  return <div className="owner-stack">
    {payment === 'return' && <p className="notice" role="status">Статус подписки обновляется после подтверждения платежа. Результат появится в истории.</p>}
    {payment === 'failed' && <p className="notice" role="status">Платёж ещё не подтверждён. Проверьте историю платежей перед повторной попыткой.</p>}
    <Card className="owner-card billing-hero" data-state={state}>
      <BillingArt expired={!active}/>
      <div className="billing-glass">
        <span className="billing-status" data-state={state}>{t.subscriptionState[state]}</span>
        <h2>{active ? 'До продления' : state === 'grace' ? 'Пора продлить подписку' : 'Подписка закончилась'}</h2>
        {active && <p className="billing-count"><strong>{remaining}</strong> {dayWord(remaining)}</p>}
        {end && <p className="muted">{active ? 'Действует до' : 'Период закончился'} <time dateTime={end.toISOString()}>{dateLabel(end,timezone)}</time></p>}
        {graceEnd && <p>Запись доступна до <time dateTime={graceEnd.toISOString()}>{dateLabel(graceEnd,timezone)}</time>.</p>}
        <a className="button billing-renew" href="#renew-subscription">Продлить подписку <ArrowDown size={16} aria-hidden="true"/></a>
      </div>
    </Card>
    <section className="billing-tiers" id="renew-subscription" aria-labelledby="renew-title">
      <h2 id="renew-title">Продление подписки</h2>
      <p className="muted">{planNote ?? 'Страница студии, онлайн-запись и кабинет для управления визитами.'}</p>
      <div className="billing-tier-grid">{plans.map(plan => <Card className="owner-card billing-tier" key={plan.id}>
        <span className="owner-widget-icon"><CalendarDays size={19} aria-hidden="true"/></span>
        <h3>{plan.days === 30 ? 'На месяц' : 'На ' + plan.days + ' ' + dayWord(plan.days)}</h3>
        <p className="billing-price"><strong>{plan.amount ? price(plan.amount) : 'Тариф уточняется'}</strong></p>
        {plan.checkout}
      </Card>)}</div>
      {!planNote && <p className="muted">{plans.some(plan => plan.checkout)
        ? 'Platega подтвердит оплату, и оплаченный период добавится к подписке.'
        : 'Оплата станет доступна после подключения платёжной системы.'}</p>}
    </section>
    <Card className="owner-card billing-ledger"><h2><CreditCard size={19} aria-hidden="true"/> {t.paymentHistory}</h2>
      {payments.length ? <table className="owner-payment-table">
        <thead><tr><th scope="col">Дата</th><th scope="col">Период</th><th scope="col">Статус</th><th scope="col">Сумма</th></tr></thead>
        <tbody>{payments.map(item => <tr key={item.id}>
          <td><time dateTime={item.createdAt.toISOString()}>{dateLabel(item.createdAt,timezone)}</time></td>
          <td>{item.periodDays ? item.periodDays + ' ' + dayWord(item.periodDays) : '—'}</td>
          <td><span className="owner-payment-status" data-state={item.status}>{t.paymentStatus[item.status]}</span></td>
          <td><strong>{price(item.amountRub)}</strong></td>
        </tr>)}</tbody>
      </table> : <p className="muted">{t.noPayments}</p>}
    </Card>
  </div>
}
