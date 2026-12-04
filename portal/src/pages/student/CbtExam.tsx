import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useExamPaper, useSaveAnswer, useSubmitExam } from '@/hooks/queries'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/States'
import { cn, errorMessage } from '@/lib/utils'

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export default function CbtExam() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const paper = useExamPaper(attemptId)
  const save = useSaveAnswer()
  const submit = useSubmitExam()
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string | null>>({})
  const [left, setLeft] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const submitted = useRef(false)

  // seed local answers from the server once
  useEffect(() => {
    if (paper.data) setAnswers(Object.fromEntries(paper.data.questions.map((q) => [q.id, q.selected])))
  }, [paper.data])

  // timer from the server deadline, corrected for the device clock
  const offset = useMemo(() => (paper.data ? new Date(paper.data.server_now).getTime() - Date.now() : 0), [paper.data])
  useEffect(() => {
    if (!paper.data || paper.data.status !== 'in_progress') return
    const deadline = new Date(paper.data.deadline_at).getTime()
    const tick = () => setLeft(Math.max(0, Math.round((deadline - (Date.now() + offset)) / 1000)))
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [paper.data, offset])

  const finish = useCallback(() => {
    if (!attemptId || submitted.current) return
    submitted.current = true
    submit.mutate(attemptId, {
      onSuccess: () => navigate(`/student/cbt/result/${attemptId}`, { replace: true }),
      onError: (e) => { submitted.current = false; toast.error(errorMessage(e)) },
    })
  }, [attemptId, navigate, submit])

  useEffect(() => { if (left === 0) finish() }, [left, finish])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!submitted.current) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  const questions = paper.data?.questions ?? []
  const q = questions[i]

  const choose = useCallback((optionId: string) => {
    if (!q || !attemptId || submitted.current) return
    const prev = answers[q.id] ?? null
    setAnswers((a) => ({ ...a, [q.id]: optionId }))
    save.mutate({ attemptId, questionId: q.id, optionId }, {
      onError: (e) => { setAnswers((a) => ({ ...a, [q.id]: prev })); toast.error(`Answer not saved: ${errorMessage(e)}`) },
    })
  }, [answers, attemptId, q, save])

  // keyboard: A–E to answer, ← → to move
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirming || !q || e.target instanceof HTMLInputElement) return
      const k = e.key.toUpperCase()
      const opt = q.options.find((o) => o.label === k)
      if (opt) choose(opt.id)
      else if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, questions.length - 1))
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, confirming, q, questions.length])

  if (paper.error) return <div className="p-6"><ErrorState error={paper.error} onRetry={() => paper.refetch()} /></div>
  if (paper.isLoading || !paper.data) return <div className="grid min-h-screen place-items-center"><Loader2 className="h-8 w-8 animate-spin text-brand" aria-label="Loading exam" /></div>
  if (paper.data.status === 'submitted') return <Navigate to={`/student/cbt/result/${attemptId}`} replace />

  const answered = questions.filter((x) => answers[x.id]).length
  const urgent = left !== null && left <= 60

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <img src="/logo.png" alt="" className="h-9 w-auto" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display font-bold text-navy">{paper.data.title}</p>
            <p className="text-xs text-ink-muted">{paper.data.exam_body} · {answered} of {questions.length} answered</p>
          </div>
          <div role="timer" aria-live={urgent ? 'assertive' : 'off'} aria-label="Time left"
            className={cn('flex items-center gap-2 rounded-full px-4 py-2 font-display text-lg font-extrabold tabular-nums', urgent ? 'bg-red-50 text-red-700' : 'bg-leaf-50 text-leaf-800')}>
            <Clock className="h-5 w-5" aria-hidden />{left === null ? '--:--' : fmt(left)}
          </div>
          <Button variant="navy" onClick={() => setConfirming(true)} disabled={submit.isPending}>Submit examination</Button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <main className="min-w-0">
          {q && (
            <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-8" aria-labelledby="qtext">
              <p className="text-sm font-semibold text-ink-muted">Question {i + 1} of {questions.length}</p>
              <h1 id="qtext" className="mt-2 whitespace-pre-line font-display text-xl font-bold leading-snug text-navy sm:text-2xl">{q.body}</h1>
              <div role="radiogroup" aria-labelledby="qtext" className="mt-6 grid gap-3">
                {q.options.map((o) => {
                  const on = answers[q.id] === o.id
                  return (
                    <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => choose(o.id)}
                      className={cn('flex min-h-[56px] items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left text-[16px] transition-colors',
                        on ? 'border-brand bg-brand-50' : 'border-line bg-white hover:border-navy')}>
                      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl font-bold', on ? 'bg-brand text-white' : 'bg-surface text-navy')}>{o.label}</span>
                      <span className="text-navy">{o.body}</span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-8 flex items-center justify-between gap-3">
                <Button variant="outline" onClick={() => setI((n) => n - 1)} disabled={i === 0}><ChevronLeft className="h-4 w-4" />Previous</Button>
                {i < questions.length - 1
                  ? <Button variant="secondary" onClick={() => setI((n) => n + 1)}>Next<ChevronRight className="h-4 w-4" /></Button>
                  : <Button onClick={() => setConfirming(true)}>Finish and submit</Button>}
              </div>
            </section>
          )}
          <p className="mt-3 text-center text-xs text-ink-muted">Tip: press A–D to answer and ← → to move between questions. You can change answers until you submit.</p>
        </main>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
            <h2 className="font-display font-bold">Questions</h2>
            <div className="mt-2 flex gap-4 text-xs text-ink-muted">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand" />Answered</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-surface ring-1 ring-line" />Not answered</span>
            </div>
            <nav aria-label="Question navigator" className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
              {questions.map((x, n) => (
                <button key={x.id} type="button" onClick={() => setI(n)} aria-current={n === i ? 'true' : undefined}
                  aria-label={`Question ${n + 1}${answers[x.id] ? ', answered' : ', not answered'}`}
                  className={cn('aspect-square rounded-lg text-sm font-bold',
                    answers[x.id] ? 'bg-brand text-white' : 'bg-surface text-navy ring-1 ring-line',
                    n === i && 'ring-2 ring-leaf ring-offset-2')}>{n + 1}</button>
              ))}
            </nav>
          </div>
        </aside>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy/60 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 id="confirm-title" className="font-display text-xl font-bold">Submit your examination?</h2>
            <p className="mt-2 text-ink-muted">You answered <b className="text-navy">{answered}</b> of {questions.length} questions.
              {answered < questions.length && ` ${questions.length - answered} unanswered question${questions.length - answered > 1 ? 's' : ''} will be marked wrong.`} You can’t change answers after submitting.</p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setConfirming(false)}>Keep working</Button>
              <Button onClick={finish} loading={submit.isPending}>Submit now</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
