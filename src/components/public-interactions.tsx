'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CalendarDays, Check, Clock3, Link2, Send, Sparkles, X } from 'lucide-react'
import { CalendarDays as BookingIcon, House as HomeIcon, LayoutGrid as ServicesIcon, MessageCircle as ChatIcon, X as CloseChatIcon } from 'lucide'
import { MorphIcon } from 'morphicons/react'
import { VisitNotifications } from './visit-notifications'
import { BookingCalendar, BookingRail } from './booking-options'
import { Button, Card, Field, Input } from './ui/control'
import { dateLabel, message, price, ru } from '@/lib/ru'
import { displaySlots, type TimeChoice, type TimeChoices } from '@/lib/schedule'

type Service = { id: string; name: string; durationMin: number; priceRub: number; fullDay?:boolean }
type Choice = TimeChoice & { serviceId: string }
type RecordData = { service: string; startsAt: string; timezone: string; status: keyof typeof ru.status }
type ChatAnswer = { text: string; choices?: Choice[] }

export type StudioRequest = <T>(slug: string, operation: string, body: unknown, signal?: AbortSignal) => Promise<T>

async function serverRequest<T>(slug: string, operation: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/public/' + slug + '/' + operation, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
  })
  const value = await response.json()
  if (!response.ok) throw new Error(value.error)
  return value
}

export function Reveal({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          target.classList.remove('before-reveal')
          observer.unobserve(target)
        }
      })
    }, { threshold: 0.06 })
    const sections = Array.from(document.querySelectorAll('[data-reveal]'))
      .filter((section) => section.getBoundingClientRect().top > innerHeight + 20)
    sections.forEach((section) => {
      section.classList.add('before-reveal')
      observer.observe(section)
    })
    return () => { observer.disconnect(); sections.forEach((item) => item.classList.remove('before-reveal')) }
  }, [])
  return children
}

export function PublicInteractions({ slug, services, timezone, today, lastDay, enabled, request = serverRequest, demo = false, pushPublicKey }: {
  slug: string; services: Service[]; timezone: string; today: string; lastDay: string; enabled: boolean; request?: StudioRequest; demo?: boolean; pushPublicKey?:string;
}) {
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(today)
  const [selected, setSelected] = useState('')
  const [hold, setHold] = useState<string>()
  const [slotResult, setSlotResult] = useState<{ key: string; slots: TimeChoice[]; error?: string }>()
  const [reload, setReload] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [access, setAccess] = useState('')
  const [record, setRecord] = useState<RecordData>()
  const [recordError, setRecordError] = useState('')
  const [copied, setCopied] = useState(false)
  const [clearStatus, setClearStatus] = useState(false)
  const [nav, setNav] = useState('home')
  const [chat, setChat] = useState(false)
  const chatToggle = useRef<HTMLButtonElement>(null)
  const chatPanel = useRef<HTMLElement>(null)
  const [question, setQuestion] = useState('')
  const [answers, setAnswers] = useState<{ question: string; answer: ChatAnswer }[]>([])
  const [asking, setAsking] = useState(false)
  const [chatError, setChatError] = useState('')
  const [online, setOnline] = useState(true)
  const service = services.find((item) => item.id === serviceId)
  const slotKey = [serviceId, date, hold, reload].join('|')
  const slots = slotResult?.key === slotKey ? slotResult.slots : []
  const activeAccess = access
  const storageKey = 'studio-record:' + slug

  useEffect(() => {
    function syncOnline() { setOnline(navigator.onLine) }
    function syncHash() {
      const fragment = location.hash.slice(1)
      if (fragment.startsWith('record=')) {
        const value = fragment.slice(7)
        if (/^[A-Za-z0-9_-]{43}$/.test(value)) {
          try { localStorage.setItem(storageKey, value) } catch { }
          setAccess(value)
          history.replaceState(null, '', '#my-booking')
          document.getElementById('my-booking')?.scrollIntoView()
        }
      } else {
        try {
          const saved = localStorage.getItem(storageKey)
          if (saved) setAccess(saved)
        } catch { }
      }
      setNav(fragment.startsWith('record=') || fragment === 'my-booking' ? 'my-booking'
        : fragment === 'services' ? 'services' : 'home')
    }
    function selectFromCard(event: Event) {
      const element = (event.target as Element).closest<HTMLElement>('[data-service]')
      if (element?.dataset.service) {
        setServiceId(element.dataset.service)
        setSelected('')
        setHold(undefined)
        setBookingError('')
      }
    }
    syncOnline()
    syncHash()
    window.addEventListener('online', syncOnline)
    window.addEventListener('offline', syncOnline)
    window.addEventListener('hashchange', syncHash)
    document.addEventListener('click', selectFromCard)
    return () => {
      window.removeEventListener('online', syncOnline)
      window.removeEventListener('offline', syncOnline)
      window.removeEventListener('hashchange', syncHash)
      document.removeEventListener('click', selectFromCard)
    }
  }, [storageKey])

  useEffect(() => {
    if (!serviceId || !date || !online) return
    const controller = new AbortController()
    request<TimeChoices>(slug, 'slots', { serviceId, date, hold }, controller.signal)
      .then(schedule => {
        if (!controller.signal.aborted) setSlotResult({ key: slotKey, slots: displaySlots(schedule) })
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setSlotResult({ key: slotKey, slots: [], error: message(error.message) })
      })
    return () => controller.abort()
  }, [date, hold, online, request, serviceId, slotKey, slug])

  useEffect(() => {
    if (!activeAccess || !online) return
    const controller = new AbortController()
    request<RecordData>(slug, 'record', { access: activeAccess }, controller.signal).then(setRecord)
      .catch((error: Error) => { if (!controller.signal.aborted) setRecordError(message(error.message)) })
    return () => controller.abort()
  }, [activeAccess, online, request, slug])

  const closeChat = useCallback(() => {
    setChat(false)
    chatToggle.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!chat) return
    chatPanel.current?.focus({ preventScroll: true })
    function dismissChat(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) closeChat()
    }
    window.addEventListener('keydown', dismissChat)
    return () => window.removeEventListener('keydown', dismissChat)
  }, [chat, closeChat])

  function resetChoice() {
    setSelected('')
    setHold(undefined)
    setBookingError('')
  }

  function scrollToSection(section: 'booking' | 'my-booking') {
    window.history.pushState(null, '', '#' + section)
    setNav(section === 'booking' ? 'home' : section)
    document.getElementById(section)?.scrollIntoView()
  }

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!online || submitting || !selected) return
    const form = new FormData(event.currentTarget)
    setSubmitting(true)
    setBookingError('')
    try {
      const result = await request<{ access: string; startsAt: string; status: RecordData['status'] }>(slug, 'booking', {
        serviceId, startsAt: selected, hold, name: form.get('name'), phone: form.get('phone'), consent: form.has('consent'),
      })
      try { localStorage.setItem(storageKey, result.access) } catch { }
      setAccess(result.access)
      setRecord({ service: service?.name ?? '', timezone, startsAt: result.startsAt, status: result.status })
      setRecordError('')
      setClearStatus(false)
      setCopied(false)
      resetChoice()
      setReload((count) => count + 1)
      scrollToSection('my-booking')
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      if (code === 'slotTaken') {
        resetChoice()
        setReload((count) => count + 1)
      }
      setBookingError(message(code))
    } finally { setSubmitting(false) }
  }

  async function ask(value: string) {
    if (!online || asking || !value.trim()) return
    setAsking(true)
    setChatError('')
    try {
      const answer = await request<ChatAnswer>(slug, 'assistant', { question: value, serviceId: serviceId || undefined })
      setAnswers((previous) => [...previous.slice(-5), { question: value, answer }])
      setQuestion('')
    } catch (error) {
      setChatError(message(error instanceof Error ? error.message : ''))
    } finally { setAsking(false) }
  }

  async function pick(choice: Choice) {
    if (asking || !online) return
    setAsking(true)
    setChatError('')
    try {
      const result = await request<{ access: string }>(slug, 'hold', choice)
      setServiceId(choice.serviceId)
      setDate(new Intl.DateTimeFormat('en-CA', { timeZone: timezone, dateStyle: 'short' }).format(new Date(choice.startsAt)))
      setHold(result.access)
      setSelected(choice.startsAt)
      setBookingError('')
      setChat(false)
      scrollToSection('booking')
    } catch (error) {
      setChatError(message(error instanceof Error ? error.message : ''))
    } finally { setAsking(false) }
  }

  async function copyRecord() {
    const link = new URL(location.pathname, location.origin)
    link.hash = 'record=' + activeAccess
    try {
      await navigator.clipboard.writeText(link.href)
      setCopied(true)
    } catch { window.prompt(ru.saveLink, link.href) }
  }

  async function deleteData() {
    if (!online || !window.confirm(ru.clearConfirm)) return
    try {
      setRecord(await request<RecordData>(slug, 'record', { access: activeAccess, deleteData: true }))
      setClearStatus(true)
      setRecordError('')
    } catch (error) { setRecordError(message(error instanceof Error ? error.message : '')) }
  }

  return <>
    {enabled ? <section id="booking" className="section" data-reveal>
      <h2>{ru.booking}</h2><p className="muted section-intro">{demo ? ru.pages.notice : ru.bookingIntro}</p>
      <Card className="booking-card">
        <noscript><p>{ru.noJs}</p></noscript>
        {!online && <p role="status" className="notice">{ru.offlineInfo}</p>}
        <form className="form" onSubmit={book}>
          <BookingRail label={ru.chooseService} className="booking-services">
            {services.map((item) => <button key={item.id} type="button" className="booking-service"
              aria-pressed={serviceId === item.id} onClick={() => { setServiceId(item.id); resetChoice() }}>
              <span className="booking-service-name">{item.name}</span>
              <span className="booking-service-details"><strong>{price(item.priceRub)}</strong><span>{item.fullDay ? '1 день' : item.durationMin + ' ' + ru.minutes}</span></span>
            </button>)}
          </BookingRail>
          <div className="booking-schedule">
            <BookingCalendar date={date} today={today} lastDay={lastDay} onChange={(value) => { setDate(value); resetChoice() }} />
            <div className="booking-time">
              <BookingRail label={ru.chooseTime} className="slots">
                {!serviceId ? <p className="muted">{ru.bookingUi.pickServiceFirst}</p>
                  : !online ? <p className="muted">{ru.offlineInfo}</p>
                  : slotResult?.key !== slotKey ? <p className="muted" role="status">{ru.loading}</p>
                  : slotResult.error ? <p role="alert">{slotResult.error}</p>
                  : slots.length === 0 ? <p className="muted">{ru.noSlots}</p>
                  : slots.map((slot) => <Button key={slot.startsAt} type="button" variant={selected === slot.startsAt ? 'primary' : 'outline'}
                    disabled={slot.available === false} aria-label={slot.available === false ? slot.label + ' — занято' : undefined}
                    aria-pressed={selected === slot.startsAt && slot.available !== false} onClick={() => { if (hold && selected !== slot.startsAt) setHold(undefined); setSelected(slot.startsAt) }}>
                    {slot.label}
                  </Button>)}
              </BookingRail>
              {slotResult?.key === slotKey && slots.length > 0 && slots.every(slot => slot.available === false) && <p className="muted">{ru.noSlots}</p>}
              {service?.fullDay && <p className="muted">Выберите удобное время приезда. Бокс резервируется на весь рабочий день.</p>}
              {hold && <p className="muted">{ru.hold}</p>}
              {service && selected && <p className="booking-selection" role="status">{service.name} · {dateLabel(selected, timezone)}</p>}
            </div>
          </div>
          {!demo && <div className="form-grid">
            <Field label={ru.name}><Input name="name" autoComplete="name" required minLength={2} maxLength={100} /></Field>
            <Field label={ru.phone}><Input name="phone" type="tel" autoComplete="tel" placeholder="+7 900 000-00-00" required maxLength={30} /></Field>
          </div>}
          {!demo && <div className="consent"><label><input name="consent" type="checkbox" required /><span>{ru.consent}</span></label> <a href="/privacy">{ru.policy}</a></div>}
          {bookingError && <p className="error" role="alert">{bookingError}</p>}
          <Button type="submit" disabled={!selected || !online || submitting}><CalendarDays size={18} aria-hidden="true" />{submitting ? ru.sending : ru.submit}</Button>
        </form>
      </Card>
    </section> : <p className="notice" role="status">{ru.unavailable}</p>}
    <section id="my-booking" className="section record-section">
      <h2>{ru.myBooking}</h2>
      <Card className="record-card">
        {record ? <>
          <div className="record-title"><Check size={20} aria-hidden="true" /> <strong>{demo ? ru.pages.record : ru.status[record.status]}</strong></div>
          <p>{record.service} · {dateLabel(record.startsAt, record.timezone)}</p>
          {demo ? <p className="muted">{ru.pages.notice}</p> : <>
          <p className="muted">{ru.saveLink}</p>
          {pushPublicKey && activeAccess && record.status === 'PENDING' &&
            <VisitNotifications slug={slug} access={activeAccess} publicKey={pushPublicKey}/>}
          <div className="row"><Button type="button" variant="outline" onClick={copyRecord}><Link2 size={17} aria-hidden="true" />{copied ? ru.copied : ru.privateLink}</Button>
            {!clearStatus && <Button type="button" variant="quiet" onClick={deleteData} disabled={!online}>{ru.clearData}</Button>}</div>
          {clearStatus && <p role="status">{ru.cleared}</p>}
          </>}
        </> : <p className="muted">{activeAccess && online && !recordError ? ru.loading : ru.myEmpty}</p>}
        {recordError && <p className="error" role="alert">{recordError}</p>}
      </Card>
    </section>
    <nav className={'bottom-nav glass' + (enabled ? ' with-chat' : '')} aria-label={ru.navigation}>
      {([{ id: 'home', title: ru.home, icon: HomeIcon }, { id: 'services', title: ru.services, icon: ServicesIcon },
        { id: 'my-booking', title: ru.myBooking, icon: BookingIcon }]).map(({ id, title, icon }) =>
        <a key={id} href={'#' + id} className={!chat && nav === id ? 'selected' : ''}
          aria-label={title} aria-current={nav === id ? 'page' : undefined} onClick={() => setChat(false)}>
          <MorphIcon icon={icon} size={24} strokeWidth={1.65} reducedMotion="user" />
        </a>)}
      {enabled && <button type="button" ref={chatToggle} className={chat ? 'selected' : ''}
        aria-label={ru.assistant} aria-expanded={chat} aria-controls={chat ? 'studio-chat' : undefined}
        onClick={() => chat ? closeChat() : setChat(true)}>
        <MorphIcon icon={chat ? CloseChatIcon : ChatIcon} size={24} strokeWidth={1.65} reducedMotion="user" />
      </button>}
    </nav>
    {enabled && chat && <section id="studio-chat" ref={chatPanel} className="chat-panel card glass"
      aria-label={ru.assistant} tabIndex={-1}>
      <div className="chat-heading"><strong><Sparkles size={20} aria-hidden="true" />{ru.assistant}</strong>
        <Button type="button" variant="quiet" aria-label={ru.close} onClick={closeChat}><X size={20} aria-hidden="true" /></Button></div>
      <div className="chat-log" aria-live="polite">
        <p>{ru.assistantHint}</p>
        <p className="muted">{demo ? ru.pages.notice : ru.assistantPrivacy}</p>
        {answers.map((item, index) => <div key={index} className="chat-pair">
          <p className="chat-question">{item.question}</p><p className="chat-reply">{item.answer.text}</p>
          {item.answer.choices?.map((choice) => <Button key={choice.startsAt} type="button" variant="outline" disabled={asking} onClick={() => pick(choice)}>
            <Clock3 size={15} aria-hidden="true" />{choice.label}
          </Button>)}
        </div>)}
        {chatError && <p className="error" role="alert">{chatError}</p>}
      </div>
      <div className="row chat-shortcuts">
        {[ru.nearest, ru.prices].map((item) => <Button key={item} type="button" variant="outline" disabled={asking || !online} onClick={() => ask(item)}>{item}</Button>)}
      </div>
      <form className="row chat-form" onSubmit={(event) => { event.preventDefault(); void ask(question) }}>
        <Input aria-label={ru.assistantAsk} placeholder={ru.assistantAsk} maxLength={350} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <Button type="submit" aria-label={ru.send} disabled={asking || !online || !question.trim()}><Send size={19} aria-hidden="true" /></Button>
      </form>
    </section>}
  </>
}
