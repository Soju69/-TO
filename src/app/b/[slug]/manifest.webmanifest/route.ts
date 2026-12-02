import { db } from '@/lib/db'
import { slug as slugSchema } from '@/lib/validation'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const studio = slugSchema.safeParse(slug).success
    ? await db.business.findUnique({ where: { slug }, select: { name: true } }) : null
  if (!studio) return new Response(null, { status: 404 })
  const start = '/b/' + slug
  return Response.json({
    id: start, name: studio.name, short_name: studio.name, lang: 'ru', start_url: start, scope: '/b/',
    display: 'standalone', theme_color: '#090909', background_color: '#090909',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=60' } })
}
