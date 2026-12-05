import { redirect } from 'next/navigation'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const demo = await db.business.findUnique({ where: { slug: 'demo' }, select: { demo: true } })
  redirect(demo?.demo ? '/studio/demo' : '/login')
}
