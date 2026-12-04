import { useState } from 'react'
import { CalendarClock, MapPin, Video } from 'lucide-react'
import { useBookings } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonClass } from '@/components/ui/button'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { cn, formatDateTime, formatTime, naira } from '@/lib/utils'
import type { BookingStatus } from '@/lib/types'

const STATUS: Record<BookingStatus, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'grey' }> = {
  pending_payment: { label: 'Pending payment', tone: 'amber' },
  pending_tutor_confirmation: { label: 'Awaiting tutor', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  reschedule_requested: { label: 'Reschedule requested', tone: 'blue' },
  in_progress: { label: 'In progress', tone: 'blue' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'red' },
  disputed: { label: 'Disputed', tone: 'red' },
  refunded: { label: 'Refunded', tone: 'grey' },
}
const WA = (t: string) => `https://wa.me/2348061285313?text=${encodeURIComponent(t)}`

export default function Bookings() {
  const q = useBookings()
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const now = new Date()
  const all = q.data ?? []
  const upcoming = all.filter((b) => new Date(b.ends_at) > now && !['cancelled', 'refunded', 'completed'].includes(b.status))
  const past = all.filter((b) => !upcoming.includes(b)).reverse()
  const shown = tab === 'upcoming' ? upcoming : past

  return (
    <div>
      <PageHeader title="My Tutor Bookings" subtitle="Your private lessons, online and in person." />
      <div className="mb-5 flex gap-2" role="tablist">
        {(['upcoming', 'past'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn('h-10 rounded-full border px-4 text-sm font-semibold capitalize', tab === t ? 'border-navy bg-navy text-white' : 'border-line bg-white')}>{t} ({t === 'upcoming' ? upcoming.length : past.length})</button>
        ))}
      </div>
      {q.isLoading ? <Skeleton className="h-40" /> : shown.length === 0 ? (
        <EmptyState icon={CalendarClock} title={tab === 'upcoming' ? 'No upcoming sessions' : 'No past sessions'} body="Book a tutor by subject, level and location. Online booking opens with the tutor marketplace." />
      ) : (
        <div className="space-y-4">
          {shown.map((b) => {
            const s = STATUS[b.status]
            const hours = (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3_600_000
            const local = Intl.DateTimeFormat().resolvedOptions().timeZone
            return (
              <Card key={b.id} className="flex flex-wrap gap-5 p-5">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand-50 text-center text-brand">
                  <div><div className="text-xs font-bold uppercase">{new Intl.DateTimeFormat('en-NG', { month: 'short', timeZone: b.timezone }).format(new Date(b.starts_at))}</div>
                    <div className="font-display text-2xl font-extrabold leading-none">{new Intl.DateTimeFormat('en-NG', { day: 'numeric', timeZone: b.timezone }).format(new Date(b.starts_at))}</div></div>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-lg font-bold">{b.subject}{b.level ? ` · ${b.level}` : ''}</h2><Badge tone={s.tone}>{s.label}</Badge></div>
                  <p className="text-sm text-ink-muted">with {b.tutor_name}</p>
                  <p className="text-sm">{formatDateTime(b.starts_at, b.timezone)} – {formatTime(b.ends_at, b.timezone)} <span className="text-ink-muted">({b.timezone}{local !== b.timezone ? `; your time ${formatTime(b.starts_at, local)}` : ''})</span></p>
                  <p className="flex items-center gap-2 text-sm text-ink-muted">
                    {b.mode === 'online' ? <><Video className="h-4 w-4" aria-hidden />Online lesson</> : <><MapPin className="h-4 w-4" aria-hidden />{b.location_text ?? 'Location shared after confirmation'}</>}
                  </p>
                </div>
                <div className="flex flex-col items-end justify-between gap-3">
                  <div className="text-right"><div className="font-display text-xl font-extrabold">{naira(b.total_kobo)}</div><div className="text-xs text-ink-muted">{hours} hr × {naira(b.hourly_rate_kobo)}</div></div>
                  {b.mode === 'online' && b.status === 'confirmed' && (b.meeting_link
                    ? <a href={b.meeting_link} target="_blank" rel="noopener noreferrer" className={buttonClass('primary', 'sm')}>Join lesson</a>
                    : <span className="text-xs text-ink-muted">Meeting link will be added before the lesson</span>)}
                  {tab === 'upcoming' && <a href={WA(`Hello LifeChanger Tutors, about my ${b.subject} session on ${formatDateTime(b.starts_at, b.timezone)}: I would like to reschedule/cancel.`)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand hover:underline">Reschedule or cancel</a>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
