import type { ReactNode } from 'react'
import { Layers2, MapPin, Building2, Mail, Phone } from 'lucide-react'
import { Card, Field, Input } from './ui/control'

export function ProfileSummary({name,address,timezone,cover}: {name:string;address:string;timezone:string;cover?:ReactNode}) {
  return <Card className="owner-profile-card owner-profile-summary">
    {cover && <div className="owner-profile-cover" aria-hidden="true">{cover}</div>}
    <span className="owner-widget-icon"><Building2 size={23} aria-hidden="true"/></span>
    <div><h2>{name}</h2><p><MapPin size={16} aria-hidden="true"/>{address || 'Адрес не указан'}</p></div>
    <span className="profile-timezone">{timezone}</span>
  </Card>
}

export function CapacityFields({count}: {count:number}) {
  return <>
    <span className="owner-widget-icon"><Layers2 size={22} aria-hidden="true"/></span>
    <h2>Рабочие боксы</h2>
    <Field label="Сколько боксов работает одновременно">
      <Input name="boxCount" type="number" inputMode="numeric" min={2} max={3} step={1} required defaultValue={count}/>
    </Field>
  </>
}

export function ProfileContacts({phone,email}: {phone:string;email?:string}) {
  return <Card className="owner-card owner-profile-card">
    <h2>Контакты</h2>
    <dl className="owner-profile-contact">
      <div><dt><Phone size={16} aria-hidden="true"/> Телефон</dt><dd>{phone ? <a href={'tel:' + phone}>{phone}</a> : 'Не указан'}</dd></div>
      {email && <div><dt><Mail size={16} aria-hidden="true"/> Электронная почта</dt><dd><a href={'mailto:' + email}>{email}</a></dd></div>}
    </dl>
  </Card>
}
