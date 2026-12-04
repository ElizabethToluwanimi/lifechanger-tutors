import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, MinusCircle, XCircle } from 'lucide-react'
import { useAttemptReview } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonClass } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/States'
import { cn, durationLabel, formatDateTime } from '@/lib/utils'

function feedback(score: number, pass: number) {
  if (score >= 85) return 'Excellent work. You are exam-ready on this paper — keep practising to stay sharp.'
  if (score >= pass) return 'Good pass. Review the questions you missed below, then retake the test to push your score higher.'
  if (score >= pass - 15) return 'Close to the pass mark. Revisit the related lessons and try again — the explanations below show where marks were lost.'
  return 'Keep going. Watch the lessons for this subject, study the explanations below, then retake the test.'
}

export default function CbtResult() {
  const { attemptId } = useParams()
  const r = useAttemptReview(attemptId)
  const [filter, setFilter] = useState<'all' | 'wrong' | 'unanswered'>('all')
  if (r.error) return <ErrorState error={r.error} onRetry={() => r.refetch()} />
  if (r.isLoading || !r.data) return <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-96" /></div>
  const d = r.data
  const score = Number(d.score_percent)
  const passed = score >= d.pass_mark
  const qs = d.questions.filter((q) => filter === 'all' || (filter === 'wrong' ? q.selected && q.selected !== q.correct : !q.selected))

  return (
    <div className="space-y-6">
      <Link to="/student/cbt" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" />CBT practice</Link>
      <Card className="grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="mx-auto grid h-40 w-40 place-items-center rounded-full" style={{ background: `conic-gradient(${passed ? '#60C000' : '#F59E0B'} ${score * 3.6}deg, #E3EAF1 0)` }}
          role="img" aria-label={`Score ${Math.round(score)} percent`}>
          <div className="grid h-32 w-32 place-items-center rounded-full bg-white text-center">
            <div><div className="font-display text-4xl font-extrabold">{Math.round(score)}%</div><div className="text-xs text-ink-muted">score</div></div>
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2"><Badge tone="navy">{d.exam_body}</Badge><Badge tone={passed ? 'green' : 'amber'}>{passed ? 'Passed' : 'Below pass mark'} ({d.pass_mark}%)</Badge></div>
          <h1 className="mt-2 font-display text-2xl font-extrabold">{d.title}</h1>
          <p className="text-sm text-ink-muted">Submitted {formatDateTime(d.submitted_at)}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[['Questions', d.total], ['Correct', d.correct], ['Incorrect', d.incorrect], ['Unanswered', d.unanswered], ['Time spent', durationLabel(d.time_spent_seconds)]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface p-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="font-display text-xl font-extrabold">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-navy">{feedback(score, d.pass_mark)}</p>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Review your answers</h2>
        <div className="flex gap-2" role="tablist" aria-label="Filter questions">
          {(['all', 'wrong', 'unanswered'] as const).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={cn('h-9 rounded-full border px-3 text-sm font-semibold capitalize', filter === f ? 'border-navy bg-navy text-white' : 'border-line bg-white')}>{f}</button>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        {qs.map((q) => {
          const n = d.questions.indexOf(q) + 1
          const state = !q.selected ? 'unanswered' : q.selected === q.correct ? 'correct' : 'wrong'
          return (
            <Card key={q.id} className="p-5">
              <div className="flex items-start gap-3">
                {state === 'correct' ? <CheckCircle2 className="h-6 w-6 shrink-0 text-leaf-700" aria-label="Correct" />
                  : state === 'wrong' ? <XCircle className="h-6 w-6 shrink-0 text-red-600" aria-label="Incorrect" />
                    : <MinusCircle className="h-6 w-6 shrink-0 text-ink-muted" aria-label="Not answered" />}
                <div className="flex-1">
                  <p className="text-xs font-semibold text-ink-muted">Question {n}</p>
                  <p className="font-semibold text-navy">{q.body}</p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((o) => (
                      <li key={o.id} className={cn('rounded-xl border px-3 py-2 text-sm',
                        o.id === q.correct ? 'border-leaf bg-leaf-50 font-semibold' : o.id === q.selected ? 'border-red-300 bg-red-50' : 'border-line')}>
                        <b className="mr-2">{o.label}.</b>{o.body}{o.id === q.selected && <span className="ml-2 text-xs text-ink-muted">(your answer)</span>}
                      </li>
                    ))}
                  </ul>
                  {q.explanation && <p className="mt-3 rounded-xl bg-surface p-3 text-sm"><b>Explanation: </b>{q.explanation}</p>}
                </div>
              </div>
            </Card>
          )
        })}
        {qs.length === 0 && <p className="text-sm text-ink-muted">No questions in this filter.</p>}
      </div>
      <div className="flex gap-3"><Link to="/student/cbt" className={buttonClass('primary')}>Practise again</Link><Link to="/student/results" className={buttonClass('outline')}>All results</Link></div>
    </div>
  )
}
