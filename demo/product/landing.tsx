import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Check, ChevronDown, Menu, MessageCircle, Phone, Send } from 'lucide-react'
import { FooterDotCar, RibbedGlassFilter } from '@/components/studio-hero'
import car from '../../public/demo-car.webp?url'
import smallCar from '../../public/detailing/hero-small.webp?url'
import { theme } from '../../theme.config'
import { analyticsEnabled, enableAnalytics, goal } from './analytics'
import { assetPath, Photo } from './media'
import { Badge, Button, Card, Dialog, LinkButton, SectionHead, Select, classes, getEstimate, money, services, type Selection } from './ui'

const Booking = lazy(() => import('./booking'))
const Comparison = lazy(() => import('./details').then(module => ({default: module.Comparison})))
const Proof = lazy(() => import('./details').then(module => ({default: module.PartnersAndProof})))
const Location = lazy(() => import('./details').then(module => ({default: module.Location})))
const { content, copy, sections } = theme
const { studio } = content
const hasProof = sections.process && content.process.length > 0 || sections.portfolio && content.portfolio.length > 0
  || sections.reviews && (content.reviews.length > 0 || content.ratings.length > 0) || sections.guarantees || sections.faq && content.faq.length > 0
const links = [
  { href:'#services', text:copy.services },
  ...(sections.comparison ? [{ href:'#comparison', text:copy.comparison }] : []),
  ...(sections.portfolio ? [{ href:'#portfolio', text:copy.portfolio }] : []),
  ...(sections.faq ? [{ href:'#faq', text:copy.faq }] : []),
  { href:'#location', text:copy.location },
]

function Deferred({ children, className = '', ready = false }: {children: ReactNode; className?: string; ready?: boolean}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || visible) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(item => item.isIntersecting)) {setVisible(true);observer.disconnect()}
    }, {rootMargin:'640px'})
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])
  return <div ref={ref} className={className}><Suspense fallback={<div className="p-load" role="status">Загрузка…</div>}>
    {visible || ready ? children : <div className="p-section-placeholder" aria-hidden="true"/>}
  </Suspense></div>
}

function Calculator({ onChoose }: {onChoose: (choice: Selection) => void}) {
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

export default function Landing() {
  const [menu, setMenu] = useState(false)
  const [contact, setContact] = useState('')
  const [consent, setConsent] = useState(analyticsEnabled)
  const [jump, setJump] = useState('')
  const [bookingKey, setBookingKey] = useState(0)
  const [selection, setSelection] = useState<Selection>({serviceId:'',classId:classes[0]?.id ?? ''})
  const {phone,whatsapp,telegram,address,hours} = studio.contacts
  const actions = [
    { label:'Позвонить', href:phone ? 'tel:' + phone.replace(/[^+\d]/g,'') : '', Icon:Phone },
    { label:'WhatsApp', href:whatsapp, Icon:MessageCircle },
    { label:'Telegram', href:telegram, Icon:Send },
  ]
  useEffect(() => {
    const sync = () => setJump(location.hash.slice(1))
    window.addEventListener('hashchange', sync)
    if (location.hash) {
      sync()
      const initial = document.getElementById(location.hash.slice(1))
      requestAnimationFrame(() => initial?.scrollIntoView({behavior:'instant'}))
    }
    let dispose: (() => void) | undefined
    let cancelled = false
    const timer = window.setTimeout(() => {
      void import('./motion').then(module => {
        if (!cancelled) dispose = module.setupMotion()
      })
      if (analyticsEnabled()) enableAnalytics()
    }, 850)
    return () => { cancelled = true; clearTimeout(timer); dispose?.(); window.removeEventListener('hashchange', sync) }
  }, [])

  useEffect(() => {
    if (!jump || !['portfolio','faq'].includes(jump)) return
    const root = document.getElementById('proof-root')
    if (!root || document.getElementById(jump)) return
    const observer = new MutationObserver(() => {
      const target = document.getElementById(jump)
      if (target) {target.scrollIntoView({behavior:'instant'});observer.disconnect()}
    })
    observer.observe(root, {childList:true,subtree:true})
    return () => observer.disconnect()
  }, [jump])

  function bookNow(choice?: Selection) {
    setJump('booking')
    if (choice) {setSelection(choice);setBookingKey(value => value + 1)}
  }

  function channelActions(compact: boolean) {
    return actions.map(({label,href,Icon}) => {
      const body = <><Icon size={compact ? 20 : 18} aria-hidden="true"/><span>{label}</span></>
      const className = compact ? 'p-mobile-action' : 'p-button p-secondary'
      return href ? <a key={label} href={href} className={className} onClick={label === 'Позвонить' ? () => goal('phone_click') : undefined}>{body}</a>
        : theme.isDemo ? <button type="button" className={className} key={label} onClick={() => setContact(label)}>{body}</button> : null
    })
  }

  return <div className="p-site" id="top">
    <a className="p-skip" href="#main">К содержанию</a>
    <header className="p-header">
      <div className="p-wrap p-header-inner">
        <a className="p-brand" href="#top">
          {theme.logo && <img src={theme.logo} alt="" width={32} height={32}/>}
          <span>{studio.name}<small>{studio.descriptor}</small></span>
        </a>
        <nav className="p-desktop-links" aria-label="Основное меню">{links.map(link => <a key={link.href} href={link.href} onClick={() => setJump(link.href.slice(1))}>{link.text}</a>)}</nav>
        <div className="p-header-actions">
          {sections.booking && <LinkButton variant="secondary" href="#booking" onClick={() => bookNow()}>{copy.book}</LinkButton>}
          <Button className="p-menu-button" variant="ghost" aria-label="Открыть меню" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={24}/></Button>
        </div>
      </div>
    </header>
    <main id="main">
      <section className="p-hero p-wrap" aria-labelledby="hero-title">
        <div className="p-hero-inner">
          <div className="p-hero-studio" aria-hidden="true"/>
          <img className="p-hero-image" src={assetPath(car)} srcSet={assetPath(smallCar) + ' 740w, ' + assetPath(car) + ' 1440w'} sizes="(max-width: 760px) 100vw, 1180px"
            width={1440} height={480} fetchPriority="high" alt={studio.hero.imageAlt}/>
          <RibbedGlassFilter id="product-ribbed-glass" />
          <div className="p-hero-refraction" aria-hidden="true">
            <div className="p-hero-refracted-scene">
              <div className="p-hero-studio" />
              <img className="p-hero-image" src={assetPath(car)} srcSet={assetPath(smallCar) + ' 740w, ' + assetPath(car) + ' 1440w'}
                sizes="(max-width: 760px) 100vw, 1180px" width={1440} height={480} alt="" decoding="async" />
            </div>
          </div>
          <div className="p-hero-glass" aria-hidden="true"/>
          <div className="p-hero-copy">
            <h1 id="hero-title">{studio.hero.title}</h1>
            <p>{studio.hero.description}</p>
            <div className="p-button-group">
              {sections.booking && <a className="p-button p-primary p-magnetic" data-magnetic href="#booking" onClick={() => bookNow()}>{copy.book}</a>}
              {sections.calculator && <LinkButton variant="secondary" href="#calculator">{copy.estimate}</LinkButton>}
            </div>
          </div>
          <a className="p-hero-down" href="#services" aria-label="К услугам"><ChevronDown size={20}/></a>
        </div>
        <ul className="p-trust" aria-label="О студии">
          {studio.hero.trust.map(item => <li key={item}><Check size={17} aria-hidden="true"/>{item}</li>)}
          {sections.reviews && content.ratings.map(item => <li key={item.name}><a href={item.url}>{item.name} · {item.value}</a></li>)}
        </ul>
      </section>
      <div className="p-wrap">
        <section className="p-section" id="services" aria-labelledby="services-title">
          <SectionHead title={copy.services} id="services-title" description={copy.description} />
          <div className="p-services p-snap">
            {services.map((item,index) => <article className={'p-service p-card' + (index === 0 ? ' p-featured' : '')} key={item.id}>
              <Photo id={item.image} alt="" />
              <div className="p-service-content">
                <div className="p-service-meta"><Badge>{item.durationLabel}</Badge><strong>от {money(item.priceRub)}</strong></div>
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                <p className="p-service-fit">{item.fit}</p>
                {sections.booking && <LinkButton variant="secondary" href="#booking" label={'Выбрать · ' + item.name} onClick={() => bookNow({serviceId:item.id,classId:selection.classId})}>Выбрать</LinkButton>}
              </div>
            </article>)}
          </div>
        </section>
        {sections.comparison && <div id="comparison"><Deferred className="p-defer-comparison" ready={jump === 'comparison'}><Comparison /></Deferred></div>}
        {sections.calculator && <Calculator onChoose={bookNow}/>}
        {hasProof && <div id="proof-root"><Deferred className="p-defer-proof" ready={['portfolio','faq'].includes(jump)}><Proof /></Deferred></div>}
        {sections.booking && <div id="booking"><Deferred className="p-defer-booking" ready={jump === 'booking'}>
          <Booking key={bookingKey} selection={selection} onSelection={setSelection}
            channels={actions.some(item => item.href) ? <div className="p-channel-links" aria-label="Другие способы связи">{channelActions(false)}</div> : null}/>
        </Deferred></div>}
        <div id="location"><Deferred className="p-defer-location" ready={jump === 'location'}><Location /></Deferred></div>
      </div>
    </main>
    <footer className="p-wrap p-footer">
      <div><a className="p-brand" href="#top"><span>{studio.name}<small>{studio.descriptor}</small></span></a><address>{address}<br/>{hours}
        {phone && <><br/><a href={'tel:' + phone.replace(/[^+\d]/g,'')} onClick={() => goal('phone_click')}>{phone}</a></>}
      </address>
        <div className="p-footer-links">
          {whatsapp && <a href={whatsapp}>WhatsApp</a>}{telegram && <a href={telegram}>Telegram</a>}
          {theme.isDemo && <a href="?cabinet">Демо кабинета</a>}
          {theme.copy.privacyUrl && <a href={theme.copy.privacyUrl}>{theme.copy.privacy}</a>}
          {theme.metrikaId > 0 && !consent && <Button variant="ghost" onClick={() => {enableAnalytics();setConsent(analyticsEnabled())}}>Разрешить аналитику</Button>}
        </div>
      </div>
      <FooterDotCar />
    </footer>
    <nav className="p-mobile-bar" aria-label="Связь и запись">
      {channelActions(true)}
      {sections.booking && <a className="p-mobile-action p-mobile-book" href="#booking" onClick={() => bookNow()}><CalendarDays size={20} aria-hidden="true"/>Записаться</a>}
    </nav>
    <Dialog open={menu} onClose={() => setMenu(false)} drawer title="Меню">
      <nav className="p-drawer-links" aria-label="Мобильное меню">
        {links.map(link => <a key={link.href} href={link.href} onClick={() => {setMenu(false);setJump(link.href.slice(1))}}>{link.text}</a>)}
      </nav>
      {sections.booking && <LinkButton href="#booking" onClick={() => {setMenu(false);bookNow()}}>{copy.book}</LinkButton>}
    </Dialog>
    <Dialog open={Boolean(contact)} onClose={() => setContact('')} title={contact || 'Связь со студией'}>
      <p>В демо контактный канал не подключён.</p>
      {sections.booking && <LinkButton href="#booking" onClick={() => {setContact('');bookNow()}}>Попробовать запись</LinkButton>}
    </Dialog>
  </div>
}
