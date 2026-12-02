import Link from 'next/link'
import { CarFront } from 'lucide-react'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { Card } from '@/components/ui/control'
import { currentBusiness } from '@/lib/security'
import { ru } from '@/lib/ru'

export default async function Login() {
  if (await currentBusiness()) redirect('/owner')
  return <main className="auth-shell frame">
    <Link href="/" className="brand"><span className="brand-mark"><CarFront size={21} aria-hidden="true" /></span>{ru.brand}</Link>
    <Card className="auth-card"><AuthForm /></Card>
  </main>
}
