'use client'

import { useState } from 'react'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { ru } from '@/lib/ru'
import { Button } from './ui/control'

export function StudioMap({ address, point, city }: {
  address: string; point?: { latitude: number; longitude: number }; city: boolean
}) {
  const [visible, setVisible] = useState(false)
  const map = new URL('https://www.openstreetmap.org/export/embed.html')
  const search = new URL('https://www.openstreetmap.org/search')
  if (address) search.searchParams.set('query', address)
  let externalMap = search.href
  if (point) {
    const { latitude, longitude } = point
    const longitudeSpan = city ? 0.14 : 0.014
    const latitudeSpan = city ? 0.065 : 0.007
    const bounds = [
      Math.max(-180, longitude - longitudeSpan), Math.max(-85.051, latitude - latitudeSpan),
      Math.min(180, longitude + longitudeSpan), Math.min(85.051, latitude + latitudeSpan),
    ]
    map.searchParams.set('bbox', bounds.join(','))
    map.searchParams.set('layer', 'mapnik')
    const link = new URL('https://www.openstreetmap.org/')
    if (!city) {
      map.searchParams.set('marker', latitude + ',' + longitude)
      link.searchParams.set('mlat', String(latitude))
      link.searchParams.set('mlon', String(longitude))
    }
    link.hash = 'map=' + (city ? '11' : '16') + '/' + latitude + '/' + longitude
    externalMap = link.href
  }
  return <div className="studio-map card">
    <div className="studio-map-pattern" aria-hidden="true" />
    {visible && point && <iframe id="studio-map-frame" className="studio-map-frame" title={ru.location.map}
      src={map.toString()} referrerPolicy="no-referrer" />}
    <div className="studio-map-info">
      <div>
        <p className="studio-map-address"><MapPin size={18} aria-hidden="true" />{address || ru.location.addressMissing}</p>
        {city && <p className="muted">{ru.location.cityOnly}</p>}
      </div>
      {(point || address) && <div className="row map-controls">
        {point && <Button variant="outline" type="button" aria-expanded={visible}
          aria-controls={visible ? 'studio-map-frame' : undefined} onClick={() => setVisible(!visible)}>
          {visible ? ru.location.hideMap : ru.location.showMap}
        </Button>}
        <Button asChild variant="quiet"><a href={externalMap}
          target="_blank" rel="noopener noreferrer">{ru.location.openMap}<ArrowUpRight size={16} aria-hidden="true" /></a></Button>
      </div>}
    </div>
  </div>
}
