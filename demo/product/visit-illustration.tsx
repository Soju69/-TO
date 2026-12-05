import { useId } from 'react'

export function VisitIllustration({ step }: {step: number}) {
  const pattern = useId()
  return <svg className="p-process-art" aria-hidden="true" viewBox="0 0 360 200" fill="none">
    <defs>
      <pattern id={pattern} width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0H0V20" stroke="currentColor" opacity=".22" strokeWidth=".7"/>
      </pattern>
    </defs>
    <rect width="360" height="200" fill={'url(#' + pattern + ')'} opacity=".55"/>
    {step === 0 && <g stroke="currentColor" strokeWidth="1.3">
      <path d="M47 132c7-12 26-18 50-22l34-29c13-12 29-20 47-20h40c19 0 34 8 48 20l28 25 31 9c11 4 17 10 18 18v12h-23a19 19 0 0 0-38 0H116a19 19 0 0 0-38 0H47z"/>
      <path d="m125 107 29-27c8-6 15-9 26-9h35c17 0 27 9 50 32zM192 71v35M49 151h289M36 122V93h29m264 29V93h-29m-264 49v24h29m264-24v24h-29" opacity=".64"/>
      <circle cx="97" cy="145" r="13"/><circle cx="301" cy="145" r="13"/>
      <path d="M214 37v141M201 48h26" strokeDasharray="4 5"/>
      <circle cx="214" cy="106" r="5" fill="currentColor"/>
    </g>}
    {step === 1 && <g stroke="currentColor" strokeWidth="1.3">
      <rect x="144" y="46" width="118" height="131" rx="10" transform="rotate(-12 144 46)" opacity=".42"/>
      <rect x="158" y="40" width="126" height="137" rx="10" fill="#19221b"/>
      <path d="M177 66h65m-65 25h84m-84 23h51m-51 24h41" opacity=".6"/>
      <circle cx="260" cy="146" r="25" fill="#243027"/><path d="m249 146 8 8 14-17" strokeWidth="2"/>
      <path d="M71 105h63m-49 14h47m160-43h29" strokeDasharray="3 5"/>
    </g>}
    {step === 2 && <g stroke="currentColor" strokeWidth="1.25">
      {[18,31,44,57].map(radius => <ellipse key={radius} cx="211" cy="126" rx={radius} ry={radius*.43} opacity={.88-radius*.009}/>)}
      <path d="m174 108 2-23 23-22h53l13 10-17 10h-23l-9 21z" fill="#243027"/>
      <ellipse cx="198" cy="110" rx="27" ry="9"/><path d="M194 62l-14-14m72 74 18 9m14 24 24 12m-155-27-23 11"/>
      <circle cx="117" cy="89" r="3" fill="currentColor"/><circle cx="293" cy="93" r="3" fill="currentColor"/>
    </g>}
    {step === 3 && <g stroke="currentColor" strokeWidth="1.2">
      <path d="M102 154c53-55 125-73 206-42M115 169c64-47 132-59 190-35M130 182c62-39 121-42 174-31"/>
      <path d="m155 69 44 14 44-14v35c0 25-18 43-44 54-26-11-44-29-44-54z" fill="#1e2821"/>
      <path d="m181 111 13 13 24-29" strokeWidth="2"/>
      <path d="M265 70v22m-11-11h22m-137-35v16m-8-8h16m162 2v12m-6-6h12"/>
    </g>}
  </svg>
}
