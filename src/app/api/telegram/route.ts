import { z } from 'zod'
import { AppError, errorResponse, readJson } from '@/lib/http'
import { equal } from '@/lib/security'
import { connectTelegram } from '@/lib/telegram'

const update = z.object({
  message: z.object({ chat: z.object({ id: z.number().safe(), type: z.string() }), text: z.string().max(4096).optional() }).optional(),
})

export async function POST(request: Request) {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET
    if (!secret || !equal(request.headers.get('x-telegram-bot-api-secret-token') ?? '', secret)) throw new AppError('invalid', 403)
    const parsed = update.safeParse(await readJson(request, 65_536))
    if (parsed.success && parsed.data.message?.chat.type === 'private') {
      const match = /^\/start ([A-Za-z0-9_-]{43})$/.exec(parsed.data.message.text ?? '')
      if (match) await connectTelegram(String(parsed.data.message.chat.id), match[1])
    }
    return Response.json({ ok: true })
  } catch (error) { return errorResponse(error) }
}
