# LifeChanger Tutors

Quality Education Without Boundaries — LMS, CBT practice and tutor marketplace for
LifeChanger Online Academy, Jos (LifeChangerTutors.com).

| Folder | What it is | Vercel project settings |
|---|---|---|
| `website/` | Public marketing site (static HTML, no build) | Root Directory `website`, Framework *Other*, no build command |
| `portal/` | Student portal — React + TypeScript + Tailwind + Supabase | Root Directory `portal`, Framework *Vite*; env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

Database migrations and seed data live in `portal/supabase/`. Setup steps: `portal/README.md`.

## Build phases
1. Brand, public website — **done** (`website/`)
2. Student dashboard, LMS, CBT — **in progress** (`portal/`)
3. Tutor marketplace
4. Paystack payments, commissions, payouts
5. Assignments, certificates
6. Parent portal, notifications, integrations

Never commit `.env` files or the Supabase service-role key.
