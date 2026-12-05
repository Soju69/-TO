import { AuthForm } from '@/components/auth-form'
import { AuthLayout } from '@/components/auth-layout'

export const metadata = {referrer:'no-referrer',robots:{index:false,follow:false}}

export default function ResetPassword() {
  return <AuthLayout><AuthForm reset/></AuthLayout>
}
