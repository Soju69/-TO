import { Layers2, MapPin, Building2 } from 'lucide-react'
import { Card, Field, Input } from './ui/control'

export function ProfileSummary({name,address,timezone}: {name:string;address:string;timezone:string}) {
  return <Card className="owner-profile-card owner-profile-summary">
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
