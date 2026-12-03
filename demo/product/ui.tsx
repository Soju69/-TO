import { useEffect, useRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ArrowRight, ChevronDown, X } from 'lucide-react'
import { LiquidMetalButton } from '@/components/ui/liquid-metal'
import { theme } from '../../theme.config'

export const money = (value: number) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value)
export const services = theme.content.services
export const classes = theme.content.classes
export type Selection = { serviceId: string; classId: string }
export const getEstimate = (selection: Selection) => {
  const service = services.find(item => item.id === selection.serviceId)
  const carClass = classes.find(item => item.id === selection.classId)
  return service && carClass ? Math.round(service.priceRub * carClass.factor / 100) * 100 : null
}

type Variant = 'primary' | 'secondary' | 'ghost'
export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`p-button p-${variant} ${className}`} {...props} />
}
export function MetalAction({className = '', ...props}: ComponentProps<typeof LiquidMetalButton>) {
  return <LiquidMetalButton className={'p-metal-action dark ' + className} size="sm"
    metalConfig={{colorBack:'#62686b',colorTint:'#e0e5e9'}}
    icon={<ArrowRight className="w-5 h-5" aria-hidden="true"/>} {...props}/>
}
export function LinkButton({ href, variant = 'primary', children, onClick, label, className = '' }: {href: string; variant?: Variant; children: ReactNode; onClick?: () => void; label?: string; className?: string}) {
  return <a className={`p-button p-${variant} ${className}`} href={href} aria-label={label} onClick={onClick}>{children}</a>
}
export function Badge({ children }: {children: ReactNode}) {
  return <span className="p-badge">{children}</span>
}
export function Card({ children, className = '' }: {children: ReactNode; className?: string}) {
  return <div className={'p-card ' + className}>{children}</div>
}
export function Select({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & {label: string}) {
  return <label className="p-field"><span>{label}</span><span className="p-select"><select {...props}>{children}</select><ChevronDown size={16} aria-hidden="true" /></span></label>
}
export function Accordion({ question, answer }: {question: string; answer: string}) {
  return <details className="p-accordion"><summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary><p>{answer}</p></details>
}
export function Dialog({ open, onClose, title, drawer, children }: {open: boolean; onClose: () => void; title: string; drawer?: boolean; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current
    if (open && element && !element.open) element.showModal()
    if (!open && element?.open) element.close()
  }, [open])
  return <dialog ref={ref} className={drawer ? 'p-dialog p-drawer' : 'p-dialog'} aria-label={title} onClose={onClose} onClick={event => {
    if (event.target === event.currentTarget && !drawer) onClose()
  }}>
    <div className="p-dialog-inner">
      <div className="p-dialog-head"><h2>{title}</h2><Button variant="ghost" aria-label="Закрыть" onClick={onClose}><X size={23} /></Button></div>
      {children}
    </div>
  </dialog>
}
export function Toast({ children }: {children: ReactNode}) {
  return <p className="p-toast" role="status">{children}</p>
}
export function SectionHead({ id, title, description }: {id: string; title: string; description?: string}) {
  return <div className="p-section-head"><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>
}
