-- LifeChanger Tutors — CBT examinations with server-side scoring.
-- Students never read question_options.is_correct directly: they get questions through
-- get_exam_paper() while an attempt is open, and correct answers only through
-- get_attempt_review() after they submit.

create table public.examinations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  exam_body text not null,                  -- WAEC | NECO | JAMB | BECE | Common Entrance | IJMB | ...
  subject_id uuid references public.subjects(id),
  course_id uuid references public.courses(id), -- set when the exam belongs to a paid course
  description text,
  duration_minutes int not null check (duration_minutes between 1 and 600),
  pass_mark int not null default 50 check (pass_mark between 0 and 100),
  shuffle_questions boolean not null default true,
  is_published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null references public.examinations(id) on delete cascade,
  body text not null,
  explanation text,
  position int not null default 0
);
create index questions_exam_idx on public.questions(examination_id, position);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  label char(1) not null check (label in ('A','B','C','D','E')),
  body text not null,
  is_correct boolean not null default false,
  unique (question_id, label)
);
-- exactly one correct option per question
create unique index one_correct_option on public.question_options(question_id) where is_correct;

create table public.examination_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  examination_id uuid not null references public.examinations(id) on delete cascade,
  question_order uuid[] not null,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  status public.attempt_status not null default 'in_progress',
  total_questions int not null,
  correct_count int,
  incorrect_count int,
  unanswered_count int,
  score_percent numeric(5,2),
  time_spent_seconds int
);
create index attempts_user_idx on public.examination_attempts(user_id, started_at desc);

create table public.examination_answers (
  attempt_id uuid not null references public.examination_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  option_id uuid references public.question_options(id),
  answered_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

alter table public.examinations enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.examination_attempts enable row level security;
alter table public.examination_answers enable row level security;

-- Students see the list of published exams; questions and options only through the functions below.
create policy exams_read on public.examinations for select to authenticated
  using (is_published or public.has_role('admin') or public.has_role('instructor'));
create policy questions_staff on public.questions for select to authenticated
  using (public.has_role('admin') or public.has_role('instructor'));
create policy options_staff on public.question_options for select to authenticated
  using (public.has_role('admin') or public.has_role('instructor'));
create policy attempts_read on public.examination_attempts for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
create policy answers_read on public.examination_answers for select to authenticated
  using (exists (select 1 from public.examination_attempts a where a.id = attempt_id and a.user_id = auth.uid()));

create or replace function public.can_take_exam(_exam uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.examinations e where e.id = _exam and e.is_published
                 and (e.course_id is null or public.has_course_access(e.course_id)))
$$;

-- Finish an attempt and score it. Internal: called by submit_exam and when an expired attempt is touched.
create or replace function public._finalise_attempt(_attempt uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.examination_attempts; _correct int; _answered int;
begin
  select * into a from public.examination_attempts where id = _attempt for update;
  if a.status = 'submitted' then return; end if;
  select count(*) filter (where o.is_correct), count(ans.option_id)
    into _correct, _answered
  from public.examination_answers ans
  left join public.question_options o on o.id = ans.option_id
  where ans.attempt_id = _attempt;
  update public.examination_attempts set
    status = 'submitted',
    submitted_at = least(now(), a.deadline_at),
    correct_count = _correct,
    incorrect_count = _answered - _correct,
    unanswered_count = a.total_questions - _answered,
    score_percent = case when a.total_questions = 0 then 0 else round(_correct * 100.0 / a.total_questions, 2) end,
    time_spent_seconds = extract(epoch from (least(now(), a.deadline_at) - a.started_at))::int
  where id = _attempt;
  insert into public.notifications (user_id, kind, title, body, link)
  select a.user_id, 'result', 'Result ready: ' || e.title,
         'You scored ' || round(_correct * 100.0 / greatest(a.total_questions,1)) || '%.',
         '/student/cbt/result/' || a.id
  from public.examinations e where e.id = a.examination_id;
end $$;

-- Start (or resume) an attempt. Returns the attempt id.
create or replace function public.start_exam(_exam uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare _id uuid; _e public.examinations; _order uuid[];
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not public.can_take_exam(_exam) then raise exception 'This examination is not available to you'; end if;
  -- close any open attempt whose time is up
  perform public._finalise_attempt(id) from public.examination_attempts
    where user_id = auth.uid() and examination_id = _exam and status = 'in_progress' and deadline_at <= now();
  select id into _id from public.examination_attempts
    where user_id = auth.uid() and examination_id = _exam and status = 'in_progress' limit 1;
  if _id is not null then return _id; end if;
  select * into _e from public.examinations where id = _exam;
  select case when _e.shuffle_questions then array_agg(id order by random()) else array_agg(id order by position) end
    into _order from public.questions where examination_id = _exam;
  if _order is null then raise exception 'This examination has no questions yet'; end if;
  insert into public.examination_attempts (user_id, examination_id, question_order, deadline_at, total_questions)
  values (auth.uid(), _exam, _order, now() + make_interval(mins => _e.duration_minutes), array_length(_order,1))
  returning id into _id;
  return _id;
end $$;

-- The paper for an open attempt: questions in the attempt's order, options WITHOUT the correct flag,
-- and the student's saved answers.
create or replace function public.get_exam_paper(_attempt uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.examination_attempts; _e public.examinations; _qs jsonb;
begin
  select * into a from public.examination_attempts where id = _attempt and user_id = auth.uid();
  if a.id is null then raise exception 'Attempt not found'; end if;
  if a.status = 'in_progress' and a.deadline_at <= now() then
    perform public._finalise_attempt(_attempt);
    select * into a from public.examination_attempts where id = _attempt;
  end if;
  select * into _e from public.examinations where id = a.examination_id;
  select jsonb_agg(jsonb_build_object(
           'id', q.id, 'body', q.body,
           'selected', (select ans.option_id from public.examination_answers ans where ans.attempt_id = _attempt and ans.question_id = q.id),
           'options', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'body', o.body) order by o.label)
                       from public.question_options o where o.question_id = q.id))
         order by t.ord)
    into _qs
  from unnest(a.question_order) with ordinality as t(qid, ord)
  join public.questions q on q.id = t.qid;
  return jsonb_build_object(
    'attempt_id', a.id, 'status', a.status, 'title', _e.title, 'exam_body', _e.exam_body,
    'deadline_at', a.deadline_at, 'server_now', now(), 'total', a.total_questions,
    'questions', case when a.status = 'in_progress' then coalesce(_qs,'[]'::jsonb) else '[]'::jsonb end);
end $$;

-- Save or change one answer while the attempt is open and in time.
create or replace function public.save_answer(_attempt uuid, _question uuid, _option uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.examination_attempts;
begin
  select * into a from public.examination_attempts where id = _attempt and user_id = auth.uid();
  if a.id is null then raise exception 'Attempt not found'; end if;
  if a.status <> 'in_progress' then raise exception 'This attempt has already been submitted'; end if;
  if a.deadline_at <= now() then perform public._finalise_attempt(_attempt); raise exception 'Time is up'; end if;
  if not (_question = any(a.question_order)) then raise exception 'Question is not part of this attempt'; end if;
  if _option is not null and not exists (select 1 from public.question_options where id = _option and question_id = _question) then
    raise exception 'Option does not belong to this question';
  end if;
  insert into public.examination_answers (attempt_id, question_id, option_id)
  values (_attempt, _question, _option)
  on conflict (attempt_id, question_id) do update set option_id = excluded.option_id, answered_at = now();
end $$;

create or replace function public.submit_exam(_attempt uuid) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.examination_attempts where id = _attempt and user_id = auth.uid()) then
    raise exception 'Attempt not found';
  end if;
  perform public._finalise_attempt(_attempt);
  return _attempt;
end $$;

-- Review after submission: every question with the student's choice, the correct option and the explanation.
create or replace function public.get_attempt_review(_attempt uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.examination_attempts; _e public.examinations; _qs jsonb;
begin
  select * into a from public.examination_attempts where id = _attempt
    and (user_id = auth.uid() or public.is_parent_of(user_id) or public.has_role('admin'));
  if a.id is null then raise exception 'Attempt not found'; end if;
  if a.status = 'in_progress' and a.deadline_at <= now() then
    perform public._finalise_attempt(_attempt); select * into a from public.examination_attempts where id = _attempt;
  end if;
  if a.status <> 'submitted' then raise exception 'Submit the examination to see the review'; end if;
  select * into _e from public.examinations where id = a.examination_id;
  select jsonb_agg(jsonb_build_object(
           'id', q.id, 'body', q.body, 'explanation', q.explanation,
           'selected', ans.option_id,
           'correct', (select o.id from public.question_options o where o.question_id = q.id and o.is_correct),
           'options', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'body', o.body) order by o.label)
                       from public.question_options o where o.question_id = q.id))
         order by t.ord) into _qs
  from unnest(a.question_order) with ordinality as t(qid, ord)
  join public.questions q on q.id = t.qid
  left join public.examination_answers ans on ans.attempt_id = a.id and ans.question_id = q.id;
  return jsonb_build_object(
    'attempt_id', a.id, 'title', _e.title, 'exam_body', _e.exam_body, 'pass_mark', _e.pass_mark,
    'total', a.total_questions, 'correct', a.correct_count, 'incorrect', a.incorrect_count,
    'unanswered', a.unanswered_count, 'score_percent', a.score_percent,
    'time_spent_seconds', a.time_spent_seconds, 'submitted_at', a.submitted_at,
    'questions', coalesce(_qs,'[]'::jsonb));
end $$;

revoke execute on function public._finalise_attempt(uuid) from public, anon, authenticated;
grant execute on function public.start_exam(uuid), public.get_exam_paper(uuid), public.save_answer(uuid,uuid,uuid),
  public.submit_exam(uuid), public.get_attempt_review(uuid), public.can_take_exam(uuid) to authenticated;
