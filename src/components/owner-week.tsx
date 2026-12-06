import { DateTime } from 'luxon'
import type { ReactNode } from 'react'

export function OwnerWeek({date,today,renderDay}: {
  date:DateTime; today:DateTime; renderDay:(input:{key:string;label:string;active:boolean;children:ReactNode})=>ReactNode
}) {
  const start = date.startOf('week')
  return <div className="owner-week" role="group" aria-label="Дни недели">
    {Array.from({length:7},(_, index) => {
      const day = start.plus({days:index}).setLocale('ru')
      return renderDay({key:day.toISODate()!,label:day.toFormat('d MMMM, cccc'),active:day.hasSame(date,'day'),
        children:<><span>{day.toFormat('ccc')}</span><strong>{day.day}</strong>{day.hasSame(today,'day') && <i aria-hidden="true"/>}</>})
    })}
  </div>
}
