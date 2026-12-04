import { Construction } from 'lucide-react'
import { buttonClass } from '@/components/ui/button'
import { PageHeader } from '@/components/States'

/** Honest placeholder for sections that ship in a later phase — no fake controls. */
export default function ComingSoon({ title, phase, body, showSiteLink }: { title: string; phase: string; body: string; showSiteLink?: boolean }) {
  const site = import.meta.env.VITE_PUBLIC_SITE_URL ?? 'https://lifechangertutors.com'
  return (
    <div>
      <PageHeader title={title} />
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-line bg-white px-6 py-16 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface text-brand"><Construction className="h-7 w-7" aria-hidden /></span>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600">{phase}</span>
        <p className="max-w-lg text-ink-muted">{body}</p>
        {showSiteLink && (
          <div className="flex flex-wrap justify-center gap-3">
            <a href={`${site}/#tutors`} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>Browse tutors on the website</a>
            <a href="https://wa.me/2348061285313?text=Hello%20LifeChanger%20Tutors%2C%20I%20want%20to%20book%20a%20tutor." target="_blank" rel="noopener noreferrer" className={buttonClass('primary')}>Book on WhatsApp</a>
          </div>
        )}
      </div>
    </div>
  )
}
