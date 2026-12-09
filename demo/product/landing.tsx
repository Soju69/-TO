import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Clock3, MapPin, Phone } from 'lucide-react'
import { CalendarDays, House, LayoutGrid, MessageCircle } from 'lucide'
import { MorphIcon } from 'morphicons/react'
import car from '../../public/detailing/contour-reflection.webp?url'
import smallCar from '../../public/detailing/contour-reflection-small.webp?url'
import film from '../../public/detailing/ppf.webp?url'
import smallFilm from '../../public/detailing/ppf-small.webp?url'
import { theme } from '../../theme.config'
import { analyticsEnabled, enableAnalytics, goal } from './analytics'
import { assetPath, Photo } from './media'
import { Badge, Button, Dialog, LinkButton, MetalAction, SectionHead, classes, money, type Selection } from './ui'
import { Reviews } from './reviews'
import { Mosaic } from './mosaic'
import { VisitCard, useLatestVisit } from './visit-card'

const Aurora = lazy(() => import('@/components/ui/aurora'))
const Consultation = lazy(() => import('./consultation'))
const Booking = lazy(() => import('./booking'))
const Process = lazy(() => import('./details').then(module => ({default: module.Process})))
const Comparison = lazy(() => import('./details').then(module => ({default: module.Comparison})))
const Calculator = lazy(() => import('./details').then(module => ({default: module.Calculator})))
const Proof = lazy(() => import('./details').then(module => ({default: module.PartnersAndProof})))
const auroraColors = ['#00ffa9','#c9ccd1','#00ffa9']
const { content, copy, sections } = theme
const { studio } = content
function links() { return [
  { id:'top', text:'Главная', icon:House },
  { id:'services', text:copy.services, icon:LayoutGrid },
  ...(sections.booking ? [{id:'booking',text:'Моя запись',icon:CalendarDays}] : []),
  ...(sections.consultation ? [{id:'consultation',text:'AI-чат',icon:MessageCircle}] : []),
] }

function Deferred({ children, className = '', ready = false }: {children: ReactNode; className?: string; ready?: boolean}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || visible) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(item => item.isIntersecting)) {setVisible(true);observer.disconnect()}
    }, {rootMargin:'540px'})
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])
  return <div ref={ref} className={className}><Suspense fallback={<div className="p-load" role="status">Загрузка…</div>}>
    {visible || ready ? children : <div className="p-section-placeholder" aria-hidden="true"/>}
  </Suspense></div>
}

function Catalog({ onChoose }: {onChoose: (id: string) => void}) {
  const drag = useRef<{id:number; x:number; y:number; scroll:number; moved:boolean}>(null)
  const suppressClick = useRef(false)

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false
    if (event.pointerType !== 'mouse' || event.button !== 0 ||
        event.currentTarget.scrollWidth <= event.currentTarget.clientWidth) return
    drag.current = {id:event.pointerId,x:event.clientX,y:event.clientY,scroll:event.currentTarget.scrollLeft,moved:false}
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const distance = event.clientX - current.x
    if (!current.moved) {
      if (Math.abs(distance) < Math.max(6,Math.abs(event.clientY - current.y))) return
      current.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.dragging = 'true'
    }
    event.currentTarget.scrollLeft = current.scroll - distance
    event.preventDefault()
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    suppressClick.current = drag.current.moved
    drag.current = null
    delete event.currentTarget.dataset.dragging
  }

  return <section className="p-section" id="services" aria-labelledby="services-title">
    <SectionHead title={copy.services} id="services-title"/>
    <div className="p-services" role="region" aria-label="Карусель услуг" tabIndex={0} data-lenis-prevent-horizontal
      onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
      onLostPointerCapture={endDrag} onPointerLeave={event => {
        if (drag.current && !drag.current.moved) endDrag(event)
      }} onDragStart={event => event.preventDefault()}
      onClickCapture={event => {
        if (!suppressClick.current || event.detail === 0) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}>
      {content.services.map(item => <article className="p-service p-card" key={item.id}>
        <div className="p-service-image"><Photo id={item.image} alt="" customUrl={item.photoUrl}/><span aria-hidden="true"/></div>
        <div className="p-service-content">
          <h3>{item.name}</h3>
          <p>{item.description}</p>
          {item.group && !theme.showCarClass && <div className="p-service-meta"><Badge>{item.group}</Badge></div>}
          {item.durationLabel && <div className="p-service-meta"><Badge><Clock3 size={15} aria-hidden="true"/>{item.durationLabel}</Badge></div>}
          <div className="p-service-action">
            <strong>{item.fixedPrice ? '' : 'от '}{money(item.priceRub)}</strong>
            {sections.booking && <LinkButton variant="secondary" href="#booking" label={'Выбрать · ' + item.name} onClick={() => onChoose(item.id)}>Выбрать</LinkButton>}
            {theme.contactOnly && telegramLink() && <LinkButton variant="secondary" href={telegramLink()} label={'Записаться в Telegram · ' + item.name}>Записаться</LinkButton>}
          </div>
        </div>
      </article>)}
    </div>
  </section>
}

function telegramLink() {return studio.contacts.telegram}

function Footer() {
  const {phone,address,mapUrl,weekdays,weekends,telegram,whatsapp,max} = studio.contacts
  const sameHours = weekdays.opens === weekends.opens && weekdays.closes === weekends.closes
  const socials = [{label:'Telegram',url:telegram},{label:'WhatsApp',url:whatsapp},{label:'MAX',url:max}]
  const [consent, setConsent] = useState(analyticsEnabled)
  return <footer className="p-wrap p-footer" id="location" aria-label="Контакты студии">
    <div className="p-footer-content">
      <div>
        <a className="p-brand" href="#top"><span>{studio.name}<small>{studio.descriptor}</small></span></a>
        <address>
          {phone ? <a href={'tel:' + phone.replace(/[^+\d]/g,'')} onClick={() => goal('phone_click')}><Phone size={17} aria-hidden="true"/>{phone}</a>
            : theme.isDemo && !theme.contactOnly && <span><Phone size={17} aria-hidden="true"/>Телефон не подключён</span>}
          {mapUrl && sections.map ? <a href={theme.addressUrl || mapUrl}><MapPin size={17} aria-hidden="true"/>{address}</a>
            : <span><MapPin size={17} aria-hidden="true"/>{address}</span>}
        </address>
        <div className="p-footer-links">
          {socials.map(({label,url}) => url ? <a key={label} href={url}>{label}</a> : theme.isDemo && !theme.contactOnly ? <span key={label}>{label}</span> : null)}
          {theme.galleryUrl && <a href={theme.galleryUrl}>Фото студии</a>}
          {theme.addressUrl && <a href={mapUrl}>{studio.name} на Яндекс Картах</a>}
        </div>
      </div>
      <div className="p-footer-hours">
        <h2>Часы работы</h2>
        {theme.contactOnly ? <p>Уточните расписание <a href={mapUrl}>в Яндекс Картах</a> или по телефону.</p> : <dl>{theme.liveHours ? theme.liveHours.map(item => <div key={item.weekday}>
          <dt>{['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'][item.weekday - 1]}</dt>
          <dd>{item.opens}–{item.closes}</dd></div>) : sameHours ? <div><dt>Ежедневно</dt><dd>{weekdays.opens}–{weekdays.closes}</dd></div> : <><div><dt>Будни</dt><dd>{weekdays.opens}–{weekdays.closes}</dd></div>
          <div><dt>Выходные</dt><dd>{weekends.opens}–{weekends.closes}</dd></div></>}</dl>}
        <div className="p-footer-links">
          {!theme.contactOnly && (theme.isDemo ? <a href="?cabinet">Кабинет</a> : <a href="/login">Кабинет</a>)}
          {theme.copy.privacyUrl && <a href={theme.copy.privacyUrl}>{theme.copy.privacy}</a>}
          {theme.metrikaId > 0 && !consent && <Button variant="ghost" onClick={() => {enableAnalytics();setConsent(analyticsEnabled())}}>Разрешить аналитику</Button>}
        </div>
      </div>
    </div>
    <Mosaic variant="footer"/>
  </footer>
}

export default function Landing() {
  const [active, setActive] = useState('top')
  const [showAurora, setShowAurora] = useState(false)
  const [showVisit, setShowVisit] = useState(false)
  const [suggestedTime, setSuggestedTime] = useState<string>()
  const [jump, setJump] = useState('')
  const [bookingKey, setBookingKey] = useState(0)
  const [selection, setSelection] = useState<Selection>({serviceId:'',classId:theme.showCarClass ? classes[0]?.id ?? '' : ''})
  const {visit,saveVisit} = useLatestVisit()
  const [navigation] = useState(links)
  const hasProof = sections.portfolio || sections.guarantees || sections.faq
    || sections.reviews && (content.reviews.length > 0 || content.ratings.length > 0)

  useEffect(() => {
    const sync = () => {
      const id = location.hash.slice(1) || 'top'
      setJump(id)
      if (navigation.some(link => link.id === id)) setActive(id)
    }
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => setShowAurora(!preference.matches && typeof WebGL2RenderingContext !== 'undefined')
    const animationTimer = window.setTimeout(syncMotion,350)
    preference.addEventListener('change',syncMotion)
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (window.scrollY < 120) {setActive('top');return}
        const nearest = navigation.map(({id}) => ({
          id, top:document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
        })).filter(item => item.top <= 90).sort((a,b) => b.top - a.top)[0]
        if (nearest) setActive(nearest.id)
      })
    }
    window.addEventListener('scroll',onScroll,{passive:true})
    window.addEventListener('hashchange',sync)
    if (location.hash) {
      sync()
      const initial = document.getElementById(location.hash.slice(1))
      requestAnimationFrame(() => initial?.scrollIntoView({behavior:'instant'}))
    }
    let dispose: (() => void) | undefined
    let cancelled = false
    const timer = window.setTimeout(() => {
      void import('./motion').then(module => {if (!cancelled) dispose = module.setupMotion()})
      if (analyticsEnabled()) enableAnalytics()
    },850)
    return () => {
      cancelled = true
      clearTimeout(timer)
      clearTimeout(animationTimer)
      cancelAnimationFrame(frame)
      preference.removeEventListener('change',syncMotion)
      window.removeEventListener('hashchange',sync)
      window.removeEventListener('scroll',onScroll)
      dispose?.()
    }
  },[navigation])

  const filmHero = theme.profileHero === 'ppf'
  const heroPhoto = filmHero ? film : car
  const heroSmall = filmHero ? smallFilm : smallCar

  function mark(id: string) {setJump(id);setActive(id)}

  function chooseBooking(serviceId?: string, startsAt?: string, classId?: string) {
    mark('booking')
    if (serviceId) {
      setSelection(current => ({serviceId,classId:classId ?? current.classId}))
      setSuggestedTime(startsAt)
      setBookingKey(value => value + 1)
    }
  }

  function openBooking(serviceId?: string, startsAt?: string) {
    chooseBooking(serviceId,startsAt)
    if (location.hash === '#booking') document.getElementById('booking')?.scrollIntoView()
    else location.hash = 'booking'
  }

  return <div className={'p-site' + (theme.scheme === 'dark' ? ' dark' : '')} id="top">
    <a className="p-skip" href="#main">К содержанию</a>
    <main id="main">
      <section className="p-hero p-wrap" aria-labelledby="hero-title">
        <div className="p-hero-inner" data-photo={filmHero ? 'film' : undefined}>
          <div className="p-hero-studio" aria-hidden="true"/>
          <div className="p-hero-photo">
            <img className="p-hero-image" src={theme.liveHeroUrl || assetPath(heroPhoto)}
              srcSet={theme.liveHeroUrl ? undefined : assetPath(heroSmall) + (filmHero ? ' 480w, ' : ' 740w, ') + assetPath(heroPhoto) + (filmHero ? ' 960w' : ' 1330w')}
              sizes={filmHero ? '950px' : '(max-width: 760px) 100vw, 950px'} width={filmHero ? 960 : 1330} height={filmHero ? 426 : 1182}
              fetchPriority="high" alt={filmHero ? 'Мастер наносит защитную плёнку на переднее крыло автомобиля' : studio.hero.imageAlt}/>
          </div>
          <div className="p-hero-aurora" aria-hidden="true">
            {showAurora && <Suspense fallback={null}><Aurora colorStops={auroraColors}
              amplitude={0.45} blend={0.65} height={0.23} speed={0.7} glow={0.6}
              scale={1.6} opacity={0.9} mouseInteraction={false} intro={false} dpr={1} /></Suspense>}
          </div>
          <div className="p-hero-copy">
            <div><h1 id="hero-title">{theme.contactOnly ? studio.hero.title : studio.name}</h1><p>{studio.hero.description}</p></div>
            {sections.booking && <MetalAction className="p-hero-cta" onClick={() => openBooking()}>{copy.book}</MetalAction>}
            {theme.contactOnly && <LinkButton className="p-hero-cta" href={telegramLink()}>Записаться в Telegram</LinkButton>}
          </div>
        </div>
      </section>
      {visit && sections.booking && <div className="p-wrap p-visit-banner"><VisitCard visit={visit}/></div>}
      <div className="p-wrap">
        <Catalog onChoose={chooseBooking}/>
        {sections.comparison && <Deferred className="p-defer-comparison"><Comparison/></Deferred>}
        {sections.calculator && <Deferred><Calculator onChoose={choice => chooseBooking(choice.serviceId,undefined,choice.classId)}/></Deferred>}
        {sections.process && <Deferred className="p-defer-process"><Process/></Deferred>}
        {theme.contactOnly ? <Reviews/> : hasProof && <Deferred className="p-defer-proof"><Proof/></Deferred>}
        {sections.consultation && <div id="consultation"><Deferred className="p-defer-consultation" ready={jump === 'consultation'}>
          <Consultation onBooked={saveVisit}/>
        </Deferred></div>}
        {sections.booking && <div id="booking"><Deferred className="p-defer-booking" ready={jump === 'booking'}>
          <Booking key={bookingKey} selection={selection} onSelection={setSelection} suggestedTime={suggestedTime} onBooked={saveVisit}/>
        </Deferred></div>}
      </div>
    </main>
    <Footer/>
    <nav className="p-dock" aria-label="Основное меню">
      {navigation.map(({id,text,icon}) => {
        const glyph = <MorphIcon icon={icon} size={24} strokeWidth={1.65} reducedMotion="user"/>
        return id === 'booking' ? <button type="button" key={id} aria-label={text} title={text} aria-haspopup="dialog"
          aria-pressed={showVisit} data-active={showVisit || active === id} onClick={() => setShowVisit(true)}>{glyph}</button>
          : <a key={id} href={'#' + id} aria-label={text} title={text} aria-current={active === id && !showVisit ? 'location' : undefined}
            onClick={() => mark(id)}>{glyph}</a>
      })}
    </nav>
    <Dialog open={showVisit} onClose={() => setShowVisit(false)} title="Моя запись">
      {visit ? <VisitCard visit={visit}/> : <p>Пока нет записей. Выберите услугу и удобное время.</p>}
      <Button onClick={() => {setShowVisit(false);openBooking()}}>{visit ? 'Новая запись' : copy.book}</Button>
    </Dialog>
  </div>
}
