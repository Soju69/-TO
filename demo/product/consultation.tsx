import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, CalendarDays, Sparkles } from 'lucide-react'
import Booking from './booking'
import type { VisitSummary } from './visit-card'
import { theme } from '../../theme.config'
import { Mosaic } from './mosaic'
import { request } from './request'
import { Button, MetalAction, classes, services, type Selection } from './ui'

type Choice = {serviceId: string; startsAt: string; label: string}
type Answer = {text: string; choices?: Choice[]; serviceId?: string; serviceIds?: string[]}
type Exchange = {id: number; question: string; answer: Answer}
const suggested = ['Сколько стоит керамика?', 'Чем PPF отличается от керамики?', 'Когда можно записаться?']
const filmQuestions = ['Сколько стоит комплект передней части?', 'Сколько стоит оклейка капота?', 'Когда можно записаться?']

export default function Consultation({ onBooked }: {onBooked: (visit: VisitSummary) => void}) {
  const [draft,setDraft] = useState<{id:number; startsAt?:string}>()
  const [selection,setSelection] = useState<Selection>({serviceId:'',classId:theme.showCarClass ? classes[0]?.id ?? '' : ''})
  const [open, setOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Exchange[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastQuestion, setLastQuestion] = useState('')
  const [serviceId, setServiceId] = useState<string>()
  const pending = useRef<AbortController>(null)
  const log = useRef<HTMLDivElement>(null)
  const shouldScroll = useRef(false)

  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => { if (open) heading.current?.focus({preventScroll:true}) },[open])
  useEffect(() => {
    if (shouldScroll.current && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, loading, draft])

  async function ask(raw: string, currentService = serviceId) {
    const text = raw.trim()
    if (!text || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setError('')
    setQuestion('')
    setLastQuestion(text)
    shouldScroll.current = true
    try {
      const answer = await request<Answer>('assistant', {question:text, serviceId:currentService}, controller.signal)
      if (controller.signal.aborted) return
      setServiceId(answer.serviceId ?? answer.choices?.[0]?.serviceId ?? currentService)
      setMessages(items => [...items, {id:(items.at(-1)?.id ?? 0) + 1,question:text,answer}])
    } catch {
      if (!controller.signal.aborted) setError('Не удалось получить ответ. Попробуйте ещё раз.')
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null
        setLoading(false)
      }
    }
  }

  function book(chosen?: string, startsAt?: string) {
    shouldScroll.current = true
    setSelection(previous => ({...previous,serviceId:chosen ?? serviceId ?? ''}))
    setDraft(previous => ({id:(previous?.id ?? 0) + 1,startsAt}))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(question)
  }

  return <section className="p-section p-consultation" aria-labelledby="consultation-title">
    <div className="p-consultation-stage p-card" data-open={open}>
      {!open && <Mosaic variant="consultation"/>}
      {open ? <>
      <h2 id="consultation-title" ref={heading} tabIndex={-1}>AI-консультация</h2>
      <div className="p-chat">
      <div className="p-chat-log" role="log" aria-label="Переписка со студией" ref={log} tabIndex={0}>
        <div className="p-chat-answer">
          <Sparkles size={20} aria-hidden="true"/>
          <div className="p-chat-response"><p>{theme.showCarClass ? 'Привет! Подскажу цены, сроки и свободное время. Что вас интересует?' : 'Привет! Подскажу стоимость оклейки и помогу записаться прямо здесь.'}</p>
            {theme.sections.booking && <Button variant="secondary" onClick={() => book()}>Записаться в чате</Button>}
          </div>
        </div>
        {messages.map(({id,question:text,answer}) => <div className="p-chat-exchange" key={id}>
          <p className="p-chat-question">{text}</p>
          <div className="p-chat-answer">
            <Sparkles size={20} aria-hidden="true"/>
            <div className="p-chat-response">
              <p>{answer.text}</p>
              {answer.serviceIds && <div className="p-chat-options">{services.filter(item => answer.serviceIds?.includes(item.id)).map(item =>
                <Button key={item.id} variant="secondary" disabled={loading} onClick={() => void ask((theme.showCarClass ? 'Свободное время: ' : 'Сколько стоит ') + item.name,item.id)}>{item.name}</Button>)}</div>}
              {theme.sections.booking && <div className="p-chat-options">
                {answer.choices?.map(choice => <Button key={choice.startsAt} variant="secondary" onClick={() => book(choice.serviceId,choice.startsAt)}>
                  <CalendarDays size={16} aria-hidden="true"/>{choice.label}
                </Button>)}
                {!answer.choices?.length && answer.serviceId && <Button variant="secondary" onClick={() => book(answer.serviceId)}>Выбрать услугу для записи</Button>}
              </div>}
            </div>
          </div>
        </div>)}
        {draft && <div className="p-chat-reservation">
          <Booking key={draft.id} selection={selection} onSelection={setSelection}
            suggestedTime={draft.startsAt} onBooked={onBooked} inChat/>
        </div>}
        {loading && <><p className="p-chat-question">{lastQuestion}</p><p role="status">Подбираю ответ…</p></>}
      </div>
      {error && <div className="p-chat-retry"><p className="p-error" role="alert">{error}</p><Button variant="secondary" onClick={() => void ask(lastQuestion)}>Повторить</Button></div>}
      {!messages.length && !loading && <div className="p-chat-options">{(theme.showCarClass ? suggested : filmQuestions).map(text =>
        <Button key={text} variant="secondary" onClick={() => void ask(text)}>{text}</Button>)}</div>}
      <form className="p-chat-form" onSubmit={submit}>
        <input aria-label="Ваш вопрос" maxLength={350} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ваш вопрос об услугах"/>
        <MetalAction className="p-chat-send" aria-label="Отправить вопрос" type="submit" disabled={!question.trim() || loading} icon={<ArrowUp size={21} aria-hidden="true"/>}><span className="sr-only">Отправить</span></MetalAction>
      </form>
      </div>
      </> : <div className="p-consultation-intro">
        <Sparkles size={27} aria-hidden="true"/>
        <h2 id="consultation-title">AI-консультация</h2>
        <MetalAction onClick={() => setOpen(true)}>Начать</MetalAction>
      </div>}
    </div>
  </section>
}
