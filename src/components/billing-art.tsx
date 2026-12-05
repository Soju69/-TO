'use client'

import { lazy, Suspense } from 'react'

const MicroSlats = lazy(() => import('./ui/micro-slats'))

export function BillingArt({expired}: {expired: boolean}) {
  return <div className="billing-art" data-expired={expired} aria-hidden="true">
    <Suspense fallback={null}><MicroSlats preset="swell" color={expired ? '#f77843' : '#81bb80'}
      glintColor={expired ? '#a92c20' : '#285d37'} backgroundColor="#151714" interactive={false} intro={false}
      speed={0.38} slatWidth={9} slatHeight={19} gap={4} roundness={0.75}/></Suspense>
  </div>
}
