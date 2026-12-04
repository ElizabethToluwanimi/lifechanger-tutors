import { Link } from 'react-router-dom'
import { Bell, CalendarClock, CreditCard, Trophy, Wallet } from 'lucide-react'
import { useMarkNotificationsRead, useNotifications } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { cn, formatDateTime } from '@/lib/utils'

const ICON = { payment: CreditCard, booking: CalendarClock, result: Trophy, expiry: Wallet } as Record<string, typeof Bell>

export default function Notifications() {
  const q = useNotifications()
  const mark = useMarkNotificationsRead()
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const list = q.data ?? []
  const unread = list.filter((n) => !n.read_at).length
  return (
    <div>
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : 'You’re all caught up.'}
        action={unread ? <Button variant="outline" size="sm" loading={mark.isPending} onClick={() => mark.mutate('all')}>Mark all as read</Button> : undefined} />
      {q.isLoading ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" body="Payments, bookings, new lessons, expiry reminders and results will show up here." />
      ) : (
        <Card className="divide-y divide-line">
          {list.map((n) => {
            const Icon = ICON[n.kind] ?? Bell
            const content = (
              <div className={cn('flex gap-4 px-5 py-4', !n.read_at && 'bg-brand-50/40')}>
                <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', n.read_at ? 'bg-surface text-ink-muted' : 'bg-leaf-50 text-leaf-700')}><Icon className="h-5 w-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-navy', !n.read_at && 'font-semibold')}>{n.title}</p>
                  {n.body && <p className="text-sm text-ink-muted">{n.body}</p>}
                  <p className="mt-1 text-xs text-ink-muted">{formatDateTime(n.created_at)}</p>
                </div>
                {!n.read_at && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-leaf" aria-label="Unread" />}
              </div>
            )
            return n.link
              ? <Link key={n.id} to={n.link} onClick={() => !n.read_at && mark.mutate([n.id])} className="block hover:bg-surface">{content}</Link>
              : <button key={n.id} type="button" className="block w-full text-left hover:bg-surface" onClick={() => !n.read_at && mark.mutate([n.id])}>{content}</button>
          })}
        </Card>
      )}
    </div>
  )
}
