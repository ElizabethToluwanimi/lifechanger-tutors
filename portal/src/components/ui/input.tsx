import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const base = 'h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-navy placeholder:text-ink-muted/70 focus:border-leaf focus:outline-none focus:ring-4 focus:ring-leaf/20 disabled:bg-surface'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(base, className)} {...p} />
))
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(base, 'pr-8', className)} {...p} />
))
Select.displayName = 'Select'

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-muted">
      {label}
      {children}
      {error ? <span className="text-xs font-medium text-red-600">{error}</span> : hint ? <span className="text-xs font-normal">{hint}</span> : null}
    </label>
  )
}
