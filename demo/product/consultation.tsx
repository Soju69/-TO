import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, CalendarDays, Sparkles } from 'lucide-react'
import { TextGenerateEffect } from '@/components/ui/text-generate-effect'
import { theme } from '../../theme.config'
import { Mosaic } from './mosaic'
import { request } from './request'
import { Button, services } from './ui'

type Choice = {serviceId: string; startsAt: string; label: string}
type Answer = {text: string; choices?: Choice[]; serviceId?: string; serviceIds?: string[]}
type Exchange = {id: number; question: string; answer: Answer}
const suggested = ['Сколько стоит керамика?', 'Чем PPF отличается от керамики?', 'Когда можно записаться?']

export default function Consultation({ onBook }: {onBook: (serviceId: string, startsAt?: string) => void}) {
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
  }, [messages, loading])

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(question)
  }

  return <section className="p-section p-consultation" aria-labelledby="consultation-title">
    <div className="p-consultation-stage p-card" data-open={open}>
      <Mosaic variant="consultation"/>
      {open ? <>
      <h2 id="consultation-title" ref={heading} tabIndex={-1}>AI-консультация</h2>
      <div className="p-chat">
      <div className="p-chat-log" role="log" aria-label="Переписка со студией" ref={log} tabIndex={0}>
        <div className="p-chat-answer">
          <Sparkles size={20} aria-hidden="true"/>
          <p>Привет! Подскажу цены, сроки и свободное время. Что вас интересует?</p>
        </div>
        {messages.map(({id,question:text,answer}) => <div className="p-chat-exchange" key={id}>
          <p className="p-chat-question">{text}</p>
          <div className="p-chat-answer">
            <Sparkles size={20} aria-hidden="true"/>
            <div className="p-chat-response">
              <TextGenerateEffect words={answer.text} />
              {answer.serviceIds && <div className="p-chat-options">{services.filter(item => answer.serviceIds?.includes(item.id)).map(item =>
                <Button key={item.id} variant="secondary" disabled={loading} onClick={() => void ask('Свободное время: ' + item.name,item.id)}>{item.name}</Button>)}</div>}
              {theme.sections.booking && <div className="p-chat-options">
                {answer.choices?.map(choice => <Button key={choice.startsAt} variant="secondary" onClick={() => onBook(choice.serviceId,choice.startsAt)}>
                  <CalendarDays size={16} aria-hidden="true"/>{choice.label}
                </Button>)}
                {!answer.choices?.length && answer.serviceId && <Button variant="secondary" onClick={() => onBook(answer.serviceId!)}>Выбрать услугу для записи</Button>}
              </div>}
            </div>
          </div>
        </div>)}
        {loading && <><p className="p-chat-question">{lastQuestion}</p><p role="status">Подбираю ответ…</p></>}
      </div>
      {error && <div className="p-chat-retry"><p className="p-error" role="alert">{error}</p><Button variant="secondary" onClick={() => void ask(lastQuestion)}>Повторить</Button></div>}
      {!messages.length && !loading && <div className="p-chat-options">{suggested.map(text =>
        <Button key={text} variant="secondary" onClick={() => void ask(text)}>{text}</Button>)}</div>}
      <form className="p-chat-form" onSubmit={submit}>
        <input aria-label="Ваш вопрос" maxLength={350} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ваш вопрос об услугах"/>
        <Button aria-label="Отправить вопрос" type="submit" disabled={!question.trim() || loading}><ArrowUp size={21} aria-hidden="true"/></Button>
      </form>
      </div>
      </> : <div className="p-consultation-intro">
        <Sparkles size={27} aria-hidden="true"/>
        <h2 id="consultation-title">AI-консультация</h2>
        <Button onClick={() => setOpen(true)}>Начать</Button>
      </div>}
    </div>
  </section>
}
