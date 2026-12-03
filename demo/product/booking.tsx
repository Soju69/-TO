import { useEffect, useRef, useState, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { DateTime } from 'luxon'
import { z } from 'zod'
import { CalendarDays, Check, ChevronDown, ChevronLeft } from 'lucide-react'
import { BookingCalendar, BookingRail } from '@/components/booking-options'
import { dateLabel } from '@/lib/ru'
import { theme } from '../../theme.config'
import { localNow } from '../local-booking'
import { studio } from '../studio'
import { Badge, Button, Card, MetalAction, SectionHead, Toast, classes, getEstimate, money, services, type Selection } from './ui'
import { goal } from './analytics'
import { request } from './request'
import type { VisitSummary } from './visit-card'

const schema = z.object({
  name: z.string().trim().min(2, 'Введите имя, минимум 2 символа.').max(100, 'Сократите имя до 100 символов.'),
  phone: z.string().regex(/^\+7 \d{3} \d{3}-\d{2}-\d{2}$/, 'Введите 10 цифр номера после +7.'),
  consent: z.boolean().refine(Boolean, 'Подтвердите согласие, чтобы продолжить.'),
})
type Contacts = z.infer<typeof schema>
type Slot = { startsAt: string; label: string }
type SlotState = { key: string; data?: Slot[]; error?: string }
type VisitResult = { access: string; startsAt: string; status: string }
type Success = { start: string; service: string; minutes: number; access: string }
const steps = ['Услуга', 'Дата и время', 'Контакты']

function phoneMask(value: string) {
  let digits = value.replace(/\D/g, '')
  if (value.startsWith('+7') || digits.length > 10 && /^[78]/.test(digits)) digits = digits.slice(1)
  const [area, block, first, last] = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 8), digits.slice(8, 10)]
  return '+7' + (area ? ' ' + area : '') + (block ? ' ' + block : '') + (first ? '-' + first : '') + (last ? '-' + last : '')
}

function downloadCalendar(item: Success) {
  const format = (date: DateTime) => date.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")
  const start = DateTime.fromISO(item.start)
  const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, '\\$&')
  const calendar = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Detailing Studio//Booking//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:' + item.access + '@detailing-calendar','DTSTAMP:' + format(DateTime.utc()),
    'DTSTART:' + format(start),'DTEND:' + format(start.plus({ minutes: item.minutes })),
    'SUMMARY:' + escape((theme.isDemo ? 'Демо · ' : '') + studio.name + ' · ' + item.service),
    'LOCATION:' + escape(studio.address),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
  const url = URL.createObjectURL(new Blob([calendar], {type:'text/calendar;charset=utf-8'}))
  const link = document.createElement('a')
  link.download = 'detailing.ics'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ClassPicker({ value, onChange }: {value: string; onChange: (choice: string) => void}) {
  const dropdown = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  return <div className="p-field">
    <span id="car-class-label">Класс автомобиля</span>
    <details className="p-class-picker" ref={dropdown}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.open = false
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false
          summary.current?.focus()
        }
      }}>
      <summary ref={summary} aria-labelledby="car-class-label car-class-value">
        <span id="car-class-value">{classes.find(item => item.id === value)?.name ?? 'Выбрать класс'}</span><ChevronDown size={18} aria-hidden="true"/>
      </summary>
      <div className="p-class-options" role="group" aria-labelledby="car-class-label">
        {classes.map(item => <button type="button" key={item.id} aria-pressed={item.id === value} onClick={() => {
          onChange(item.id)
          if (dropdown.current) dropdown.current.open = false
          summary.current?.focus()
        }}>{item.name}{item.id === value && <Check size={17} aria-hidden="true"/>}</button>)}
      </div>
    </details>
  </div>
}

export default function Booking({ selection, onSelection, suggestedTime, onBooked }: {
  selection: Selection; onSelection: (next: Selection) => void; suggestedTime?: string; onBooked: (visit: VisitSummary) => void
}) {
  const now = localNow()
  const today = now.toISODate()!
  const [date, setDate] = useState(() => suggestedTime ? DateTime.fromISO(suggestedTime, {zone:studio.timezone}).toISODate() ?? today : today)
  const [step, setStep] = useState(suggestedTime ? 1 : 0)
  const [slot, setSlot] = useState(suggestedTime ?? '')
  const [response, setResponse] = useState<SlotState>()
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState<Success>()
  const [started, setStarted] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const moveFocus = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const successHeading = useRef<HTMLHeadingElement>(null)
  const service = services.find(item => item.id === selection.serviceId)
  const amount = getEstimate(selection)
  const slotKey = [service?.id, date, retry].join(':')
  const result = response?.key === slotKey ? response : undefined
  const form = useForm<Contacts>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: {name:'',phone:'+7',consent:false} })

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync) }
  }, [])

  useEffect(() => {
    if (!service || !step || !online || success) return
    const controller = new AbortController()
    void request<{slots: Slot[]}>('slots', { serviceId: service.id, date }, controller.signal).then(({slots}) => {
      if (!controller.signal.aborted) setResponse({ key: slotKey, data: slots })
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ key: slotKey, error: 'Не удалось загрузить свободное время.' })
    })
    return () => controller.abort()
  }, [service, date, online, retry, slotKey, step, success])

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    if (step === 2) form.setFocus('name')
    else heading.current?.focus({ preventScroll: true })
  }, [step, form])

  useEffect(() => { if (success) successHeading.current?.focus({preventScroll: true}) }, [success])

  function go(next: number) {
    setError('')
    if (!started && next > 0) { goal('booking_start'); setStarted(true) }
    moveFocus.current = true
    setStep(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    void form.handleSubmit(save)(event)
  }

  async function save(data: Contacts) {
    if (!service || !slot || !online) return
    setError('')
    try {
      const visit = await request<VisitResult>('booking', {serviceId: service.id, startsAt: slot, classId: selection.classId, ...data})
      setSuccess({ start: visit.startsAt, service: service.name, minutes: service.durationMin, access: visit.access })
      onBooked({access:visit.access,startsAt:visit.startsAt, status:visit.status, service:service.name,
        carClass:classes.find(item => item.id === selection.classId)?.name,priceRub:amount ?? undefined})
      form.reset()
      goal('booking_success')
    } catch (reason) {
      if (reason instanceof Error && reason.message === 'slotTaken') {
        setSlot('')
        setRetry(value => value + 1)
        go(1)
        setError('Это время уже занято. Пожалуйста, выберите другой слот.')
      } else setError('Не удалось отправить запись. Проверьте подключение и повторите попытку.')
    }
  }

  return <section className="p-section" aria-labelledby="booking-title">
    <SectionHead id="booking-title" title={theme.copy.booking} description="Выберите услугу, время и оставьте контакты." />
    <Card className="p-booking">
      {success ? <div className="p-success">
        <Check size={32} aria-hidden="true" />
        <h3 ref={successHeading} tabIndex={-1}>{theme.isDemo ? 'Тестовая запись сохранена' : 'Запись принята'}</h3>
        <p>{success.service} · {dateLabel(success.start, studio.timezone)}</p>
        <p>{theme.isDemo ? theme.copy.successDemo : theme.copy.nextSteps}</p>
        <Button onClick={() => downloadCalendar(success)}><CalendarDays size={18} />Добавить в календарь</Button>
        <Button variant="ghost" onClick={() => {setSuccess(undefined);setSlot('');setRetry(value => value + 1);go(0)}}>Новая запись</Button>
      </div> : <>
        <ol className="p-progress" aria-label="Шаги записи">{steps.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined}>
          <span>{index < step ? <Check size={14} aria-hidden="true"/> : index + 1}</span> {label}</li>)}</ol>
        <h3 className="p-step-title" ref={heading} tabIndex={-1}>{['Выберите услугу и класс авто','Выберите дату и время','Укажите контакты'][step]}</h3>
        {theme.isDemo && step === 2 && <Toast>{theme.copy.demo}</Toast>}
        {!online && <Toast>Нет подключения. Введённые данные сохранены в форме.</Toast>}
        {step === 0 && <>
          <BookingRail className="p-booking-services" label="Услуга">
            {services.map(item => <Button variant="secondary" key={item.id} aria-pressed={item.id === selection.serviceId}
              onClick={() => { onSelection({...selection,serviceId:item.id}); setSlot('') }}>{item.name}<small>от {money(item.priceRub)}</small></Button>)}
          </BookingRail>
          <ClassPicker value={selection.classId} onChange={classId => onSelection({...selection,classId})}/>
        </>}
        {step === 1 && <div className="p-appointment">
          <BookingCalendar date={date} today={today} lastDay={now.plus({days:30}).toISODate()!} onChange={value => {
            if (value !== date) { setDate(value); setSlot(''); setError('') }
          }} />
          <div className="p-time">
            {slot && result?.data && !result.data.some(item => item.startsAt === slot) && <Toast>Это время уже занято. Выберите другой слот.</Toast>}
            {!online ? <p>Подключитесь к интернету, чтобы увидеть время.</p> : !result ? <Toast>Загружаем свободное время…</Toast> : result.error
              ? <div><p role="alert">{result.error}</p><Button variant="secondary" onClick={() => setRetry(value => value + 1)}>Повторить загрузку</Button></div>
              : result.data?.length ? <BookingRail label="Свободное время" className="p-time-slots">
                {result.data.map(item => <Button variant="secondary" key={item.startsAt} data-time={item.startsAt} aria-pressed={slot === item.startsAt}
                  onClick={() => {setSlot(item.startsAt);setError('')}}>{item.label}</Button>)}
              </BookingRail> : <Toast>На эту дату нет свободного времени. Выберите другой день.</Toast>}
          </div>
        </div>}
        {step === 2 && <form id="p-appointment-form" className="p-contact-form" noValidate onSubmit={submit}>
          <div className="p-contact-fields">
            <label className="p-field"><span>Имя</span><input autoComplete="name" placeholder="Как к вам обращаться" maxLength={100}
              aria-invalid={Boolean(form.formState.errors.name)} aria-describedby={form.formState.errors.name ? 'p-name-error' : undefined} {...form.register('name')} />
              {form.formState.errors.name && <span id="p-name-error" className="p-error">{form.formState.errors.name.message}</span>}
            </label>
            <Controller control={form.control} name="phone" render={({field, fieldState}) => <label className="p-field"><span>Телефон</span>
              <input {...field} type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 999 123-45-67" aria-invalid={Boolean(fieldState.error)}
                aria-describedby={fieldState.error ? 'p-phone-error' : undefined} onChange={event => field.onChange(phoneMask(event.target.value))} />
              {fieldState.error && <span id="p-phone-error" className="p-error">{fieldState.error.message}</span>}
            </label>} />
          </div>
          <label className="p-consent"><input type="checkbox" aria-describedby={form.formState.errors.consent ? 'p-consent-error' : undefined} {...form.register('consent')} />
            <span>Согласен на обработку персональных данных для записи</span>
          </label>
          {theme.copy.privacyUrl && <a className="p-inline-link" href={theme.copy.privacyUrl}>{theme.copy.privacy}</a>}
          {form.formState.errors.consent && <p id="p-consent-error" className="p-error">{form.formState.errors.consent.message}</p>}
        </form>}
        {error && <p className="p-toast p-error" role="alert">{error}</p>}
        <div className="p-booking-end">
          <div className="p-booking-summary">{amount !== null && <Badge>Ориентир от {money(amount)}</Badge>}{slot && <span>{dateLabel(slot, studio.timezone)}</span>}</div>
          <div className="p-button-group">
            {step > 0 && <Button variant="ghost" disabled={form.formState.isSubmitting} onClick={() => go(step - 1)}><ChevronLeft size={18}/>Назад</Button>}
            {step < 2
              ? <MetalAction disabled={step === 0 ? !service : !slot || !result?.data?.some(item => item.startsAt === slot)} onClick={() => go(step + 1)}>Продолжить</MetalAction>
              : <MetalAction type="submit" form="p-appointment-form" disabled={!online || form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Отправляем…' : error ? 'Повторить отправку' : 'Подтвердить запись'}
              </MetalAction>}
          </div>
        </div>
      </>}
    </Card>
  </section>
}
