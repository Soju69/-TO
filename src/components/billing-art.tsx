import type { CSSProperties } from 'react'

const tiles = Array.from({length:35},(_,index) => {
  const x = index % 7 - 3
  const y = Math.floor(index / 7) - 2
  const distance = Math.hypot(x - .5,y - .5)
  return {index,style:{
    '--tile-strength':Math.max(14,86 - distance * 19) + '%',
    '--tile-delay':-(index % 7 * .35 + Math.floor(index / 7) * .55) + 's',
  } as CSSProperties}
})

export function BillingArt({expired}: {expired: boolean}) {
  return <div className="billing-art" data-expired={expired} aria-hidden="true">
    <div className="billing-cubes">{tiles.map(({index,style}) => <i key={index} style={style}/>)}</div>
  </div>
}
