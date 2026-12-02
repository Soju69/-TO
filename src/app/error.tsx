'use client'

import { Button } from '@/components/ui/control'
import { ru } from '@/lib/ru'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="frame legal">
    <h1>{ru.errors.internal}</h1>
    <div><Button type="button" onClick={reset}>{ru.refresh}</Button></div>
  </main>
}
