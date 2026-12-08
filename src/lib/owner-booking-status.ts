import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { boxForBooking } from './bookings'
import { AppError } from './http'

export const ownerBookingStatus = z.enum(['CONFIRMED', 'CANCELLED', 'DONE', 'PENDING'])

export async function changeBookingStatus(tx: Prisma.TransactionClient, businessId: string, bookingId: string,
  status: z.infer<typeof ownerBookingStatus>) {
  const item = await tx.booking.findFirst({
    where: {id:bookingId,businessId,status:{not:'HELD'}},include:{service:true},
  })
  if (!item) throw new AppError('notFound',404)

  let boxNumber = item.boxNumber
  if (item.status === 'CANCELLED' && status !== 'CANCELLED') {
    const business = await tx.business.findUniqueOrThrow({where:{id:businessId}})
    boxNumber = await boxForBooking(tx,business,item.service,item.boxStartsAt ?? item.startsAt,item.endsAt,{id:{not:item.id}})
  }
  await tx.booking.update({where:{id:item.id},data:{status,boxNumber}})
  return {id:item.id,status,boxNumber,newlyConfirmed:item.status !== 'CONFIRMED' && status === 'CONFIRMED'}
}
