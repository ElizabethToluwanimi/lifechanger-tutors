-- LifeChanger Tutors — Phase 1/2 core schema (student side)
-- Users, roles, academic content, access entitlements, progress, payments (read side),
-- tutoring bookings (read side), notifications and certificates.
-- Money is stored in kobo (integer). Times are timestamptz.

create extension if not exists pgcrypto;

-- ───────────────────────── Enums ─────────────────────────
create type public.app_role as enum ('student','parent','tutor','instructor','admin');
create type public.entitlement_scope as enum ('course','all_courses');
create type public.entitlement_status as enum ('active','suspended','revoked');
create type public.purchase_status as enum ('pending','paid','failed','refunded');
create type public.purchase_kind as enum ('course','package','plan','exam_package');
create type public.attempt_status as enum ('in_progress','submitted');
create type public.booking_status as enum ('pending_payment','pending_tutor_confirmation','confirmed','reschedule_requested','in_progress','completed','cancelled','disputed','refunded');
create type public.lesson_mode as enum ('online','physical');
create type public.video_provider as enum ('url','bunny','mux','youtube');

-- ───────────────────────── Helpers ─────────────────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── Users ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  avatar_url text,
  school text,
  education_level text,
  class_name text,
  subjects_of_interest text[] not null default '{}',
  exam_targets text[] not null default '{}',
  timezone text not null default 'Africa/Lagos',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.parent_student_links (
  parent_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id),
  check (parent_id <> student_id)
);

create or replace function public.has_role(_role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = _role)
$$;

create or replace function public.is_parent_of(_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parent_student_links
                 where parent_id = auth.uid() and student_id = _student and approved)
$$;

-- New sign-ups: create a profile and give the role they chose (student or parent only;
-- tutor, instructor and admin roles are granted by an administrator).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare _role public.app_role;
begin
  _role := case when new.raw_user_meta_data->>'role' = 'parent' then 'parent'::public.app_role else 'student'::public.app_role end;
  insert into public.profiles (id, full_name, email, phone, education_level, class_name)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name',''),
          new.email,
          new.raw_user_meta_data->>'phone',
          new.raw_user_meta_data->>'education_level',
          new.raw_user_meta_data->>'class_name');
  insert into public.user_roles (user_id, role) values (new.id, _role);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────────────────── Academic structure ─────────────────────────
create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  position int not null default 0
);
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete cascade,
  name text not null,
  position int not null default 0,
  unique (programme_id, name)
);
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete cascade,
  name text not null,
  unique (programme_id, name)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  objectives text[] not null default '{}',
  programme_id uuid not null references public.programmes(id),
  class_id uuid references public.classes(id),
  department_id uuid references public.departments(id),
  subject_id uuid references public.subjects(id),
  exam_body text,
  course_type text not null default 'subject' check (course_type in ('subject','package','exam')),
  instructor_id uuid references auth.users(id),
  instructor_name text,
  thumbnail_url text,
  price_kobo int not null default 0 check (price_kobo >= 0),
  access_days int check (access_days is null or access_days > 0), -- null = lifetime when bought alone
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index courses_programme_idx on public.courses(programme_id) where is_published;
create trigger courses_updated before update on public.courses for each row execute function public.set_updated_at();

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  position int not null default 0
);
create index course_modules_course_idx on public.course_modules(course_id, position);

-- Lesson metadata is public for published courses (so the curriculum shows on the course page);
-- the video reference lives in lesson_media and is only readable with access.
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  description text not null default '',
  duration_seconds int not null default 0,
  position int not null default 0,
  is_preview boolean not null default false
);
create index lessons_module_idx on public.lessons(module_id, position);
create index lessons_course_idx on public.lessons(course_id);

create table public.lesson_media (
  lesson_id uuid primary key references public.lessons(id) on delete cascade,
  provider public.video_provider not null default 'url',
  video_ref text not null  -- a URL (provider 'url'), or the provider's video id / library path
);

create table public.learning_materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  title text not null,
  kind text not null default 'pdf' check (kind in ('pdf','doc','image','past_paper','guide','other')),
  storage_path text not null, -- path inside the private "learning-materials" bucket: <course_id>/<file>
  downloadable boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Plans, purchases, entitlements ─────────────────────────
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,         -- monthly | termly | annual
  name text not null,
  price_kobo int not null check (price_kobo >= 0),
  duration_days int not null check (duration_days > 0),
  is_active boolean not null default true
);

create table public.course_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price_kobo int not null,
  access_days int,
  is_published boolean not null default false
);
create table public.course_package_items (
  package_id uuid references public.course_packages(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  primary key (package_id, course_id)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.purchase_kind not null,
  course_id uuid references public.courses(id),
  package_id uuid references public.course_packages(id),
  plan_id uuid references public.subscription_plans(id),
  amount_kobo int not null,
  currency text not null default 'NGN',
  status public.purchase_status not null default 'pending',
  paystack_reference text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index purchases_user_idx on public.purchases(user_id, created_at desc);

-- One row per thing bought (or granted). Never a global flag.
create table public.access_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope public.entitlement_scope not null,
  course_id uuid references public.courses(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id),
  label text not null,                       -- what the student sees, e.g. "Mathematics (SS2) — Monthly"
  starts_at timestamptz not null default now(),
  expires_at timestamptz,                    -- null = lifetime
  status public.entitlement_status not null default 'active',
  source_purchase_id uuid references public.purchases(id),
  granted_by uuid references auth.users(id), -- set when an admin grants manually
  created_at timestamptz not null default now(),
  check ((scope = 'course' and course_id is not null) or (scope = 'all_courses' and course_id is null))
);
create index entitlements_user_idx on public.access_entitlements(user_id, status, expires_at);

create or replace function public.has_course_access(_course uuid, _user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.access_entitlements e
    where e.user_id = _user and e.status = 'active'
      and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())
      and (e.scope = 'all_courses' or e.course_id = _course)
  )
$$;

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  purchase_id uuid references public.purchases(id),
  booking_id uuid,
  reference text unique not null,
  amount_kobo int not null,
  currency text not null default 'NGN',
  status text not null check (status in ('success','failed','abandoned','reversed')),
  channel text,
  purpose text not null check (purpose in ('course','package','plan','exam_package','tutoring')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index payments_user_idx on public.payment_transactions(user_id, created_at desc);

-- ───────────────────────── Progress ─────────────────────────
create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  last_position_seconds int not null default 0 check (last_position_seconds >= 0),
  seconds_watched int not null default 0 check (seconds_watched >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_course_idx on public.lesson_progress(user_id, course_id, updated_at desc);

-- Students write progress through this function so they can only record it for lessons they can open,
-- and watched time only ever grows by a sensible amount per call.
create or replace function public.record_lesson_progress(_lesson uuid, _position int, _watched_delta int, _completed boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare _course uuid; _preview boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select course_id, is_preview into _course, _preview from public.lessons where id = _lesson;
  if _course is null then raise exception 'Lesson not found'; end if;
  if not (_preview or public.has_course_access(_course)) then raise exception 'No access to this course'; end if;
  insert into public.lesson_progress as lp (user_id, lesson_id, course_id, last_position_seconds, seconds_watched, completed_at)
  values (auth.uid(), _lesson, _course, greatest(_position,0), least(greatest(_watched_delta,0),120), case when _completed then now() end)
  on conflict (user_id, lesson_id) do update set
    last_position_seconds = greatest(excluded.last_position_seconds, 0),
    seconds_watched = lp.seconds_watched + least(greatest(_watched_delta,0),120),
    completed_at = coalesce(lp.completed_at, case when _completed then now() end),
    updated_at = now();
end $$;

-- Progress per course for the signed-in student (courses they can access or have started).
create or replace function public.my_course_progress()
returns table (course_id uuid, total_lessons int, completed_lessons int, seconds_watched int,
               last_lesson_id uuid, last_accessed_at timestamptz, has_access boolean)
language sql stable security definer set search_path = public as $$
  with mine as (
    select c.id from public.courses c
    where c.is_published and (public.has_course_access(c.id)
       or exists (select 1 from public.lesson_progress p where p.user_id = auth.uid() and p.course_id = c.id))
  )
  select m.id,
         (select count(*)::int from public.lessons l where l.course_id = m.id),
         (select count(*)::int from public.lesson_progress p where p.user_id = auth.uid() and p.course_id = m.id and p.completed_at is not null),
         coalesce((select sum(p.seconds_watched)::int from public.lesson_progress p where p.user_id = auth.uid() and p.course_id = m.id),0),
         (select p.lesson_id from public.lesson_progress p where p.user_id = auth.uid() and p.course_id = m.id order by p.updated_at desc limit 1),
         (select max(p.updated_at) from public.lesson_progress p where p.user_id = auth.uid() and p.course_id = m.id),
         public.has_course_access(m.id)
  from mine m
$$;

-- ───────────────────────── Tutoring (student read side; marketplace is Phase 3) ─────────────────────────
create table public.tutor_bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id),
  tutor_id uuid not null references auth.users(id),
  tutor_name text not null,
  subject text not null,
  level text,
  mode public.lesson_mode not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'Africa/Lagos',
  hourly_rate_kobo int not null,
  total_kobo int not null,
  status public.booking_status not null default 'pending_payment',
  meeting_link text,
  location_text text,
  notes text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index bookings_student_idx on public.tutor_bookings(student_id, starts_at);

-- ───────────────────────── Notifications & certificates ─────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'general',
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  course_id uuid not null references public.courses(id),
  certificate_code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  student_name text not null,
  course_title text not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.parent_student_links enable row level security;
alter table public.programmes enable row level security;
alter table public.classes enable row level security;
alter table public.departments enable row level security;
alter table public.subjects enable row level security;
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_media enable row level security;
alter table public.learning_materials enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.course_packages enable row level security;
alter table public.course_package_items enable row level security;
alter table public.purchases enable row level security;
alter table public.access_entitlements enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.tutor_bookings enable row level security;
alter table public.notifications enable row level security;
alter table public.certificates enable row level security;

-- profiles: own row (read/update), linked parents read, admins read all.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_parent_of(id) or public.has_role('admin'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role('admin'));

create policy links_select on public.parent_student_links for select to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid() or public.has_role('admin'));
create policy links_parent_request on public.parent_student_links for insert to authenticated
  with check (parent_id = auth.uid() and approved = false and public.has_role('parent'));
create policy links_student_approve on public.parent_student_links for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

-- public catalogue
create policy programmes_read on public.programmes for select to anon, authenticated using (true);
create policy classes_read on public.classes for select to anon, authenticated using (true);
create policy departments_read on public.departments for select to anon, authenticated using (true);
create policy subjects_read on public.subjects for select to anon, authenticated using (true);
create policy plans_read on public.subscription_plans for select to anon, authenticated using (is_active);
create policy packages_read on public.course_packages for select to anon, authenticated using (is_published);
create policy package_items_read on public.course_package_items for select to anon, authenticated using (true);
create policy courses_read on public.courses for select to anon, authenticated
  using (is_published or public.has_role('admin') or instructor_id = auth.uid());
create policy modules_read on public.course_modules for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and (c.is_published or public.has_role('admin') or c.instructor_id = auth.uid())));
create policy lessons_read on public.lessons for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and (c.is_published or public.has_role('admin') or c.instructor_id = auth.uid())));

-- protected content
create policy media_read on public.lesson_media for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id
                 and (l.is_preview or public.has_course_access(l.course_id) or public.has_role('admin'))));
create policy materials_read on public.learning_materials for select to authenticated
  using (public.has_course_access(course_id) or public.has_role('admin'));

-- the student's own records (writes happen in server functions / Edge Functions with the service role)
create policy purchases_own on public.purchases for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
create policy entitlements_own on public.access_entitlements for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
create policy payments_own on public.payment_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
create policy progress_own on public.lesson_progress for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
create policy bookings_student on public.tutor_bookings for select to authenticated
  using (student_id = auth.uid() or tutor_id = auth.uid() or public.is_parent_of(student_id) or public.has_role('admin'));
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy certificates_own on public.certificates for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));

-- Students may only change read_at on notifications and their own profile fields.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone, avatar_url, school, education_level, class_name, subjects_of_interest, exam_targets, timezone)
  on public.profiles to authenticated;

-- Public certificate check (code → name, course, date only).
create or replace function public.verify_certificate(_code text)
returns table (student_name text, course_title text, issued_at timestamptz)
language sql stable security definer set search_path = public as $$
  select student_name, course_title, issued_at from public.certificates where certificate_code = upper(trim(_code))
$$;

grant execute on function public.verify_certificate(text) to anon, authenticated;
grant execute on function public.record_lesson_progress(uuid,int,int,boolean) to authenticated;
grant execute on function public.my_course_progress() to authenticated;
grant execute on function public.has_course_access(uuid,uuid) to authenticated;
revoke execute on function public.has_course_access(uuid,uuid) from anon;

-- ───────────────────────── Storage: private learning materials ─────────────────────────
insert into storage.buckets (id, name, public) values ('learning-materials','learning-materials', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars','avatars', true)
  on conflict (id) do nothing;

-- files are stored as <course_id>/<filename>; students with access can create signed URLs to read them
create policy materials_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'learning-materials'
         and exists (select 1 from public.learning_materials m
                     where m.storage_path = name and m.downloadable and public.has_course_access(m.course_id)));
create policy avatars_own_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
