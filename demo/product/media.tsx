import { theme } from '../../theme.config'
import fallback from '../../public/demo-service-photos.webp?url'
const assets = import.meta.glob<string>('../../public/detailing/*.webp', { eager: true, query: '?url', import: 'default' })

export function assetPath(url: string) {
  const builtPath = url.lastIndexOf('/assets/')
  return builtPath < 0 ? url : (theme.assetBase || '.') + url.slice(builtPath)
}

export function imageUrl(id: string, small = false) {
  return assetPath(assets['../../public/detailing/' + id + (small ? '-small' : '') + '.webp'] ?? '')
}

export function Photo({ id, alt, className = '', customUrl }: {id: string; alt: string; className?: string; customUrl?: string}) {
  if (customUrl) return <img src={customUrl} alt={alt} loading="lazy" decoding="async" className={className}/>
  const full = imageUrl(id)
  const small = imageUrl(id, true)
  return <img className={className} src={full || assetPath(fallback)} srcSet={small && full ? `${small} 480w, ${full} 960w` : undefined}
    sizes="(max-width: 700px) 87vw, (max-width: 1100px) 47vw, 560px" width={960} height={426}
    loading="lazy" decoding="async" alt={alt} />
}
