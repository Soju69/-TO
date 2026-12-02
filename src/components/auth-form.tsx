'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Field, Input } from './ui/control'
import { message, ru } from '@/lib/ru'

export function AuthForm() {
  const router = useRouter()
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      const response = await fetch('/api/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(form), action: register ? 'register' : 'login', consent: form.has('consent') }),
      })
      const data = await response.json()
      if (!response.ok) setError(message(data.error))
      else { router.push('/owner'); router.refresh() }
    } catch { setError(message('offline')) }
    finally { setPending(false) }
  }

  return <>
    <h1>{register ? ru.register : ru.login}</h1>
    <form className="form" onSubmit={submit}>
      {register && <>
        <Field label={ru.studioName}><Input name="name" minLength={2} maxLength={90} required /></Field>
        <Field label={ru.addressCode}><Input name="slug" placeholder="my-studio" pattern="[a-z0-9][a-z0-9\\-]{1,61}[a-z0-9]" required /></Field>
      </>}
      <Field label={ru.email}><Input name="email" type="email" autoComplete="email" required maxLength={254} /></Field>
      <Field label={ru.password}><Input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={10} maxLength={128} /></Field>
      {register && <div className="consent"><label><input name="consent" type="checkbox" required /><span>{ru.consent}</span></label> <a href="/privacy">{ru.policy}</a></div>}
      {error && <p className="error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? ru.sending : register ? ru.create : ru.enter}</Button>
    </form>
    <div className="auth-switch muted">{register ? ru.switchLogin : ru.switchRegister} <Button type="button" variant="quiet" onClick={() => { setError(''); setRegister(!register) }}>
      {register ? ru.enter : ru.register}
    </Button></div>
  </>
}
