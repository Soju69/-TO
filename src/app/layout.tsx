import type { Metadata, Viewport } from 'next'
import { connection } from 'next/server'
import './globals.css'
import { Pwa } from '@/components/pwa'
import { ru } from '@/lib/ru'

export const metadata: Metadata = {
  title: ru.metadataTitle,
  description: ru.metadataDescription,
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent' },
}
export const viewport: Viewport = { themeColor: '#000000', viewportFit: 'cover' }

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection()
  return <html lang="ru"><body>{children}<Pwa /></body></html>
}
