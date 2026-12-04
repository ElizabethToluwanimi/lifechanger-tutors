-- DEVELOPMENT ONLY — gives one test student account sample records so every dashboard
-- panel has something to show. Run in the Supabase SQL editor after signing up a test user.
-- Replace the email on the next line. Never run this on production data.
do $$
declare
  _email text := 'student@example.com';
  _uid uuid; _plan uuid; _p uuid; _pay uuid;
begin
  select id into _uid from auth.users where email = _email;
  if _uid is null then raise exception 'Sign up % first', _email; end if;

  -- Two independent entitlements: Physics for 30 days, English for 120 days.
  insert into public.purchases (user_id, kind, course_id, amount_kobo, status, paystack_reference, paid_at)
  values (_uid,'course',(select id from public.courses where slug='ss2-physics'),250000,'paid','DEMO-'||substr(md5(random()::text),1,10),now() - interval '25 days')
  returning id into _p;
  insert into public.access_entitlements (user_id, scope, course_id, label, starts_at, expires_at, source_purchase_id)
  values (_uid,'course',(select id from public.courses where slug='ss2-physics'),'SS2 Physics — 30 days',now() - interval '25 days', now() + interval '5 days', _p);
  insert into public.payment_transactions (user_id, purchase_id, reference, amount_kobo, status, channel, purpose, paid_at)
  values (_uid,_p,(select paystack_reference from public.purchases where id=_p),250000,'success','card','course',now() - interval '25 days');

  insert into public.purchases (user_id, kind, course_id, amount_kobo, status, paystack_reference, paid_at)
  values (_uid,'course',(select id from public.courses where slug='jamb-english'),400000,'paid','DEMO-'||substr(md5(random()::text),1,10),now() - interval '3 days')
  returning id into _p;
  insert into public.access_entitlements (user_id, scope, course_id, label, starts_at, expires_at, source_purchase_id)
  values (_uid,'course',(select id from public.courses where slug='jamb-english'),'JAMB Use of English — 120 days',now() - interval '3 days', now() + interval '117 days', _p);
  insert into public.payment_transactions (user_id, purchase_id, reference, amount_kobo, status, channel, purpose, paid_at)
  values (_uid,_p,(select paystack_reference from public.purchases where id=_p),400000,'success','bank_transfer','course',now() - interval '3 days');

  -- Some progress
  perform set_config('request.jwt.claim.sub', _uid::text, true);
  insert into public.lesson_progress (user_id, lesson_id, course_id, last_position_seconds, seconds_watched, completed_at, updated_at)
  select _uid, l.id, l.course_id, l.duration_seconds, l.duration_seconds, now() - interval '2 days', now() - interval '2 days'
  from public.lessons l join public.courses c on c.id = l.course_id
  where c.slug = 'ss2-physics' and l.position <= 2 and l.module_id in (select id from public.course_modules where course_id = c.id and position <= 1);
  insert into public.lesson_progress (user_id, lesson_id, course_id, last_position_seconds, seconds_watched, updated_at)
  select _uid, l.id, l.course_id, 5, 240, now() - interval '1 hour'
  from public.lessons l join public.courses c on c.id = l.course_id
  join public.course_modules m on m.id = l.module_id
  where c.slug = 'ss2-physics' and m.position = 2 and l.position = 2;

  -- An upcoming tutoring session (the tutor here is the same test account, only for display)
  insert into public.tutor_bookings (student_id, tutor_id, tutor_name, subject, level, mode, starts_at, ends_at, hourly_rate_kobo, total_kobo, status, meeting_link)
  values (_uid, _uid, 'Demo Tutor', 'Further Mathematics', 'SS2', 'online',
          date_trunc('day', now()) + interval '4 days 16 hours', date_trunc('day', now()) + interval '4 days 18 hours',
          500000, 1000000, 'confirmed', null);

  insert into public.notifications (user_id, kind, title, body, link, created_at) values
   (_uid,'payment','Payment received','₦4,000 for JAMB Use of English. Access runs for 120 days.','/student/subscriptions', now() - interval '3 days'),
   (_uid,'booking','Tutor session confirmed','Further Mathematics, online, in 4 days at 4:00 PM.','/student/bookings', now() - interval '1 day'),
   (_uid,'expiry','SS2 Physics access ends in 5 days','Renew to keep watching lessons.','/student/subscriptions', now() - interval '2 hours');
end $$;
