import { applyCallback, callback, validCallback } from '@/lib/payments'
import { AppError, errorResponse, readJson } from '@/lib/http'

export async function POST(request: Request) {
  try {
    if (!validCallback(request)) throw new AppError('invalid', 403)
    const parsed = callback.safeParse(await readJson(request))
    if (!parsed.success) throw new AppError('invalid')
    await applyCallback(parsed.data)
    return new Response(null, { status: 200 })
  } catch (error) { return errorResponse(error) }
}
