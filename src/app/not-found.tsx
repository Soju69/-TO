import Link from 'next/link'
import { ru } from '@/lib/ru'

export default function NotFound() {
  return <main className="frame legal"><h1>{ru.errors.notFound}</h1><Link href="/">{ru.home}</Link></main>
}
