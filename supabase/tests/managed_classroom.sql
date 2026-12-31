-- Run against a disposable database with all migrations applied:
-- psql -v ON_ERROR_STOP=1 -f supabase/tests/managed_classroom.sql
begin;

create function pg_temp.expect_sqlstate(statement text, expected text)
returns void
language plpgsql
as $$
begin
  execute statement;
  raise exception 'Expected SQLSTATE % from %', expected, statement;
exception
  when others then
    if sqlstate <> expected then
      raise;
    end if;
end;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000071', 'classroom-teacher-a@example.test', '{"name":"Teacher A"}'),
  ('00000000-0000-4000-8000-000000000072', 'classroom-teacher-b@example.test', '{"name":"Teacher B"}'),
  ('00000000-0000-4000-8000-000000000073', 'classroom-student-a@example.test', '{"name":"Student A","role":"teacher"}'),
  ('00000000-0000-4000-8000-000000000074', 'classroom-student-b@example.test', '{"name":"Student B"}'),
  ('00000000-0000-4000-8000-000000000075', 'classroom-admin@example.test', '{"name":"Admin"}'),
  ('00000000-0000-4000-8000-000000000076', 'classroom-inactive@example.test', '{"name":"Inactive"}');
update public.profiles set role = 'teacher'
  where auth_user_id in ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000072');
update public.profiles set role = 'admin' where auth_user_id = '00000000-0000-4000-8000-000000000075';
update public.profiles set is_active = false where auth_user_id = '00000000-0000-4000-8000-000000000076';

insert into public.classes (id, name, teacher_id, join_code)
values ('test.managed.legacy-class', 'Legacy Class', 'auth.00000000-0000-4000-8000-000000000071', 'LEG-007');

set local role anon;
select pg_temp.expect_sqlstate('select public.cloud_classroom_state()', '42501');
select pg_temp.expect_sqlstate($sql$select public.cloud_join_class('AM-000000000000')$sql$, '42501');
select pg_temp.expect_sqlstate($sql$select public.cloud_quiz_for_student('test')$sql$, '42501');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000075', true);
do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state#>>'{profile,role}' is distinct from 'admin' or state->'classes' is distinct from '[]'::jsonb then
    raise exception 'Admin state is incorrect';
  end if;
end;
$$;
select pg_temp.expect_sqlstate($sql$select public.cloud_create_class('Admin class')$sql$, '42501');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000076', true);
select pg_temp.expect_sqlstate('select public.cloud_classroom_state()', '42501');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
select pg_temp.expect_sqlstate($sql$select public.cloud_create_class(' ') $sql$, 'PT422');
select set_config('anatomar_test.class_a', public.cloud_create_class('  Classroom A  ')->>'id', true);
select set_config('anatomar_test.code_a', public.cloud_classroom_state()#>>'{classes,0,joinCode}', true);

do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state#>>'{profile,id}' is distinct from 'auth.00000000-0000-4000-8000-000000000071'
    or state#>>'{profile,role}' is distinct from 'teacher'
    or jsonb_array_length(state->'classes') <> 1
    or state#>>'{classes,0,name}' is distinct from 'Classroom A'
    or state#>>'{classes,0,joinCode}' !~ '^AM-[0-9A-F]{12}$' then
    raise exception 'Teacher class state or join code is incorrect';
  end if;
  if exists (select 1 from public.classes where id = current_setting('anatomar_test.class_a')) then
    raise exception 'Managed class is accessible directly';
  end if;
  if not exists (select 1 from public.classes where id = 'test.managed.legacy-class') then
    raise exception 'Legacy class access changed';
  end if;
end;
$$;

select pg_temp.expect_sqlstate(
  $sql$select public.cloud_publish_quiz(current_setting('anatomar_test.class_a'), 'Old deadline',
    now() - interval '1 hour', '[{"prompt":"A?","options":["X","Y"],"correctIndex":0}]')$sql$,
  'PT422'
);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_publish_quiz(current_setting('anatomar_test.class_a'), 'Invalid answer',
    now() + interval '1 hour', '[{"prompt":"A?","options":["X","Y"],"correctIndex":2}]')$sql$,
  'PT422'
);
select set_config('anatomar_test.assignment_a', public.cloud_publish_quiz(
  current_setting('anatomar_test.class_a'), 'Anatomy quiz', now() + interval '1 hour',
  '[{"prompt":"A?","options":["X","Y"],"correctIndex":0},
    {"prompt":"B?","options":["X","Y"],"correctIndex":1},
    {"prompt":"C?","options":["X","Y","Z"],"correctIndex":2}]'
)->>'id', true);
select set_config('anatomar_test.assignment_deadline', public.cloud_publish_quiz(
  current_setting('anatomar_test.class_a'), 'Deadline fixture', now() + interval '1 hour',
  '[{"prompt":"A?","options":["X","Y"],"correctIndex":0}]'
)->>'id', true);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
select set_config('anatomar_test.class_b', public.cloud_create_class('Classroom B')->>'id', true);
select set_config('anatomar_test.code_b', public.cloud_classroom_state()#>>'{classes,0,joinCode}', true);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_publish_quiz(current_setting('anatomar_test.class_a'), 'Other class',
    now() + interval '1 hour', '[{"prompt":"A?","options":["X","Y"],"correctIndex":0}]')$sql$,
  'PT404'
);
do $$
declare
  state jsonb := public.cloud_classroom_state();
begin
  if state->'assignments' is distinct from '[]'::jsonb or jsonb_array_length(state->'classes') <> 1
    or state#>>'{classes,0,id}' is distinct from current_setting('anatomar_test.class_b') then
    raise exception 'Teacher sees another teacher''s classroom or quiz';
  end if;
end;
$$;
reset role;

select set_config('anatomar_test.item_a', i.id, true),
       set_config('anatomar_test.quiz_a', i.content_id, true),
       set_config('anatomar_test.version_a', i.version_id, true)
from public.assignment_items i where i.assignment_id = current_setting('anatomar_test.assignment_a');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000074', true);
select public.cloud_join_class(current_setting('anatomar_test.code_b'));
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_quiz_for_student(current_setting('anatomar_test.assignment_a'))$sql$, 'PT404'
);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_submit_quiz(current_setting('anatomar_test.assignment_a'), '{}')$sql$, 'PT404'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000073', true);
select pg_temp.expect_sqlstate($sql$select public.cloud_create_class('Student class')$sql$, '42501');
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_quiz_for_student(current_setting('anatomar_test.assignment_a'))$sql$, 'PT404'
);
select pg_temp.expect_sqlstate($sql$select public.cloud_join_class('incorrect')$sql$, 'PT422');

do $$
declare
  joined jsonb;
  quiz jsonb;
  state jsonb;
begin
  joined := public.cloud_join_class('  ' || lower(current_setting('anatomar_test.code_a')) || '  ');
  if joined->>'id' <> current_setting('anatomar_test.class_a')
    or public.cloud_join_class(current_setting('anatomar_test.code_a')) <> joined then
    raise exception 'Join is not idempotent or does not normalize the code';
  end if;

  state := public.cloud_classroom_state();
  if state#>>'{profile,role}' is distinct from 'student' or state#>>'{classes,0,joinCode}' is not null
    or state#>>'{classes,0,studentCount}' is distinct from '1' or jsonb_array_length(state->'assignments') <> 2
    or exists (
      select 1 from jsonb_array_elements(state->'assignments') as a
      where a->'result' is distinct from 'null'::jsonb or a->'results' is distinct from 'null'::jsonb
    ) then
    raise exception 'Student class state reveals a join code, gradebook, or incorrect data';
  end if;

  quiz := public.cloud_quiz_for_student(current_setting('anatomar_test.assignment_a'));
  if quiz->>'id' is distinct from current_setting('anatomar_test.assignment_a')
    or jsonb_array_length(quiz->'questions') <> 3
    or exists (
      select 1 from jsonb_array_elements(quiz->'questions') as q
      where q ? 'correctIndex' or not (q ?& array['id', 'prompt', 'options'])
    ) then
    raise exception 'Student quiz projection is invalid or reveals the answer';
  end if;
  perform set_config('anatomar_test.quiz_view', quiz::text, true);

  if exists (select 1 from public.content_versions where id = current_setting('anatomar_test.version_a'))
    or exists (select 1 from public.assignments where id = current_setting('anatomar_test.assignment_a'))
    or exists (select 1 from public.class_members where class_id = current_setting('anatomar_test.class_a')) then
    raise exception 'Managed rows are directly readable';
  end if;
end;
$$;

select pg_temp.expect_sqlstate(
  $sql$insert into public.quiz_attempts (id, student_id, assignment_id, status, result)
    values ('test.managed.forged-attempt', 'auth.00000000-0000-4000-8000-000000000073',
      current_setting('anatomar_test.assignment_a'), 'submitted', '{"score":100}')$sql$, '42501'
);
select pg_temp.expect_sqlstate(
  $sql$insert into public.assignment_progress (id, student_id, assignment_id, item_id)
    values ('test.managed.forged-progress', 'auth.00000000-0000-4000-8000-000000000073',
      current_setting('anatomar_test.assignment_a'), current_setting('anatomar_test.item_a'))$sql$, '42501'
);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_submit_quiz(current_setting('anatomar_test.assignment_a'), '{}')$sql$, 'PT422'
);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_submit_quiz(current_setting('anatomar_test.assignment_a'), '{"a":0,"b":1,"c":0}')$sql$, 'PT422'
);

do $$
declare
  quiz jsonb := current_setting('anatomar_test.quiz_view')::jsonb;
  target text := current_setting('anatomar_test.assignment_a');
  a text := quiz#>>'{questions,0,id}';
  b text := quiz#>>'{questions,1,id}';
  c text := quiz#>>'{questions,2,id}';
  result jsonb;
begin
  perform pg_temp.expect_sqlstate(format(
    'select public.cloud_submit_quiz(%L,%L)', target, jsonb_build_object(a, 0, b, -1, c, 0)
  ), 'PT422');
  perform pg_temp.expect_sqlstate(format(
    'select public.cloud_submit_quiz(%L,%L)', target, jsonb_build_object(a, 0, b, '1', c, 0)
  ), 'PT422');

  result := public.cloud_submit_quiz(target, jsonb_build_object(a, 0, b, 1, c, 0));
  if result is distinct from '{"score":67,"total":3,"correct":2}'::jsonb
    or public.cloud_submit_quiz(target, jsonb_build_object(a, 0, b, 1, c, 2)) <> result then
    raise exception 'Server grade or immutable replay is incorrect';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(public.cloud_classroom_state()->'assignments') as assignments(entry)
    where entry->>'id' = target and entry->'result' = result and entry->'results' = 'null'::jsonb
  ) then
    raise exception 'Student state does not contain their own score';
  end if;
end;
$$;
reset role;

update public.assignments set due_at = now() - interval '1 minute'
where id in (current_setting('anatomar_test.assignment_a'), current_setting('anatomar_test.assignment_deadline'));

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000073', true);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_quiz_for_student(current_setting('anatomar_test.assignment_deadline'))$sql$, 'PT409'
);
select pg_temp.expect_sqlstate(
  $sql$select public.cloud_submit_quiz(current_setting('anatomar_test.assignment_deadline'), '{}')$sql$, 'PT409'
);
do $$
begin
  if public.cloud_submit_quiz(current_setting('anatomar_test.assignment_a'), '{}')
    <> '{"score":67,"total":3,"correct":2}'::jsonb then
    raise exception 'Replay after deadline did not return the previously submitted result';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$
declare
  assignment jsonb;
  rows_affected integer;
begin
  select a into assignment from jsonb_array_elements(public.cloud_classroom_state()->'assignments') as a
  where a->>'id' = current_setting('anatomar_test.assignment_a');
  if assignment is null or assignment->>'status' is distinct from 'closed'
    or assignment->'result' is distinct from 'null'::jsonb or jsonb_array_length(assignment->'results') <> 1
    or assignment#>>'{results,0,studentName}' is distinct from 'Student A'
    or assignment#>>'{results,0,score}' is distinct from '67' then
    raise exception 'Teacher gradebook is incorrect for their own class';
  end if;
  update public.assignments set title = 'Changed directly'
    where id = current_setting('anatomar_test.assignment_a');
  get diagnostics rows_affected = row_count;
  if rows_affected <> 0 then
    raise exception 'Teacher directly changed a managed assignment';
  end if;
end;
$$;
reset role;

do $$
begin
  if (select count(*) from public.quiz_attempts where assignment_id = current_setting('anatomar_test.assignment_a')) <> 1
    or (select count(*) from public.assignment_progress where assignment_id = current_setting('anatomar_test.assignment_a')
        and completed_at is not null) <> 1
    or exists (select 1 from public.quiz_attempts where assignment_id = current_setting('anatomar_test.assignment_deadline')) then
    raise exception 'Submission did not persist a single attempt and progress, or recorded a late submission';
  end if;
end;
$$;

rollback;
