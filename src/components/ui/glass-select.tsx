'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

type Choice<T> = {value:T; label:string}

export function GlassSelect<T extends string>({label,name,options,initial,selected,onPick,compact=false}: {
  label:string; name?:string; options:readonly Choice<T>[]; initial?:T; selected?:T; onPick?:(value:T)=>void; compact?:boolean
}) {
  const [value,setValue] = useState(initial ?? options[0]?.value)
  const [open,setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const list = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const current = selected ?? value
  const caption = options.find(item => item.value === current)?.label ?? label
  useEffect(() => {
    if (!open) return
    const dismiss = (event:PointerEvent) => {if (!root.current?.contains(event.target as Node)) setOpen(false)}
    document.addEventListener('pointerdown',dismiss)
    return () => document.removeEventListener('pointerdown',dismiss)
  },[open])
  return <div ref={root} className={'glass-select' + (compact ? ' glass-select-compact' : '')}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (event.key === 'Escape' && open) {event.stopPropagation();setOpen(false);trigger.current?.focus()}
    }}>
    {!compact && <span className="glass-select-label">{label}</span>}
    {name && <input name={name} type="hidden" value={current ?? ''}/>}
    <button ref={trigger} type="button" className="glass-select-trigger" aria-expanded={open} aria-controls={open ? list : undefined}
      aria-label={label + ' — ' + caption} onClick={() => setOpen(current => !current)}>
      {caption}<ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <div id={list} role="group" aria-label={label} className="glass-select-options">
      {options.map(item => <button key={item.value} type="button" aria-pressed={item.value === current}
        onClick={() => {
          setValue(item.value)
          setOpen(false)
          trigger.current?.focus()
          if (item.value !== current) onPick?.(item.value)
        }}>{item.label}{item.value === current && <Check size={15} aria-hidden="true"/>}</button>)}
    </div>}
  </div>
}

export const serviceLimitOptions = [
  {value:'',label:'По свободным боксам'},
  {value:'1',label:'Одна запись'},
  {value:'2',label:'До двух записей, с резервом бокса'},
] as const
