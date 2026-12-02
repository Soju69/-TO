export class AppError extends Error {
  constructor(public readonly code: string, public readonly status = 400) {
    super(code)
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return Response.json({ error: error.code }, { status: error.status, headers: { 'Cache-Control': 'no-store' } })
  }
  console.error(JSON.stringify({ event: 'request_failed', type: error instanceof Error ? error.name : 'unknown' }))
  return Response.json({ error: 'internal' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
}

export async function readJson(request: Request, limit = 16_384): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new AppError('invalid')
  const decoder = new TextDecoder()
  let bytes = 0
  let body = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      throw new AppError('invalid', 413)
    }
    body += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(body + decoder.decode())
  } catch {
    throw new AppError('invalid')
  }
}
