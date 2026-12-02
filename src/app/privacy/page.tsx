import Link from 'next/link'
import { positiveInt } from '@/lib/subscription'
import { ru } from '@/lib/ru'

export default function Privacy() {
  const retention = positiveInt(process.env.BOOKING_RETENTION_DAYS, 90)
  return <main className="frame legal">
    <h1>{ru.policy}</h1>
    <p>{ru.privacy.processing}</p>
    <p>{ru.privacy.retention(retention)}</p>
    <p>{ru.privacy.removal}</p>
    <p>{ru.privacy.device}</p>
    <Link href="/">{ru.home}</Link>
  </main>
}
