import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { DateTime } from 'luxon'
import { z } from 'zod'
import { CalendarDays, Check, ChevronLeft } from 'lucide-react'
import { VisitNotifications } from '@/components/visit-notifications'
import { BookingCalendar, BookingRail } from '@/components/booking-options'
import { dateLabel } from '@/lib/ru'
import { displaySlots, type TimeChoice, type TimeChoices } from '@/lib/schedule'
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
type SlotState = { key: string; data?: TimeChoice[]; error?: string }
type VisitResult = { access: string; startsAt: string; endsAt?:string; status: string; carClass?: string; priceRub?: number; fixedPrice?: boolean }
type Success = { start: string; service: string; minutes: number; access: string; status:string }
const steps = ['Услуга', 'Дата и время', 'Контакты']
const servicePages = Array.from({length:Math.ceil(services.length / 9)},(_,index) => services.slice(index * 9,index * 9 + 9))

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
    'SUMMARY:' + escape(studio.name + ' · ' + item.service),
    'LOCATION:' + escape(studio.address),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
  const url = URL.createObjectURL(new Blob([calendar], {type:'text/calendar;charset=utf-8'}))
  const link = document.createElement('a')
  link.download = 'detailing.ics'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ClassPicker({ value, onChange }: {value: string; onChange: (choice: string) => void}) {
  const group = useId()
  return <fieldset className="p-body-types">
    <legend>Класс автомобиля</legend>
    <div>
      {classes.map(item => <label key={item.id}>
        <input type="radio" name={group} value={item.id} checked={value === item.id} onChange={() => onChange(item.id)}/>
        <span>{item.name}</span>
      </label>)}
    </div>
  </fieldset>
}

export default function Booking({ selection, onSelection, suggestedTime, onBooked, inChat = false }: {
  selection: Selection; onSelection: (next: Selection) => void; suggestedTime?: string; inChat?: boolean; onBooked: (visit: VisitSummary) => void
}) {
  const uid = useId()
  const formId = uid + '-appointment'
  const titleId = uid + '-booking'
  const errors = {name:uid + '-name',phone:uid + '-phone',consent:uid + '-consent'}
  const now = localNow()
  const today = now.toISODate()!
  const [date, setDate] = useState(() => suggestedTime ? DateTime.fromISO(suggestedTime, {zone:studio.timezone}).toISODate() ?? today : today)
  const [step, setStep] = useState(suggestedTime && !inChat ? 1 : 0)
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
    void request<TimeChoices>('slots', { serviceId: service.id, date }, controller.signal).then(schedule => {
      if (!controller.signal.aborted) setResponse({ key: slotKey, data: displaySlots(schedule) })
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
      const visit = await request<VisitResult>('booking', {serviceId: service.id, startsAt: slot, classId: theme.showCarClass ? selection.classId : undefined, ...data})
      setSuccess({ start: visit.startsAt, service: service.name, minutes: visit.endsAt ? (Date.parse(visit.endsAt) - Date.parse(visit.startsAt)) / 60000 : service.durationMin, access: visit.access, status:visit.status })
      onBooked({access:visit.access,startsAt:visit.startsAt, status:visit.status, service:service.name,
        carClass:theme.showCarClass ? visit.carClass ?? classes.find(item => item.id === selection.classId)?.name : undefined,
        priceRub:visit.priceRub ?? amount ?? undefined,fixedPrice:visit.fixedPrice ?? service.fixedPrice})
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

  return <section className={inChat ? 'p-booking-in-chat' : 'p-section'} aria-labelledby={titleId}>
    {inChat ? <h3 id={titleId}>Запись в чате</h3>
      : <SectionHead id={titleId} title={theme.copy.booking} description="Выберите услугу, время и оставьте контакты." />}
    <Card className="p-booking">
      {success ? <div className="p-success">
        <Check size={32} aria-hidden="true" />
        <h3 ref={successHeading} tabIndex={-1}>Запись принята</h3>
        <p>{success.service} · {dateLabel(success.start, studio.timezone)}</p>
        <p>{theme.isDemo ? theme.copy.successDemo : theme.copy.nextSteps}</p>
        {theme.livePushKey && success.status === 'PENDING' &&
          <VisitNotifications slug={theme.studioSlug} access={success.access} publicKey={theme.livePushKey}/>}
        <Button onClick={() => downloadCalendar(success)}><CalendarDays size={18} />Добавить в календарь</Button>
        <Button variant="ghost" onClick={() => {setSuccess(undefined);setSlot('');setRetry(value => value + 1);go(0)}}>Новая запись</Button>
      </div> : <>
        <ol className="p-progress" aria-label="Шаги записи">{steps.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined}>
          <span>{index < step ? <Check size={14} aria-hidden="true"/> : index + 1}</span> {label}</li>)}</ol>
        <h3 className="p-step-title" ref={heading} tabIndex={-1}>{[theme.showCarClass ? 'Выберите услугу и класс авто' : 'Выберите услугу','Выберите дату и время','Укажите контакты'][step]}</h3>
        {theme.isDemo && step === 2 && <Toast>{theme.copy.demo}</Toast>}
        {!online && <Toast>Нет подключения. Введённые данные сохранены в форме.</Toast>}
        {step === 0 && <>
          <BookingRail className="p-booking-services" label="Услуга">
            {servicePages.map((page,index) => <div className="p-booking-grid" key={index}>
              {page.map(item => <Button variant="secondary" key={item.id} aria-pressed={item.id === selection.serviceId}
                onClick={() => { if (selection.serviceId !== item.id) {onSelection({...selection,serviceId:item.id});setSlot('')} }}>
                {item.name}<small>{item.fixedPrice ? '' : 'от '}{money(item.priceRub)}</small>
              </Button>)}
            </div>)}
          </BookingRail>
          {theme.showCarClass && <ClassPicker value={selection.classId} onChange={classId => onSelection({...selection,classId})}/>}
        </>}
        {step === 1 && <div className="p-appointment">
          <BookingCalendar date={date} today={today} lastDay={now.plus({days:30}).toISODate()!} onChange={value => {
            if (value !== date) { setDate(value); setSlot(''); setError('') }
          }} />
          <div className="p-time">
            {theme.isDemo && !theme.showCarClass && <p className="p-slot-hint">Время для проверки записи.</p>}
            {service?.fullDay && <p className="p-slot-hint">Выберите удобное время приезда. Бокс резервируется на весь рабочий день.</p>}
            {slot && result?.data && !result.data.some(item => item.startsAt === slot && item.available !== false) && <Toast>Это время уже занято. Выберите другой слот.</Toast>}
            {!online ? <p>Подключитесь к интернету, чтобы увидеть время.</p> : !result ? <Toast>Загружаем свободное время…</Toast> : result.error
              ? <div><p role="alert">{result.error}</p><Button variant="secondary" onClick={() => setRetry(value => value + 1)}>Повторить загрузку</Button></div>
              : <>
                {!!result.data?.length && <BookingRail label="Свободное время" className="p-time-slots">
                  {result.data.map(item => <Button variant="secondary" key={item.startsAt} data-time={item.startsAt}
                    disabled={item.available === false} aria-label={item.available === false ? item.label + ' — занято' : undefined}
                    aria-pressed={slot === item.startsAt && item.available !== false}
                    onClick={() => {setSlot(item.startsAt);setError('')}}>{item.label}</Button>)}
                </BookingRail>}
                {!result.data?.some(item => item.available !== false) && <Toast>На эту дату нет свободного времени. Выберите другой день.</Toast>}
              </>}
          </div>
        </div>}
        {step === 2 && <form id={formId} className="p-contact-form" noValidate onSubmit={submit}>
          <div className="p-contact-fields">
            <label className="p-field"><span id={uid + '-name-label'}>Имя</span><input aria-labelledby={uid + '-name-label'} autoComplete="name" placeholder="Как к вам обращаться" maxLength={100}
              aria-invalid={Boolean(form.formState.errors.name)} aria-describedby={form.formState.errors.name ? errors.name : undefined} {...form.register('name')} />
              {form.formState.errors.name && <span id={errors.name} className="p-error">{form.formState.errors.name.message}</span>}
            </label>
            <Controller control={form.control} name="phone" render={({field, fieldState}) => <label className="p-field"><span id={uid + '-phone-label'}>Телефон</span>
              <input {...field} aria-labelledby={uid + '-phone-label'} type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 999 123-45-67" aria-invalid={Boolean(fieldState.error)}
                aria-describedby={fieldState.error ? errors.phone : undefined} onChange={event => field.onChange(phoneMask(event.target.value))} />
              {fieldState.error && <span id={errors.phone} className="p-error">{fieldState.error.message}</span>}
            </label>} />
          </div>
          <label className="p-consent"><input type="checkbox" aria-describedby={form.formState.errors.consent ? errors.consent : undefined} {...form.register('consent')} />
            <span>Согласен на обработку персональных данных для записи</span>
          </label>
          {theme.copy.privacyUrl && <a className="p-inline-link" href={theme.copy.privacyUrl}>{theme.copy.privacy}</a>}
          {form.formState.errors.consent && <p id={errors.consent} className="p-error">{form.formState.errors.consent.message}</p>}
        </form>}
        {error && <p className="p-toast p-error" role="alert">{error}</p>}
        <div className="p-booking-end">
          <div className="p-booking-summary">{amount !== null && <Badge>{service?.fixedPrice ? 'Стоимость ' : 'Ориентир от '}{money(amount)}</Badge>}{slot && <span>{dateLabel(slot, studio.timezone)}</span>}</div>
          <div className="p-button-group">
            {step > 0 && <Button variant="ghost" disabled={form.formState.isSubmitting} onClick={() => go(step - 1)}><ChevronLeft size={18}/>Назад</Button>}
            {step < 2
              ? <MetalAction key="continue" disabled={step === 0 ? !service : !slot || !result?.data?.some(item => item.startsAt === slot && item.available !== false)} onClick={() => go(step + 1)}>Продолжить</MetalAction>
              : <MetalAction key="submit" type="submit" form={formId} disabled={!online || form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Отправляем…' : error ? 'Повторить отправку' : 'Подтвердить запись'}
              </MetalAction>}
          </div>
        </div>
      </>}
    </Card>
  </section>
}
