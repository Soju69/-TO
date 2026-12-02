import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...values: Parameters<typeof clsx>) => twMerge(clsx(...values))

const buttonVariants = cva('button', {
  variants: { variant: { primary: 'button-primary', outline: 'button-outline', quiet: 'button-quiet' } },
  defaultVariants: { variant: 'primary' },
})

export function Button({
  className, variant, asChild = false, ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button'
  return <Component data-slot="button" className={cn(buttonVariants({ variant }), className)} {...props} />
}
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={cn('control', className)} {...props} />
}
export function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return <label className="field"><span>{label}</span>{children}</label>
}
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card" className={cn('card', className)} {...props} />
}
