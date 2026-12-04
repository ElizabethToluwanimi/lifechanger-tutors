import { Link } from 'react-router-dom'
import { ArrowRight, Bell, BookOpen, CalendarClock, CheckCircle2, Clock, MonitorPlay, PlayCircle, Trophy, Wallet } from 'lucide-react'
import {
  isEntitlementActive, useAttempts, useBookings, useCatalogue, useCourseProgress, useEntitlements, useExaminations,
  useNotifications, useProfile,
} from '@/hooks/queries'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonClass } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/States'
import { CourseThumb } from '@/components/CourseThumb'
import { daysLeft, formatDate, formatDateTime, greeting, hoursLabel } from '@/lib/utils'

function Stat({ icon: Icon, label, value, note, tone = 'text-brand' }: { icon: typeof BookOpen; label: string; value: string | number; note?: string; tone?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-sm text-ink-muted"><Icon className={`h-4 w-4 ${tone}`} aria-hidden />{label}</div>
      <div className="mt-1 font-display text-3xl font-extrabold text-navy">{value}</div>
      {note && <div className="mt-0.5 text-xs font-medium text-ink-muted">{note}</div>}
    </Card>
  )
}

export default function Overview() {
  const profile = useProfile()
  const progress = useCourseProgress()
  const catalogue = useCatalogue()
  const entitlements = useEntitlements()
  const bookings = useBookings()
  const attempts = useAttempts()
  const exams = useExaminations()
  const notes = useNotifications()

  const courseById = new Map((catalogue.data ?? []).map((c) => [c.id, c]))
  const rows = (progress.data ?? []).map((p) => ({ ...p, course: courseById.get(p.course_id) })).filter((r) => r.course)
  const inProgress = rows.filter((r) => r.completed_lessons < r.total_lessons).sort((a, b) => (b.last_accessed_at ?? '').localeCompare(a.last_accessed_at ?? ''))
  const completed = rows.filter((r) => r.total_lessons > 0 && r.completed_lessons >= r.total_lessons)
  const activeEnt = (entitlements.data ?? []).filter(isEntitlementActive)
  const expiringSoon = activeEnt.filter((e) => { const d = daysLeft(e.expires_at); return d !== null && d <= 7 })
  const seconds = rows.reduce((s, r) => s + r.seconds_watched, 0)
  const upcoming = (bookings.data ?? []).filter((b) => new Date(b.ends_at) > new Date() && !['cancelled', 'refunded'].includes(b.status)).slice(0, 3)
  const submitted = (attempts.data ?? []).filter((a) => a.status === 'submitted')
  const triedExamIds = new Set((attempts.data ?? []).map((a) => a.examination_id))
  const toPractise = (exams.data ?? []).filter((e) => !triedExamIds.has(e.id)).slice(0, 3)
  const loading = progress.isLoading || catalogue.isLoading || entitlements.isLoading

  if (progress.error) return <ErrorState error={progress.error} onRetry={() => progress.refetch()} />

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(115deg,#001D57_0%,#0875D1_75%,#2C9A3A_100%)] p-6 text-white sm:p-8">
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{greeting()}, {profile.data?.full_name?.split(' ')[0] || 'there'}</h1>
            <p className="mt-1 text-[#D6E4F5]">
              {inProgress[0]?.course ? `Pick up where you stopped in ${inProgress[0].course.title}.` : 'Choose a course to start learning today.'}
              {expiringSoon.length > 0 && ` ${expiringSoon.length} subscription${expiringSoon.length > 1 ? 's end' : ' ends'} within a week.`}
            </p>
          </div>
          {inProgress[0]?.course
            ? <Link to={`/student/learn/${inProgress[0].course.slug}${inProgress[0].last_lesson_id ? `/${inProgress[0].last_lesson_id}` : ''}`} className={buttonClass('primary', 'lg')}><PlayCircle className="h-5 w-5" />Continue learning</Link>
            : <Link to="/student/browse" className={buttonClass('primary', 'lg')}>Browse courses</Link>}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {loading ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[104px]" />) : (<>
          <Stat icon={Wallet} label="Active subscriptions" value={activeEnt.length} note={expiringSoon.length ? `${expiringSoon.length} ending soon` : undefined} />
          <Stat icon={BookOpen} label="Enrolled courses" value={rows.filter((r) => r.has_access).length} />
          <Stat icon={PlayCircle} label="In progress" value={inProgress.filter((r) => r.last_accessed_at).length} tone="text-leaf-700" />
          <Stat icon={CheckCircle2} label="Completed" value={completed.length} tone="text-leaf-700" />
          <Stat icon={Clock} label="Learning hours" value={hoursLabel(seconds)} />
          <Stat icon={CalendarClock} label="Upcoming sessions" value={upcoming.length} />
        </>)}
      </div>

      <Card>
        <CardHeader title="Continue learning" action={<Link to="/student/courses" className="text-sm font-semibold text-brand hover:underline">All my courses</Link>} />
        <CardBody>
          {loading ? <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-56" />)}</div>
            : inProgress.length === 0
              ? <EmptyState icon={BookOpen} title="No courses in progress" body="Courses you start appear here with your progress." action={<Link to="/student/browse" className={buttonClass('navy', 'sm')}>Browse courses</Link>} />
              : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {inProgress.slice(0, 6).map((r) => {
                    const pct = r.total_lessons ? (r.completed_lessons / r.total_lessons) * 100 : 0
                    const c = r.course!
                    return (
                      <article key={r.course_id} className="overflow-hidden rounded-2xl border border-line">
                        <CourseThumb title={c.title} subject={c.subject?.name} programme={c.programme?.slug} src={c.thumbnail_url} />
                        <div className="space-y-2 p-4">
                          <div className="text-xs font-semibold uppercase tracking-wide text-leaf-700">{c.subject?.name ?? c.programme?.name}</div>
                          <h3 className="font-display font-bold leading-snug text-navy">{c.title}</h3>
                          <p className="text-xs text-ink-muted">{c.instructor_name ?? 'LifeChanger Tutors'}</p>
                          <div className="flex items-center gap-3"><Progress value={pct} label={`${c.title} progress`} /><span className="text-xs font-bold">{Math.round(pct)}%</span></div>
                          <p className="text-xs text-ink-muted">{r.completed_lessons} of {r.total_lessons} lessons{r.last_accessed_at ? ` · last opened ${formatDate(r.last_accessed_at, { day: 'numeric', month: 'short' })}` : ''}</p>
                          {r.has_access
                            ? <Link to={`/student/learn/${c.slug}${r.last_lesson_id ? `/${r.last_lesson_id}` : ''}`} className={buttonClass('secondary', 'sm', 'w-full')}>Continue</Link>
                            : <Link to="/student/subscriptions" className={buttonClass('outline', 'sm', 'w-full')}>Access ended — renew</Link>}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Upcoming tutor sessions" action={<Link to="/student/bookings" className="text-sm font-semibold text-brand hover:underline">My bookings</Link>} />
          <CardBody className="space-y-3">
            {bookings.isLoading ? <Skeleton className="h-24" /> : upcoming.length === 0
              ? <p className="text-sm text-ink-muted">No sessions booked.</p>
              : upcoming.map((b) => (
                <div key={b.id} className="flex items-center gap-4 rounded-xl bg-surface p-3">
                  <CalendarClock className="h-5 w-5 shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{b.subject} with {b.tutor_name}</p>
                    <p className="text-sm text-ink-muted">{formatDateTime(b.starts_at, b.timezone)} · {b.mode === 'online' ? 'Online' : 'In person'}</p>
                  </div>
                  <Badge tone={b.status === 'confirmed' ? 'green' : 'amber'}>{b.status === 'confirmed' ? 'Confirmed' : 'Pending'}</Badge>
                </div>
              ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Assessments to practise" action={<Link to="/student/cbt" className="text-sm font-semibold text-brand hover:underline">CBT practice</Link>} />
          <CardBody className="space-y-3">
            {exams.isLoading ? <Skeleton className="h-24" /> : toPractise.length === 0
              ? <p className="text-sm text-ink-muted">You’ve tried every published test. Retake one to improve your score.</p>
              : toPractise.map((e) => (
                <Link key={e.id} to="/student/cbt" className="flex items-center gap-4 rounded-xl bg-surface p-3 hover:bg-line/60">
                  <MonitorPlay className="h-5 w-5 shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0 flex-1"><p className="font-semibold text-navy">{e.title}</p><p className="text-sm text-ink-muted">{e.exam_body} · {e.duration_minutes} min</p></div>
                  <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden />
                </Link>
              ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent results" action={<Link to="/student/results" className="text-sm font-semibold text-brand hover:underline">All results</Link>} />
          <CardBody className="space-y-2">
            {attempts.isLoading ? <Skeleton className="h-24" /> : submitted.length === 0
              ? <p className="text-sm text-ink-muted">Your CBT results will appear here.</p>
              : submitted.slice(0, 4).map((a) => (
                <Link key={a.id} to={`/student/cbt/result/${a.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-surface">
                  <span className="flex items-center gap-3"><Trophy className="h-4 w-4 text-leaf-700" aria-hidden /><span><span className="font-semibold text-navy">{a.examination?.title}</span><span className="block text-xs text-ink-muted">{formatDate(a.submitted_at)}</span></span></span>
                  <Badge tone={(a.score_percent ?? 0) >= (a.examination?.pass_mark ?? 50) ? 'green' : 'amber'}>{Math.round(a.score_percent ?? 0)}%</Badge>
                </Link>
              ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent notifications" action={<Link to="/student/notifications" className="text-sm font-semibold text-brand hover:underline">View all</Link>} />
          <CardBody className="space-y-3">
            {notes.isLoading ? <Skeleton className="h-24" /> : (notes.data ?? []).length === 0
              ? <p className="text-sm text-ink-muted">You’re all caught up.</p>
              : (notes.data ?? []).slice(0, 4).map((n) => (
                <div key={n.id} className="flex gap-3">
                  <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${n.read_at ? 'text-ink-muted' : 'text-leaf-700'}`} aria-hidden />
                  <div><p className={`text-sm ${n.read_at ? 'text-ink-muted' : 'font-semibold text-navy'}`}>{n.title}</p><p className="text-xs text-ink-muted">{formatDateTime(n.created_at)}</p></div>
                </div>
              ))}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
