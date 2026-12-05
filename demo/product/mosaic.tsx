import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const HoloMosaic = lazy(() => import('@/components/ui/holo-mosaic.jsx'))

export function Mosaic({ variant }: {variant: 'consultation' | 'footer'}) {
  const ref = useRef<HTMLDivElement>(null)
  const [animated, setAnimated] = useState(false)
  const footer = variant === 'footer'
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const sync = () => setAnimated(visible && !media.matches && typeof WebGL2RenderingContext !== 'undefined')
    const observer = new IntersectionObserver(([entry]) => {visible = entry.isIntersecting;sync()},{rootMargin:'160px'})
    observer.observe(node)
    media.addEventListener('change',sync)
    return () => {observer.disconnect();media.removeEventListener('change',sync)}
  },[])
  return <div ref={ref} className={'p-mosaic p-mosaic-' + variant} aria-hidden="true">
    {animated && <Suspense fallback={null}><HoloMosaic color="#101812" metalColor="#adc595" spectrum="pearl" saturation={.15}
      opacity={footer ? .62 : .66} tileSize={footer ? .62 : .85} grain={.08} fade={.1} speed={.5} dpr={1}
      intro={false} mouseInteraction={false} flipOnClick={false}/></Suspense>}
  </div>
}
