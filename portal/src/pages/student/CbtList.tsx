import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Clock, MonitorPlay, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { useAttempts, useExaminations, useStartExam } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { cn, errorMessage } from '@/lib/utils'

export default function CbtList() {
  const exams = useExaminations()
  const attempts = useAttempts()
  const start = useStartExam()
  const navigate = useNavigate()
  const [body, setBody] = useState('All')
  const [starting, setStarting] = useState<string | null>(null)

  if (exams.error) return <ErrorState error={exams.error} onRetry={() => exams.refetch()} />
  const bodies = ['All', ...new Set<string>((exams.data ?? []).map((e) => e.exam_body))]
  const shown = (exams.data ?? []).filter((e) => body === 'All' || e.exam_body === body)

  const begin = (id: string) => {
    setStarting(id)
    start.mutate(id, {
      onSuccess: (attemptId) => navigate(`/student/cbt/exam/${attemptId}`),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setStarting(null),
    })
  }

  return (
    <div>
      <PageHeader title="CBT Practice" subtitle="Timed computer-based tests in the real exam format, marked instantly." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Examination body">
        {bodies.map((b) => (
          <button key={b} role="tab" aria-selected={body === b} onClick={() => setBody(b)}
            className={cn('h-10 rounded-full border px-4 text-sm font-semibold', body === b ? 'border-navy bg-navy text-white' : 'border-line bg-white hover:border-navy')}>{b}</button>
        ))}
      </div>
      {exams.isLoading ? <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-44" />)}</div>
        : shown.length === 0 ? <EmptyState icon={MonitorPlay} title="No practice tests yet" body="New CBT tests appear here as the academy publishes them." />
          : (
            <div className="grid gap-4 md:grid-cols-2">
              {shown.map((e) => {
                const mine = (attempts.data ?? []).filter((a) => a.examination_id === e.id)
                const open = mine.find((a) => a.status === 'in_progress' && new Date(a.deadline_at) > new Date())
                const best = Math.max(-1, ...mine.filter((a) => a.status === 'submitted').map((a) => Number(a.score_percent ?? 0)))
                return (
                  <Card key={e.id} className="flex flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Badge tone="navy">{e.exam_body}</Badge>
                        <h2 className="mt-2 font-display text-lg font-bold text-navy">{e.title}</h2>
                        <p className="text-sm text-ink-muted">{e.subject?.name}{e.description ? ` · ${e.description}` : ''}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-ink-muted">
                      <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden />{e.duration_minutes} minutes</span>
                      <span>Pass mark {e.pass_mark}%</span>
                      {best >= 0 && <span className="flex items-center gap-1.5 font-semibold text-leaf-700"><Trophy className="h-4 w-4" aria-hidden />Best {Math.round(best)}%</span>}
                      {mine.length > 0 && <span>{mine.length} attempt{mine.length > 1 ? 's' : ''}</span>}
                    </div>
                    <div className="mt-auto flex gap-2 pt-2">
                      <Button className="flex-1" loading={starting === e.id} onClick={() => begin(e.id)}>{open ? 'Resume test' : mine.length ? 'Retake test' : 'Start test'}</Button>
                      {mine.some((a) => a.status === 'submitted') && <Link to="/student/results" className="inline-flex h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold hover:border-navy">Past attempts</Link>}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
      <p className="mt-6 text-sm text-ink-muted">The timer keeps running if you close the page; when it reaches zero your answers are submitted automatically.</p>
    </div>
  )
}
