import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { AuthLayout } from '@/components/auth-layout'
import { testLoginEnabled } from '@/lib/test-login'
import { currentBusiness } from '@/lib/security'

export default async function Login({searchParams}: {searchParams: Promise<{changed?: string; forgot?: string}>}) {
  if (await currentBusiness()) redirect('/owner')
  const params = await searchParams
  return <AuthLayout>
    {params.changed === '1' && <p className="notice" role="status">Пароль обновлён. Войдите с новым паролем.</p>}
    <AuthForm recovery={params.forgot === '1'} testLogin={testLoginEnabled()}/>
  </AuthLayout>
}
