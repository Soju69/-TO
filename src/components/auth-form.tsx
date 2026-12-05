'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, Mail } from 'lucide-react'
import { Button, Input } from './ui/control'
import { message, ru } from '@/lib/ru'

export function AuthForm({ reset = false, recovery = false, testLogin = false }: {reset?: boolean; recovery?: boolean; testLogin?: boolean}) {
  const router = useRouter()
  const [mode,setMode] = useState<'login' | 'forgot'>(recovery ? 'forgot' : 'login')
  const [error,setError] = useState('')
  const [pending,setPending] = useState(false)
  const [sent,setSent] = useState(false)
  const action = reset ? 'reset' : mode
  const acceptsAlias = action === 'login' && testLogin

  function toggle() {
    setMode(mode === 'login' ? 'forgot' : 'login')
    setError('')
    setSent(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = Object.fromEntries(new FormData(event.currentTarget))
    if (reset) {
      const value = location.hash.slice(1)
      if (!/^[\w-]{43}$/.test(value)) {setError('Запросите новую ссылку для восстановления пароля.');return}
      form.token = value
    }
    setPending(true)
    setError('')
    try {
      const response = await fetch('/api/auth',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,action}),
      })
      const data = await response.json()
      if (!response.ok) setError(data.error === 'resetExpired' ? 'Ссылка истекла или уже использована. Запросите новую.' : message(data.error))
      else if (action === 'forgot') setSent(true)
      else if (reset) {
        history.replaceState(null,'',location.pathname)
        router.replace('/login?changed=1')
      } else {
        router.replace('/owner')
        router.refresh()
      }
    } catch {setError(message('offline'))}
    finally {setPending(false)}
  }

  return <>
    <h1>{reset ? 'Новый пароль' : mode === 'forgot' ? 'Восстановление пароля' : ru.login}</h1>
    <p className="muted">{reset ? 'Придумайте пароль от 10 символов.' : mode === 'forgot' ? 'Укажите почту, привязанную к кабинету.' : 'Управляйте расписанием и записями студии.'}</p>
    {sent ? <p className="notice" role="status">Если для почты настроено восстановление, мы отправим ссылку. Если письма нет, обратитесь к администратору внедрения.</p>
      : <form className="form" onSubmit={submit}>
        {!reset && <label className="auth-field"><span>{acceptsAlias ? 'Электронная почта или логин' : ru.email}</span><span className="auth-control"><Mail size={18} aria-hidden="true"/>
          <Input name="email" type={acceptsAlias ? 'text' : 'email'} autoComplete={acceptsAlias ? 'username' : 'email'} placeholder={acceptsAlias ? 'admin' : 'name@studio.ru'} required maxLength={254}/>
        </span></label>}
        {action !== 'forgot' && <label className="auth-field"><span>{ru.password}</span><span className="auth-control"><KeyRound size={18} aria-hidden="true"/>
          <Input name="password" type="password" autoComplete={reset ? 'new-password' : 'current-password'} placeholder="Введите пароль" required minLength={acceptsAlias ? 1 : 10} maxLength={128}/>
        </span></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? ru.sending : reset ? 'Сохранить пароль' : mode === 'forgot' ? 'Отправить ссылку' : ru.enter}</Button>
      </form>}
    {reset ? <a className="auth-recovery" href="/login?forgot=1">Запросить новую ссылку</a>
      : <button type="button" className="auth-recovery" onClick={toggle} disabled={pending}>{mode === 'login' ? 'Забыли пароль?' : 'Вернуться ко входу'}</button>}
  </>
}
