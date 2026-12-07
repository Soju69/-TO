import { theme } from '../../theme.config'
import { localRequest } from '../local-booking'
import { studio } from '../studio'

export async function request<T>(operation: string, data: object, signal?: AbortSignal): Promise<T> {
  if (theme.isDemo) return localRequest<T>(studio.slug, operation, data, signal)
  if (!theme.bookingEndpoint) throw new Error('offline')
  let response: Response
  try {
    response = await fetch(theme.bookingEndpoint.replace(/\/$/, '') + '/' + operation, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal,
    })
  } catch { throw new Error('offline') }
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(response.status === 409 ? 'slotTaken' : result?.error ?? 'offline')
  return result as T
}
