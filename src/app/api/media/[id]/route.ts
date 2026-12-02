import { db } from '@/lib/db'
import { id } from '@/lib/validation'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const mediaId = id.safeParse((await params).id)
  const media = mediaId.success ? await db.media.findUnique({ where: { id: mediaId.data }, select: { bytes: true } }) : null
  if (!media) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(media.bytes), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  })
}
