import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { materialUrl, useMaterials } from '@/hooks/queries'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState, PageHeader } from '@/components/States'
import { errorMessage } from '@/lib/utils'

const KIND: Record<string, string> = { pdf: 'PDF notes', doc: 'Document', image: 'Image', past_paper: 'Past paper', guide: 'Study guide', other: 'Resource' }

export default function Materials() {
  const q = useMaterials()
  const [course, setCourse] = useState('')
  const [opening, setOpening] = useState<string | null>(null)
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const list = q.data ?? []
  const courses = [...new Map(list.map((m) => [m.course_id, m.course?.title ?? 'Course'])).entries()]
  const shown = course ? list.filter((m) => m.course_id === course) : list

  const open = async (id: string, path: string) => {
    setOpening(id)
    try { window.open(await materialUrl(path), '_blank', 'noopener') } catch (e) { toast.error(errorMessage(e)) } finally { setOpening(null) }
  }

  return (
    <div>
      <PageHeader title="Learning Materials" subtitle="Notes, past papers and study guides for the courses you can access."
        action={courses.length > 1 ? (
          <Select aria-label="Filter by course" className="w-64" value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">All courses</option>{courses.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </Select>) : undefined} />
      {q.isLoading ? <Skeleton className="h-48" /> : shown.length === 0 ? (
        <EmptyState icon={FileText} title="No materials yet" body="When your courses have notes or past papers, they appear here." />
      ) : (
        <Card className="divide-y divide-line">
          {shown.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <FileText className="h-6 w-6 text-brand" aria-hidden />
              <div className="min-w-0 flex-1"><p className="font-semibold text-navy">{m.title}</p><p className="text-sm text-ink-muted">{m.course?.title}</p></div>
              <Badge tone="blue">{KIND[m.kind] ?? 'Resource'}</Badge>
              {m.downloadable
                ? <Button variant="outline" size="sm" loading={opening === m.id} onClick={() => open(m.id, m.storage_path)}><Download className="h-4 w-4" />Open</Button>
                : <span className="text-xs text-ink-muted">View in lesson</span>}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
