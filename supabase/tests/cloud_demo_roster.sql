-- Run on a disposable database after cloud-demo-seed.mjs.
begin;

do $$
declare
  teacher_count integer;
  student_count integer;
  grade_count integer;
  score_count integer;
begin
  select count(*) filter (where p.role = 'teacher'), count(*) filter (where p.role = 'student')
    into teacher_count, student_count
  from public.profiles p join auth.users u on u.id = p.auth_user_id
  where u.raw_app_meta_data->>'anatomar_seed' = 'anatomar-cse122-cloud' and p.is_active;
  if teacher_count <> 3 or student_count <> 24 then raise exception 'Unexpected Auth roster'; end if;
  if (select count(*) from public.classes where id like 'classroom.demo-cloud.%') <> 5
    or (select count(distinct teacher_id) from public.classes where id like 'classroom.demo-cloud.%') <> 3
    or (select count(*) from public.class_members where class_id like 'classroom.demo-cloud.%') <> 35
    or (select count(*) from public.assignments where id like 'classroom.demo-cloud.%') <> 15 then
    raise exception 'Unexpected classroom, enrollment or assignment counts';
  end if;
  if (select count(*) from public.assignments where id like 'classroom.demo-cloud.%' and status = 'closed') <> 5
    or (select count(*) from public.assignments where id like 'classroom.demo-cloud.%'
      and status = 'assigned' and due_at > now()) <> 10 then
    raise exception 'Expected both open and closed assignments';
  end if;

  select count(*), count(distinct result->>'score') into grade_count, score_count
  from public.quiz_attempts where assignment_id like 'classroom.demo-cloud.%' and status = 'submitted';
  if grade_count <> 45 or score_count < 5 then raise exception 'Class grades are missing or lack variety'; end if;
  if exists (
    select 1 from public.quiz_attempts r
    join public.assignments a on a.id = r.assignment_id
    join public.content_versions v on v.id = r.version_id
    cross join lateral (
      select count(*) as total, count(*) filter (
        where q->'options'->((r.answers->>(q->>'id'))::integer)->>'id' = q->>'correctOptionId'
      ) as correct from jsonb_array_elements(v.questions) q
    ) g
    where a.id like 'classroom.demo-cloud.%'
      and (
        r.id <> a.id || '.' || r.student_id or r.submitted_at not between a.starts_at and a.due_at
        or g.total <> (r.result->>'total')::integer or g.correct <> (r.result->>'correct')::integer
        or round(100.0 * g.correct / g.total)::integer <> (r.result->>'score')::integer
        or not exists (select 1 from public.class_members m where m.class_id = a.class_id and m.student_id = r.student_id)
        or not exists (select 1 from public.assignment_progress p where p.id = r.id and p.item_id = r.item_id)
      )
  ) then raise exception 'A grade disagrees with its pinned answers, enrollment or completion'; end if;
  if (select count(*) from public.quiz_attempts where id like 'quiz.study.cloud-demo.%') <> 69
    or (select count(*) from public.memorized_markers where id like 'memory.cloud-demo.%' and active) <> 234
    or (select count(*) from public.flashcard_reviews where id like 'cloudflash.cloud-demo.%') <> 21
    or (select count(distinct status) from public.flashcard_reviews where id like 'cloudflash.cloud-demo.%') <> 2 then
    raise exception 'Study history, memorization or flashcard progress is incomplete';
  end if;
end;
$$;

select set_config('demo_roster.teacher', auth_user_id::text, true)
from public.profiles where email = 'cloud.teacher.02@anatomar.test';
select set_config('demo_roster.active', auth_user_id::text, true)
from public.profiles where email = 'cloud.student.02@anatomar.test';
select set_config('demo_roster.new', auth_user_id::text, true)
from public.profiles where email = 'cloud.student.03@anatomar.test';

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('demo_roster.teacher'), true);
do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state#>>'{profile,role}' <> 'teacher' or jsonb_array_length(state->'classes') <> 2
    or exists (select 1 from jsonb_array_elements(state->'classes') c
      where c->>'id' not in ('classroom.demo-cloud.head-neck', 'classroom.demo-cloud.review'))
    or not exists (select 1 from jsonb_array_elements(state->'assignments') a
      where jsonb_array_length(a->'results') > 1) then
    raise exception 'Teacher state must contain only their own classrooms and grades';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('demo_roster.active'), true);
do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state#>>'{profile,role}' <> 'student' or jsonb_array_length(state->'classes') <> 2
    or not exists (select 1 from jsonb_array_elements(state->'assignments') a
      where jsonb_typeof(a->'result') = 'object')
    or not exists (select 1 from jsonb_array_elements(state->'assignments') a
      where a->>'status' = 'assigned' and jsonb_typeof(a->'result') = 'null')
    or exists (select 1 from jsonb_array_elements(state->'assignments') a
      where jsonb_typeof(a->'results') <> 'null')
    or not exists (select 1 from public.cloud_memory_progress() where memorized > 0)
    or not exists (select 1 from jsonb_array_elements(public.cloud_flashcards()) deck
      where deck->>'id' = 'flash.cloud.seed.systems' and deck->'ratings' <> '{}'::jsonb) then
    raise exception 'Expected a partially active student with only their own progress';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('demo_roster.new'), true);
do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state#>>'{classes,0,id}' <> 'classroom.demo-cloud.cse122'
    or exists (select 1 from jsonb_array_elements(state->'assignments') a
      where jsonb_typeof(a->'result') <> 'null')
    or exists (select 1 from public.cloud_memory_progress() where memorized <> 0)
    or jsonb_array_length(public.cloud_quiz_bank()->'history') <> 0 then
    raise exception 'New student should see assignments and empty personal progress';
  end if;
end;
$$;

rollback;
