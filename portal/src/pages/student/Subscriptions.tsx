import { Link } from 'react-router-dom'
import { Wallet } from 'lucide-react'
import { isEntitlementActive, useEntitlements, usePlans } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonClass } from '@/components/ui/button'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { daysLeft, formatDate, naira } from '@/lib/utils'
import type { Entitlement } from '@/lib/types'

const WA = (t: string) => `https://wa.me/2348061285313?text=${encodeURIComponent(t)}`

function statusOf(e: Entitlement): { label: string; tone: 'green' | 'amber' | 'red' | 'grey' } {
  if (e.status === 'suspended') return { label: 'Suspended', tone: 'amber' }
  if (e.status === 'revoked') return { label: 'Revoked', tone: 'red' }
  if (new Date(e.starts_at) > new Date()) return { label: 'Starts ' + formatDate(e.starts_at), tone: 'grey' }
  if (!isEntitlementActive(e)) return { label: 'Expired', tone: 'red' }
  const d = daysLeft(e.expires_at)
  return d !== null && d <= 7 ? { label: `Ends in ${d} day${d === 1 ? '' : 's'}`, tone: 'amber' } : { label: 'Active', tone: 'green' }
}

export default function Subscriptions() {
  const ents = useEntitlements()
  const plans = usePlans()
  if (ents.error) return <ErrorState error={ents.error} onRetry={() => ents.refetch()} />
  const list = ents.data ?? []
  const active = list.filter(isEntitlementActive)
  const past = list.filter((e) => !isEntitlementActive(e))

  const Row = ({ e }: { e: Entitlement }) => {
    const s = statusOf(e)
    return (
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-navy">{e.label}</p>
          <p className="text-sm text-ink-muted">
            {e.scope === 'all_courses' ? 'All courses' : e.course?.title} · {formatDate(e.starts_at)} – {e.expires_at ? formatDate(e.expires_at) : 'Lifetime'}
          </p>
        </div>
        <Badge tone={s.tone}>{s.label}</Badge>
        {e.course && isEntitlementActive(e) && <Link to={`/student/learn/${e.course.slug}`} className={buttonClass('outline', 'sm')}>Open</Link>}
        {(s.tone === 'amber' || s.tone === 'red') && e.status === 'active' && (
          <a href={WA(`Hello LifeChanger Tutors, I want to renew: ${e.label}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass('primary', 'sm')}>Renew</a>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Subscriptions" subtitle="Each subject, package or plan you buy has its own access period." />
      {ents.isLoading ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <EmptyState icon={Wallet} title="No subscriptions yet" body="Choose a plan below or buy a single subject from Browse Courses." />
      ) : (
        <>
          <Card className="divide-y divide-line">
            <h2 className="px-5 pb-2 pt-5 font-display text-lg font-bold">Active ({active.length})</h2>
            {active.length ? active.map((e) => <Row key={e.id} e={e} />) : <p className="px-5 py-4 text-sm text-ink-muted">Nothing active right now.</p>}
          </Card>
          {past.length > 0 && (
            <Card className="divide-y divide-line">
              <h2 className="px-5 pb-2 pt-5 font-display text-lg font-bold">Ended or paused</h2>
              {past.map((e) => <Row key={e.id} e={e} />)}
            </Card>
          )}
        </>
      )}

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Subscription plans</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {(plans.data ?? []).map((p) => (
            <Card key={p.id} className={p.code === 'termly' ? 'p-6 ring-2 ring-leaf' : 'p-6'}>
              {p.code === 'termly' && <Badge tone="green" className="mb-2">Best value</Badge>}
              <h3 className="font-display text-lg font-bold">{p.name}</h3>
              <p className="mt-2 font-display text-4xl font-extrabold">{naira(p.price_kobo)}</p>
              <p className="text-sm text-ink-muted">{p.duration_days} days of access to all courses</p>
              <a href={WA(`Hello LifeChanger Tutors, I want the ${p.name} plan (${naira(p.price_kobo)}).`)} target="_blank" rel="noopener noreferrer"
                className={buttonClass(p.code === 'termly' ? 'primary' : 'navy', 'md', 'mt-5 w-full')}>Choose {p.name}</a>
            </Card>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-muted">Plans are arranged with the academy on WhatsApp until Paystack checkout is connected in the payments phase.</p>
      </section>
    </div>
  )
}
