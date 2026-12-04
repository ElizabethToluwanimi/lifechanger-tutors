import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { useCatalogue, useCourseProgress, useEntitlements } from '@/hooks/queries'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonClass } from '@/components/ui/button'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { CourseThumb } from '@/components/CourseThumb'
import { cn, daysLeft, durationLabel } from '@/lib/utils'

const TABS = ['All', 'In progress', 'Not started', 'Completed', 'Access ended'] as const

export default function MyCourses() {
  const progress = useCourseProgress()
  const catalogue = useCatalogue()
  const entitlements = useEntitlements()
  const [tab, setTab] = useState<(typeof TABS)[number]>('All')

  if (progress.error) return <ErrorState error={progress.error} onRetry={() => progress.refetch()} />
  const byId = new Map((catalogue.data ?? []).map((c) => [c.id, c]))
  const expiryFor = (courseId: string) => {
    const ents = (entitlements.data ?? []).filter((e) => e.status === 'active' && (e.scope === 'all_courses' || e.course_id === courseId))
    if (ents.some((e) => !e.expires_at)) return null
    return ents.map((e) => e.expires_at!).sort().at(-1) ?? null
  }
  const rows = (progress.data ?? []).filter((r) => byId.has(r.course_id)).map((r) => {
    const done = r.total_lessons > 0 && r.completed_lessons >= r.total_lessons
    const state = !r.has_access ? 'Access ended' : done ? 'Completed' : r.last_accessed_at ? 'In progress' : 'Not started'
    return { ...r, course: byId.get(r.course_id)!, state }
  })
  const shown = tab === 'All' ? rows : rows.filter((r) => r.state === tab)
  const loading = progress.isLoading || catalogue.isLoading

  return (
    <div>
      <PageHeader title="My Courses" subtitle="Every course you can open, with your progress." action={<Link to="/student/browse" className={buttonClass('outline')}>Browse more courses</Link>} />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter courses">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn('h-10 rounded-full border px-4 text-sm font-semibold', tab === t ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy hover:border-navy')}>
            {t}{t !== 'All' && ` (${rows.filter((r) => r.state === t).length})`}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={BookOpen} title={tab === 'All' ? 'No courses yet' : `No ${tab.toLowerCase()} courses`}
          body={tab === 'All' ? 'Buy a subject, a package or a subscription plan to start learning.' : undefined}
          action={tab === 'All' ? <Link to="/student/browse" className={buttonClass('navy', 'sm')}>Browse courses</Link> : undefined} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const pct = r.total_lessons ? (r.completed_lessons / r.total_lessons) * 100 : 0
            const exp = expiryFor(r.course_id); const d = daysLeft(exp)
            return (
              <article key={r.course_id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <CourseThumb title={r.course.title} subject={r.course.subject?.name} programme={r.course.programme?.slug} src={r.course.thumbnail_url} />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-leaf-700">{r.course.class?.name ?? r.course.programme?.name}</span>
                    <Badge tone={r.state === 'Completed' ? 'green' : r.state === 'Access ended' ? 'red' : r.state === 'In progress' ? 'blue' : 'grey'}>{r.state}</Badge>
                  </div>
                  <h2 className="font-display text-lg font-bold leading-snug text-navy">{r.course.title}</h2>
                  <div className="flex items-center gap-3"><Progress value={pct} /><span className="text-xs font-bold">{Math.round(pct)}%</span></div>
                  <p className="text-xs text-ink-muted">{r.completed_lessons}/{r.total_lessons} lessons · {durationLabel(r.seconds_watched)} watched</p>
                  {r.has_access && <p className="text-xs text-ink-muted">{exp ? (d! <= 7 ? <b className="text-amber-700">Access ends in {d} day{d === 1 ? '' : 's'}</b> : `Access until ${new Date(exp).toLocaleDateString('en-NG')}`) : 'Lifetime access'}</p>}
                  <div className="mt-auto pt-2">
                    {r.has_access
                      ? <Link to={`/student/learn/${r.course.slug}${r.last_lesson_id ? `/${r.last_lesson_id}` : ''}`} className={buttonClass('secondary', 'sm', 'w-full')}>{r.state === 'Not started' ? 'Start course' : r.state === 'Completed' ? 'Review course' : 'Continue'}</Link>
                      : <Link to="/student/subscriptions" className={buttonClass('outline', 'sm', 'w-full')}>Renew access</Link>}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
