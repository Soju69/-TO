import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  send:vi.fn(),owners:vi.fn(),booking:vi.fn(),deleteOwner:vi.fn(),deleteClient:vi.fn(),
}))
vi.mock('web-push', () => ({sendNotification:mocks.send}))
vi.mock('../src/lib/db', () => ({
  db:{
    pushDestination:{findMany:mocks.owners,deleteMany:mocks.deleteOwner},
    booking:{findUnique:mocks.booking},
    bookingPushDestination:{deleteMany:mocks.deleteClient},
  },
}))
import { pushBooking, pushBookingConfirmed } from '../src/lib/web-push'

const owner = {endpoint:'https://fcm.googleapis.com/fcm/send/owner',p256dh:'owner-key',auth:'owner-auth'}
const client = {endpoint:'https://fcm.googleapis.com/fcm/send/client',p256dh:'client-key',auth:'client-auth'}

describe('booking push notifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('VAPID_SUBJECT','mailto:notifications@example.test')
    vi.stubEnv('VAPID_PUBLIC_KEY','test-public')
    vi.stubEnv('VAPID_PRIVATE_KEY','test-private')
    mocks.owners.mockResolvedValue([owner])
    mocks.booking.mockResolvedValue({status:'CONFIRMED',business:{slug:'studio-one'},push:[client]})
  })
  afterEach(() => vi.unstubAllEnvs())

  it('sends a new booking to the owner devices and opens pending bookings', async () => {
    await pushBooking('business','booking')
    expect(mocks.owners).toHaveBeenCalledWith({where:{businessId:'business'}})
    expect(mocks.send).toHaveBeenCalledTimes(1)
    expect(mocks.send.mock.calls[0][0].endpoint).toBe(owner.endpoint)
    expect(JSON.parse(mocks.send.mock.calls[0][1])).toMatchObject({title:'Новая запись',url:'/owner?tab=pending',tag:'new-booking'})
  })

  it('sends confirmation only for the confirmed booking and drops expired endpoints', async () => {
    mocks.send.mockRejectedValueOnce({statusCode:410})
    await pushBookingConfirmed('booking')
    expect(mocks.send.mock.calls[0][0].endpoint).toBe(client.endpoint)
    expect(JSON.parse(mocks.send.mock.calls[0][1])).toMatchObject({title:'Запись подтверждена',url:'/studio/studio-one',tag:'confirmed-booking'})
    expect(mocks.deleteClient).toHaveBeenCalledWith({where:{bookingId:'booking',...client}})
    mocks.booking.mockResolvedValue({status:'CANCELLED',business:{slug:'studio-one'},push:[client]})
    await pushBookingConfirmed('booking')
    expect(mocks.send).toHaveBeenCalledTimes(1)
  })
})
