import type { ReactNode } from 'react'
import { ChevronDown, Clock3, ImageIcon } from 'lucide-react'
import { price } from '@/lib/ru'

export function OwnerCatalogSummary({name,amount,minutes,photo,active=true,fullDay=false}: {
  name:string; amount:number; minutes:number; photo?:ReactNode; active?:boolean; fullDay?:boolean
}) {
  return <summary className="owner-catalog-summary">
    <span className="owner-catalog-thumb">{photo ?? <ImageIcon size={28} aria-hidden="true"/>}</span>
    <span className="owner-catalog-title">
      <strong>{name}</strong>
      <span className="owner-catalog-meta"><Clock3 size={15} aria-hidden="true"/> {fullDay ? '1 день' : minutes + ' мин'}
        {!active && <span>Скрыта</span>}
      </span>
    </span>
    <strong className="owner-catalog-price">{price(amount)}</strong>
    <ChevronDown size={18} aria-hidden="true"/>
  </summary>
}
