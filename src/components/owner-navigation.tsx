'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export function OwnerNavigation({label,active,children}: {label:string;active:string;children:ReactNode}) {
  const rail = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = rail.current
    const link = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return
    const {left,right} = link.getBoundingClientRect()
    const frame = nav.getBoundingClientRect()
    if (left < frame.left) nav.scrollLeft += left - frame.left - 4
    else if (right > frame.right) nav.scrollLeft += right - frame.right + 4
  },[active])
  return <nav ref={rail} className="owner-nav" aria-label={label}>{children}</nav>
}
