import { useState, type CSSProperties } from 'react'
import { BadgeCheck, ClipboardCheck, Eye, Layers3, MapPin, ScanLine, ShieldCheck, Star, ZoomIn } from 'lucide-react'
import { StudioMap } from '@/components/studio-map'
import { theme } from '../../theme.config'
import { Accordion, Badge, Button, Card, Dialog, LinkButton, SectionHead, Select, classes, getEstimate, money, services, type Selection } from './ui'
import { Photo } from './media'

const {content,copy,sections} = theme
const processIcons = [ScanLine, ClipboardCheck, Layers3, Eye]

export function Comparison() {
  const [percent, setPercent] = useState(50)
  if (!sections.comparison) return null
  return <section className="p-section" data-enter aria-labelledby="compare-title">
    <SectionHead id="compare-title" title={content.comparison.title} description={content.comparison.description} />
    <figure>
      <div className="p-compare" style={{'--split':percent + '%'} as CSSProperties}>
        <Photo id={content.comparison.after} alt="Полированное лакокрасочное покрытие" />
        <Photo id={content.comparison.before} alt="Лакокрасочное покрытие с мелкими царапинами" className="p-before"/>
        <div className="p-compare-labels" aria-hidden="true"><Badge>До</Badge><Badge>После</Badge></div>
        <span className="p-compare-line" aria-hidden="true"><span>‹ ›</span></span>
        <input aria-label="Доля фото до полировки" aria-valuetext={percent + '% до полировки'} type="range" min={0} max={100} value={percent}
          onChange={event => setPercent(Number(event.target.value))} />
      </div>
      {(theme.isDemo || content.comparison.caption) && <figcaption className="p-caption">{content.comparison.caption}</figcaption>}
    </figure>
  </section>
}

export function Process() {
  return <section className="p-section" data-enter aria-labelledby="process-title">
    <SectionHead id="process-title" title={copy.process} />
    <ol className="p-process">{content.process.map((item,index) => {
      const Icon = processIcons[index % processIcons.length]
      return <li key={item.title}>
        <Icon className="p-process-art" aria-hidden="true" strokeWidth={.85}/>
        <div><h3>{item.title}</h3><p>{item.description}</p></div>
      </li>
    })}</ol>
  </section>
}

export function Calculator({ onChoose }: {onChoose: (choice: Selection) => void}) {
  const [choice, setChoice] = useState({serviceId:services[0]?.id ?? '',classId:classes[0]?.id ?? ''})
  const amount = getEstimate(choice)
  return <section className="p-section p-calc" id="calculator" data-enter aria-labelledby="calc-title">
    <Card>
      <SectionHead title={copy.calculator} id="calc-title" description={copy.calculatorDescription} />
      <div className="p-calc-inputs">
        <Select label="Класс авто" value={choice.classId} onChange={event => setChoice({...choice,classId:event.target.value})}>
          {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
        <Select label="Услуга" value={choice.serviceId} onChange={event => setChoice({...choice,serviceId:event.target.value})}>
          {services.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </div>
      <div className="p-calc-total"><output aria-live="polite">{amount === null ? '—' : 'от ' + money(amount)}</output>
        {sections.booking && <LinkButton href="#booking" onClick={() => onChoose(choice)}>{copy.book}</LinkButton>}
      </div>
    </Card>
  </section>
}

export function PartnersAndProof() {
  const [filter, setFilter] = useState('all')
  const [opened, setOpened] = useState<string>()
  const gallery = content.portfolio.filter(item => filter === 'all' || item.serviceId === filter)
  const openPhoto = content.portfolio.find(item => item.image === opened)
  const filters = services.filter(service => content.portfolio.some(item => item.serviceId === service.id))
  return <>
    {sections.portfolio && content.portfolio.length > 0 && <section className="p-section" id="portfolio" data-enter aria-labelledby="portfolio-title">
      <SectionHead id="portfolio-title" title={theme.isDemo ? copy.portfolioDemo : copy.portfolio} description={theme.isDemo ? 'Иллюстративные фотографии услуг.' : undefined} />
      <div className="p-tabs p-snap" role="group" aria-label="Фильтр работ">
        <Button variant="secondary" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Все услуги</Button>
        {filters.map(item => <Button variant="secondary" key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.name}</Button>)}
      </div>
      <div className="p-portfolio">{gallery.map(item => <button type="button" className="p-portfolio-item" key={item.image} onClick={() => setOpened(item.image)} aria-label={'Увеличить фото: ' + item.title}>
        <Photo id={item.image} alt={item.alt}/><span>{item.title}<ZoomIn size={19} aria-hidden="true"/></span>
      </button>)}</div>
      <Dialog open={Boolean(openPhoto)} onClose={() => setOpened(undefined)} title={openPhoto?.title ?? 'Фото работы'}>
        {openPhoto && <Photo id={openPhoto.image} alt={openPhoto.alt}/>}
      </Dialog>
    </section>}
    {sections.reviews && (content.reviews.length > 0 || content.ratings.length > 0) && <section className="p-section" data-enter aria-labelledby="reviews-title">
      <SectionHead id="reviews-title" title={copy.reviews} />
      <div className="p-button-group">{content.ratings.map(item => <a className="p-button p-secondary" key={item.name} href={item.url}>
        <Star size={17} aria-hidden="true"/>{item.name} · <span data-counter={Number(item.value.replace(',','.')) || undefined}>{item.value}</span>{item.count ? ' · ' + item.count + ' оценок' : ''}
      </a>)}</div>
      <div className="p-proof">{content.reviews.map(item => <Card key={item.name + item.text}>
        {item.photo && <img className="p-avatar" loading="lazy" src={item.photo} alt="" width={52} height={52}/>}
        <h3>{item.name}</h3><Badge>{item.rating} из 5</Badge><blockquote>{item.text}</blockquote>
        {item.source && <a className="p-inline-link" href={item.source}>Оригинал отзыва</a>}
      </Card>)}</div>
    </section>}
    {sections.guarantees && <section className="p-section" data-enter aria-labelledby="guarantee-title">
      <SectionHead id="guarantee-title" title={copy.guarantees} />
      <div className="p-proof">{content.guarantees.map((item,index) => <Card key={item.title}>
        {index % 2 ? <ShieldCheck aria-hidden="true"/> : <BadgeCheck aria-hidden="true"/>}<h3>{item.title}</h3><p>{item.description}</p>
      </Card>)}</div>
      {content.partners.length > 0 && <ul className="p-partners" aria-label="Партнёры">{content.partners.map(partner => <li key={partner.name}>
        {partner.url ? <a href={partner.url} className="p-inline-link">{partner.name}</a> : <Badge>{partner.name}</Badge>}
      </li>)}</ul>}
    </section>}
    {sections.faq && content.faq.length > 0 && <section className="p-section p-faq" id="faq" data-enter aria-labelledby="faq-title">
      <SectionHead id="faq-title" title={copy.faq} />
      <div>{content.faq.map(item => <Accordion key={item.question} {...item} />)}</div>
    </section>}
  </>
}

export function Location() {
  const { address, hours, latitude, longitude, cityOnly, mapUrl } = content.studio.contacts
  return <section className="p-section p-location" data-enter aria-labelledby="location-title">
    <div><SectionHead id="location-title" title={copy.location} /><p className="p-location-address"><MapPin aria-hidden="true"/>{address}</p><p>{hours}</p>
      {mapUrl && <a className="p-button p-secondary" href={mapUrl}>Открыть Яндекс Карты</a>}
    </div>
    {sections.map && <StudioMap address={address} point={{latitude,longitude}} city={cityOnly}/>}
  </section>
}
