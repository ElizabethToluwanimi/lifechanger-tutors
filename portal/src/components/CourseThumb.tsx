import { cn } from '@/lib/utils'

const GRADIENTS: Record<string, string> = {
  primary: 'from-[#7BD62A] to-[#3A7D00]',
  jss: 'from-[#2E8FE6] to-[#0753A0]',
  sss: 'from-[#0A4FA3] to-[#001D57]',
  university: 'from-[#0875D1] to-[#001D57]',
  exam: 'from-[#60C000] to-[#0875D1]',
}

/** Course image: the uploaded thumbnail, or a branded gradient with the subject's initials. */
export function CourseThumb({ title, subject, programme, src, className }: {
  title: string; subject?: string | null; programme?: string | null; src?: string | null; className?: string
}) {
  if (src) return <img src={src} alt="" className={cn('aspect-[16/9] w-full object-cover', className)} loading="lazy" />
  const label = (subject ?? title).split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
  return (
    <div className={cn('relative grid aspect-[16/9] w-full place-items-center overflow-hidden bg-gradient-to-br', GRADIENTS[programme ?? ''] ?? GRADIENTS.sss, className)} aria-hidden>
      <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
      <span className="font-display text-4xl font-extrabold tracking-tight text-white/95">{label}</span>
    </div>
  )
}
