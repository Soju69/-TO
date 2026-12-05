import Link from 'next/link'
import { Aperture } from 'lucide-react'
import type { ReactNode } from 'react'

export function AuthLayout({children}: {children: ReactNode}) {
  return <main className="auth-screen">
    <div className="auth-frame">
      <div className="auth-panel">
        <Link href="/" className="auth-brand"><Aperture size={32} strokeWidth={1.4} aria-hidden="true"/> Контур</Link>
        {children}
      </div>
      <svg className="auth-art" viewBox="0 0 640 680" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <pattern id="auth-grain" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".65" fill="#c6d6c6"/></pattern>
          <linearGradient id="auth-depth" x2="0" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="#747474"/></linearGradient>
          <mask id="auth-depth-mask"><rect width="640" height="680" fill="url(#auth-depth)"/></mask>
        </defs>
        <g fill="url(#auth-grain)" mask="url(#auth-depth-mask)">
          {[0,1,2,3,4,5].map(i => <path key={i} opacity={.88-i*.12} transform={`translate(${i * 34} ${i * 36}) scale(${1-i*.11})`}
            d="M37 686V271C37 138 122 42 264 21c142 21 227 117 227 250v415h-28V271C463 151 390 71 264 49 138 71 65 151 65 271v415z"/>)}
          <path opacity=".55" d="M0 671 640 548v11L0 684zm0-64 640-84v10L0 618zm0-59 640-48v9L0 558zm0-53 640-19v9L0 506z"/>
        </g>
      </svg>
    </div>
  </main>
}
