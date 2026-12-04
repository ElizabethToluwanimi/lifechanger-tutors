import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const tones = {
  green: 'bg-leaf-50 text-leaf-800',
  blue: 'bg-brand-50 text-brand-600',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  grey: 'bg-surface text-ink-muted',
  navy: 'bg-navy text-white',
} as const

export function Badge({ tone = 'grey', className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', tones[tone], className)} {...props} />
}
