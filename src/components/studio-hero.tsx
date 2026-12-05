import type { ReactNode } from 'react'
import { CalendarDays, CarFront } from 'lucide-react'
import { ru } from '@/lib/ru'

const ribs = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="760"><defs>' +
  '<linearGradient id="wave"><stop stop-color="#808080"/><stop offset=".25" stop-color="#e88080"/>' +
  '<stop offset=".75" stop-color="#188080"/><stop offset="1" stop-color="#808080"/></linearGradient>' +
  '<pattern id="ribs" width="17" height="760" patternUnits="userSpaceOnUse">' +
  '<rect width="17" height="760" fill="url(#wave)"/></pattern></defs>' +
  '<rect width="1280" height="760" fill="url(#ribs)"/></svg>',
)

export function RibbedGlassFilter({ id }: { id: string }) {
  return <svg className="hero-filter" aria-hidden="true" width="0" height="0">
      <defs>
        <filter id={id} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={ribs} preserveAspectRatio="none" result="ribs" />
          <feDisplacementMap in="SourceGraphic" in2="ribs" scale={26} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
}

export function StudioHero({ name, description, photo, car, canBook }: {
  name: string; description: string; photo?: ReactNode; car?: ReactNode; canBook: boolean;
}) {
  const visual = car ?? photo ?? <div className="hero-placeholder"><CarFront size={100} strokeWidth={0.75} aria-hidden="true" /></div>

  return <section className={'hero' + (car ? ' hero-with-car' : '')} aria-labelledby="studio-title">
    <div className="hero-scene">{visual}</div>
    <RibbedGlassFilter id="studio-ribbed-glass" />
    <div className="hero-refraction" aria-hidden="true"><div className="hero-scene">{visual}</div></div>
    <div className="hero-info">
      <div className="hero-copy">
        <h1 id="studio-title">{name}</h1>
        {description && <p>{description}</p>}
      </div>
    </div>
    {canBook && <a href="#booking" className="hero-book glass"><CalendarDays size={18} aria-hidden="true" />{ru.book}</a>}
  </section>
}

export function FooterDotCar() {
  return <svg className="footer-car" viewBox="0 0 420 150" fill="none" aria-hidden="true">
    <defs>
      <pattern id="footer-dot-grid" width="6" height="6" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.25" fill="currentColor" />
      </pattern>
      <linearGradient id="footer-dot-fade">
        <stop stopColor="white" stopOpacity=".14" />
        <stop offset=".38" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity=".64" />
      </linearGradient>
      <mask id="footer-dot-mask"><rect width="420" height="150" fill="url(#footer-dot-fade)" /></mask>
    </defs>
    <g fill="url(#footer-dot-grid)" mask="url(#footer-dot-mask)">
      <path d="M22 112 26 94Q31 82 57 77L101 68 149 42Q174 26 212 26H252Q286 26 312 44L344 69 380 78Q397 84 402 99L406 111 369 117H24ZM122 69H333L303 49Q281 35 251 35H212Q177 35 154 48Z" fillRule="evenodd" />
      <circle cx="99" cy="113" r="28" fill="#121212" />
      <circle cx="331" cy="113" r="28" fill="#121212" />
      <circle cx="99" cy="113" r="23" />
      <circle cx="331" cy="113" r="23" />
    </g>
  </svg>
}
