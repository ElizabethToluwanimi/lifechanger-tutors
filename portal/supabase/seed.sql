-- LifeChanger Tutors — seed data.
-- Programmes, classes, subjects and plans are real structure from the academy brief.
-- Courses, lessons, videos and the practice exam below are DEMONSTRATION content to test the
-- dashboard; replace them with the academy's own lessons before launch.

insert into public.programmes (slug, name, position) values
 ('primary','Primary School',1),('jss','Junior Secondary School',2),('sss','Senior Secondary School',3),
 ('university','University / Undergraduate',4),('exam','Examination Preparation',5);

insert into public.classes (programme_id, name, position)
select p.id, c.name, c.pos from public.programmes p
join (values
 ('primary','Primary 1',1),('primary','Primary 2',2),('primary','Primary 3',3),('primary','Primary 4',4),('primary','Primary 5',5),('primary','Primary 6',6),
 ('jss','JSS 1',1),('jss','JSS 2',2),('jss','JSS 3',3),
 ('sss','SS1',1),('sss','SS2',2),('sss','SS3',3),
 ('university','200 Level',1),('university','400 Level',2)
) as c(prog,name,pos) on c.prog = p.slug;

insert into public.departments (programme_id, name)
select id, d from public.programmes, unnest(array['Science','Social Science / Commercial','Arts']) d where slug = 'sss';

insert into public.subjects (slug, name) values
 ('mathematics','Mathematics'),('english','English Language'),('verbal-reasoning','Verbal Reasoning'),
 ('quantitative-reasoning','Quantitative Reasoning'),('basic-science','Basic Science'),('digital-technology','Digital Technology'),
 ('social-studies','Social Studies'),('physics','Physics'),('chemistry','Chemistry'),('biology','Biology'),
 ('further-mathematics','Further Mathematics'),('commerce','Commerce'),('financial-accounting','Financial Accounting'),
 ('marketing','Marketing'),('literature','Literature in English'),('crs','Christian Religious Studies'),('government','Government'),
 ('algebra','Algebra'),('statistics','Statistics'),('calculus','Calculus'),('differential-equations','Differential Equations');

insert into public.subscription_plans (code, name, price_kobo, duration_days) values
 ('monthly','Monthly',500000,30),('termly','Termly (3 months)',1000000,91),('annual','Annual',3500000,365);

-- ── Demonstration courses ──
with p as (select slug, id from public.programmes), c as (select name, id from public.classes), s as (select slug, id from public.subjects),
d as (select id from public.departments where name = 'Science')
insert into public.courses (slug, title, description, objectives, programme_id, class_id, department_id, subject_id, exam_body, instructor_name, price_kobo, access_days, is_published)
values
 ('ss2-physics','SS2 Physics: Mechanics & Motion','Motion, Newton''s laws, work, energy and power with worked WAEC-style calculations. (Demo course)',
   array['Describe motion with equations','Apply Newton''s three laws','Solve work, energy and power problems'],
   (select id from p where slug='sss'),(select id from c where name='SS2'),(select id from d),(select id from s where slug='physics'),'WAEC','LifeChanger Tutors',250000,30,true),
 ('ss2-mathematics','SS2 Mathematics','Quadratic equations, indices, logarithms and sequences. (Demo course)',
   array['Solve quadratic equations three ways','Use laws of indices and logarithms','Find nth terms of sequences'],
   (select id from p where slug='sss'),(select id from c where name='SS2'),null,(select id from s where slug='mathematics'),'WAEC','LifeChanger Tutors',250000,30,true),
 ('jamb-english','JAMB Use of English','Lexis and structure, comprehension and oral English for UTME. (Demo course)',
   array['Answer lexis and structure questions quickly','Read comprehension passages for detail','Master oral English sounds'],
   (select id from p where slug='exam'),null,null,(select id from s where slug='english'),'JAMB','LifeChanger Tutors',400000,120,true);

-- modules and lessons
with m(course, title, pos) as (values
 ('ss2-physics','Motion and Kinematics',1),('ss2-physics','Newton''s Laws of Motion',2),('ss2-physics','Work, Energy and Power',3),
 ('ss2-mathematics','Quadratic Equations',1),('ss2-mathematics','Indices and Logarithms',2),
 ('jamb-english','Lexis and Structure',1),('jamb-english','Comprehension',2))
insert into public.course_modules (course_id, title, position)
select c.id, m.title, m.pos from m join public.courses c on c.slug = m.course;

with l(course, module, title, secs, pos, preview) as (values
 ('ss2-physics','Motion and Kinematics','Distance, displacement, speed and velocity',540,1,true),
 ('ss2-physics','Motion and Kinematics','Equations of uniformly accelerated motion',720,2,false),
 ('ss2-physics','Newton''s Laws of Motion','Newton''s first law and inertia',480,1,false),
 ('ss2-physics','Newton''s Laws of Motion','F = ma: Newton''s second law',660,2,false),
 ('ss2-physics','Newton''s Laws of Motion','Action and reaction',420,3,false),
 ('ss2-physics','Work, Energy and Power','Work done by a force',600,1,false),
 ('ss2-mathematics','Quadratic Equations','Solving by factorisation',600,1,true),
 ('ss2-mathematics','Quadratic Equations','Completing the square',660,2,false),
 ('ss2-mathematics','Quadratic Equations','The quadratic formula',600,3,false),
 ('ss2-mathematics','Indices and Logarithms','Laws of indices',540,1,false),
 ('jamb-english','Lexis and Structure','Synonyms and antonyms',480,1,true),
 ('jamb-english','Lexis and Structure','Concord and tenses',600,2,false),
 ('jamb-english','Comprehension','Reading for the main idea',540,1,false))
insert into public.lessons (course_id, module_id, title, duration_seconds, position, is_preview, description)
select c.id, cm.id, l.title, l.secs, l.pos, l.preview, 'Demo lesson — replace with the academy''s recorded lesson.'
from l join public.courses c on c.slug = l.course
join public.course_modules cm on cm.course_id = c.id and cm.title = l.module;

-- Demo video: a public sample clip so the player and progress tracking can be tested.
insert into public.lesson_media (lesson_id, provider, video_ref)
select id, 'url', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' from public.lessons;

-- ── Demonstration CBT: JAMB Mathematics practice (10 questions) ──
with e as (
  insert into public.examinations (title, exam_body, subject_id, description, duration_minutes, pass_mark, is_published)
  values ('JAMB Mathematics Practice Test 1','JAMB',(select id from public.subjects where slug='mathematics'),
          'Ten UTME-style questions. Demo practice test.', 15, 50, true)
  returning id
), q(pos, body, expl, a, b, c, d, ans) as (values
 (1,'If 3x − 7 = 2x + 5, find x.','Subtract 2x from both sides: x − 7 = 5, so x = 12.','2','12','−2','5','B'),
 (2,'Simplify 2³ × 2⁴.','Add the indices: 2³⁺⁴ = 2⁷ = 128.','64','128','256','32','B'),
 (3,'Find the roots of x² − 5x + 6 = 0.','(x − 2)(x − 3) = 0, so x = 2 or 3.','2 and 3','−2 and −3','1 and 6','−1 and 6','A'),
 (4,'Evaluate log₁₀ 1000.','10³ = 1000, so log₁₀ 1000 = 3.','2','3','10','100','B'),
 (5,'The mean of 4, 6, 8, 10 and 12 is','Sum = 40; 40 ÷ 5 = 8.','6','7','8','9','C'),
 (6,'Express 0.000345 in standard form.','Move the decimal point 4 places: 3.45 × 10⁻⁴.','3.45 × 10⁻³','3.45 × 10⁻⁴','34.5 × 10⁻⁵','3.45 × 10⁴','B'),
 (7,'Find the 10th term of the sequence 3, 7, 11, 15, …','a = 3, d = 4: T₁₀ = 3 + 9 × 4 = 39.','39','43','40','35','A'),
 (8,'A trader sells a radio for ₦12,000 at a profit of 20%. Find the cost price.','Cost = 12,000 ÷ 1.2 = ₦10,000.','₦9,600','₦10,000','₦14,400','₦11,000','B'),
 (9,'If y varies directly as x and y = 12 when x = 3, find y when x = 5.','k = 12 ÷ 3 = 4, so y = 4 × 5 = 20.','15','20','24','36','B'),
 (10,'Find the area of a circle of radius 7 cm. (Take π = 22/7)','A = πr² = 22/7 × 49 = 154 cm².','44 cm²','154 cm²','308 cm²','22 cm²','B')
), qi as (
  insert into public.questions (examination_id, body, explanation, position)
  select (select id from e), q.body, q.expl, q.pos from q
  returning id, position
)
insert into public.question_options (question_id, label, body, is_correct)
select qi.id, o.label, o.body, o.label = q.ans
from qi join q on q.pos = qi.position
cross join lateral (values ('A', q.a), ('B', q.b), ('C', q.c), ('D', q.d)) as o(label, body);
