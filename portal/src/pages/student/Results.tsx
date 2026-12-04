import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAttempts } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonClass } from '@/components/ui/button'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { durationLabel, formatDate } from '@/lib/utils'

export default function Results() {
  const q = useAttempts()
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const done = (q.data ?? []).filter((a) => a.status === 'submitted')
  const chart = [...done].reverse().map((a) => ({ date: formatDate(a.submitted_at, { day: 'numeric', month: 'short' }), score: Math.round(Number(a.score_percent ?? 0)), title: a.examination?.title }))
  const avg = done.length ? Math.round(done.reduce((s, a) => s + Number(a.score_percent ?? 0), 0) / done.length) : 0
  const best = done.length ? Math.round(Math.max(...done.map((a) => Number(a.score_percent ?? 0)))) : 0

  return (
    <div className="space-y-6">
      <PageHeader title="My Results" subtitle="Every CBT attempt, with your scores over time." />
      {q.isLoading ? <Skeleton className="h-72" /> : done.length === 0 ? (
        <EmptyState icon={Trophy} title="No results yet" body="Take a CBT practice test and your score appears here." action={<Link to="/student/cbt" className={buttonClass('navy', 'sm')}>Start a practice test</Link>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[['Tests taken', done.length], ['Average score', `${avg}%`], ['Best score', `${best}%`]].map(([k, v]) => (
              <Card key={k} className="p-4"><p className="text-sm text-ink-muted">{k}</p><p className="font-display text-3xl font-extrabold">{v}</p></Card>
            ))}
          </div>
          {chart.length > 1 && (
            <Card className="p-5">
              <h2 className="mb-4 font-display text-lg font-bold">Score trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#E3EAF1" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#4A5B7A' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#4A5B7A' }} axisLine={false} tickLine={false} unit="%" />
                    <ReferenceLine y={50} stroke="#F59E0B" strokeDasharray="4 4" />
                    <Tooltip formatter={(v) => [`${v}%`, 'Score']} labelFormatter={(_l, p) => p?.[0]?.payload?.title ?? ''} />
                    <Line type="monotone" dataKey="score" stroke="#0875D1" strokeWidth={3} dot={{ r: 4, fill: '#60C000', stroke: '#60C000' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface text-xs uppercase tracking-wide text-ink-muted">
                <tr><th className="px-5 py-3">Examination</th><th className="px-3">Date</th><th className="px-3 text-right">Correct</th><th className="px-3 text-right">Time</th><th className="px-3 text-right">Score</th><th className="px-5" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {done.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3"><span className="font-semibold">{a.examination?.title}</span><span className="block text-xs text-ink-muted">{a.examination?.exam_body}</span></td>
                    <td className="px-3 whitespace-nowrap">{formatDate(a.submitted_at)}</td>
                    <td className="px-3 text-right">{a.correct_count}/{a.total_questions}</td>
                    <td className="px-3 text-right whitespace-nowrap">{durationLabel(a.time_spent_seconds ?? 0)}</td>
                    <td className="px-3 text-right"><Badge tone={Number(a.score_percent) >= (a.examination?.pass_mark ?? 50) ? 'green' : 'amber'}>{Math.round(Number(a.score_percent))}%</Badge></td>
                    <td className="px-5 text-right"><Link to={`/student/cbt/result/${a.id}`} className="font-semibold text-brand hover:underline">Review</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  )
}
