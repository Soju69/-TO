import type { CSSProperties } from 'react'

const litTiles = new Map([
  [3,26], [5,66], [12,35], [15,48], [22,24], [26,54], [31,36],
])

const tiles = Array.from({length:35},(_,index) => index)

export function BillingArt({expired}: {expired: boolean}) {
  return <div className="billing-art" data-expired={expired} aria-hidden="true">
    <div className="billing-cubes">{tiles.map(index => {
      const light = litTiles.get(index)
      return <i key={index} data-lit={light !== undefined} style={light === undefined ? undefined : {
        '--tile-light':light + '%',
        '--tile-delay':-(index % 7 * .4) + 's',
      } as CSSProperties}/>
    })}</div>
  </div>
}
