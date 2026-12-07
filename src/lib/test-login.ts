import { appOrigin } from './security'

export const testOwnerEmail = 'admin@studio-preview.invalid'

export function testLoginEnabled() {
  if (process.env.STUDIO_TEST_LOGIN !== '1' || !process.env.DATABASE_URL) return false
  const origin = new URL(appOrigin())
  const database = new URL(process.env.DATABASE_URL)
  return ['localhost', '127.0.0.1'].includes(origin.hostname) &&
    ['localhost', '127.0.0.1'].includes(database.hostname) &&
    database.pathname === '/studio_billing_preview'
}
