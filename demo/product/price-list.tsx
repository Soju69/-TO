import { ArrowUpRight } from 'lucide-react'
import { theme } from '../../theme.config'
import { money, SectionHead } from './ui'

export function PriceList() {
  const {services,studio} = theme.content
  const groups = [...new Set(services.map(service => service.group))]
  return <section className="p-section" id="services" aria-labelledby="services-title">
    <SectionHead title="Услуги и цены" id="services-title"/>
    <div className="p-price-list">{groups.map(group => <section className="p-price-group p-card" key={group}>
      <h3>{group}</h3>
      <ul>{services.filter(service => service.group === group).map(service => {
        const telegram = new URL(studio.contacts.telegram)
        telegram.searchParams.set('text','Здравствуйте! Хочу записаться на оклейку: ' + service.name + '.')
        return <li key={service.id}>
          <a href={telegram.href}>
            <span className="p-price-details">
              <strong>{service.name}</strong>
              {service.description && <small>{service.description}</small>}
            </span>
            <span className="p-price-amount">{service.fixedPrice ? '' : 'от '}{money(service.priceRub)}</span>
            <ArrowUpRight size={16} aria-hidden="true"/>
          </a>
        </li>
      })}</ul>
    </section>)}</div>
  </section>
}
