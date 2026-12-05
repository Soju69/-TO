'use client'

import { useRouter } from 'next/navigation'
import { message } from '@/lib/ru'
import { AuthFields, type AuthAction } from './auth-fields'

export function AuthForm(props: {reset?: boolean; recovery?: boolean; testLogin?: boolean}) {
  const router = useRouter()

  async function authenticate(action: AuthAction, fields: Record<string, FormDataEntryValue>) {
    const response = await fetch('/api/auth', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...fields,action}),
    })
    const data = await response.json()
    if (!response.ok) return data.error === 'resetExpired' ? 'Ссылка истекла или уже использована. Запросите новую.' : message(data.error)
    if (action === 'reset') {
      history.replaceState(null,'',location.pathname)
      router.replace('/login?changed=1')
    } else if (action === 'login') {
      router.replace('/owner')
      router.refresh()
    }
  }

  return <AuthFields {...props} authenticate={authenticate}/>
}
