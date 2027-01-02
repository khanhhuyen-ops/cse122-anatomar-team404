-- Requires the baseline and supplemental Cloud demo seeds in a disposable database.
begin;

create function pg_temp.expect_state(statement text, expected text)
returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Expected SQLSTATE %', expected;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000187', 'bank-peer@example.test'),
  ('00000000-0000-4000-8000-000000000188', 'bank-reviewer@example.test');
update public.profiles set role = 'admin' where auth_user_id = '00000000-0000-4000-8000-000000000188';
select set_config('bank.teacher', auth_user_id::text, true) from public.profiles where email = 'cloud.teacher@anatomar.test';
select set_config('bank.student', auth_user_id::text, true) from public.profiles where email = 'cloud.student@anatomar.test';

do $$
begin
  if (select count(*) from public.quizzes where id like 'quiz.cloud.seed.%') <> 11
    or (select count(*) from public.quiz_attempts where id like 'quiz.study.seed.%') <> 8
    or (select count(*) from public.assignment_items
        where assignment_id in ('demo.assignment.circulatory', 'demo.assignment.digestive')) <> 6
    or (select count(*) from public.resources where legacy_model_id = 'asset.cloud.thorax') <> 0
    or not exists (select 1 from public.organ_models where id = 'asset.thorax' and status = 'archived')
    then raise exception 'Seed count or original catalog changed'; end if;
end;
$$;

set local role anon;
do $$
declare bank jsonb := public.cloud_quiz_bank();
begin
  if not bank->'available' @> '[{"id":"quiz.heart-3d"}]'::jsonb
    or bank->'available' @> '[{"id":"quiz.cloud.seed.circulatory"}]'::jsonb
    or bank::text ~ 'correctOptionId|explanationVi|structureId'
    or exists (select 1 from public.content_versions where content_type = 'quiz') then
    raise exception 'Visitor must see only public quiz metadata';
  end if;
end;
$$;
select pg_temp.expect_state($stmt$select public.cloud_start_study_quiz('quiz.heart-3d')$stmt$, '42501');

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('bank.student'), true);
select pg_temp.expect_state($stmt$select public.cloud_start_study_quiz('quiz.brain')$stmt$, 'PT404');
do $$
declare
  quiz jsonb := public.cloud_start_study_quiz('quiz.heart-3d');
  heart_question jsonb := jsonb_path_query_first(quiz, '$.questions[*] ? (@.id == "q.heart3d.1")');
begin
  if heart_question is null or heart_question->>'kind' is distinct from 'model3d'
    or not heart_question->'options' @> '[{"id":"B","structureId":"aorta"}]'::jsonb
    or heart_question ? 'structureId' or quiz::text ~ 'correctOptionId|explanationVi'
    then raise exception 'Expected stable option IDs with answer key redacted'; end if;
end;
$$;
select set_config('bank.attempt', public.cloud_start_study_quiz('quiz.cloud.seed.circulatory')->>'id', true);
do $$
begin
  if public.cloud_start_study_quiz('quiz.cloud.seed.circulatory')->>'id' is distinct from current_setting('bank.attempt')
    then raise exception 'Opening an unfinished attempt must reuse it'; end if;
end;
$$;
select pg_temp.expect_state($stmt$select public.cloud_submit_study_quiz(current_setting('bank.attempt'), '{}')$stmt$, 'PT422');
select pg_temp.expect_state($stmt$insert into public.quiz_attempts (id, student_id, quiz_id) values
  ('quiz.study.forged', 'auth.' || current_setting('bank.student'), 'quiz.cloud.seed.circulatory')$stmt$, '42501');
do $$
declare
  graded jsonb;
begin
  graded := public.cloud_submit_study_quiz(current_setting('bank.attempt'),
    '{"quiz.cloud.seed.circulatory.q1":"D","quiz.cloud.seed.circulatory.svg":"C"}');
  if graded->>'score' is distinct from '100'
    or graded#>>'{details,1,question,options,2,regionId}' is distinct from 'organ.heart'
    or graded#>>'{details,1,correct}' is distinct from 'C'
    or public.cloud_submit_study_quiz(current_setting('bank.attempt'), '{}') is distinct from graded
    then raise exception 'Expected grade, SVG region, result details and idempotent submit'; end if;
end;
$$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000187', true);
select pg_temp.expect_state($stmt$select public.cloud_study_quiz_result(current_setting('bank.attempt'))$stmt$, 'PT404');
select pg_temp.expect_state($stmt$select public.cloud_save_quiz_bank(null,null,'Wrong role',null,null,'[]',false)$stmt$, '42501');

select set_config('request.jwt.claim.sub', current_setting('bank.teacher'), true);
select set_config('bank.questions', '[{"id":"test.q","kind":"choice","promptVi":"Tim bơm gì?",
  "correctOptionId":"A","explanationVi":"Tim bơm máu.","options":[{"id":"A","label":"Máu"},{"id":"B","label":"Không khí"}]}]', true);
select set_config('bank.quiz', public.cloud_save_quiz_bank(null, null, 'Quiz kiểm thử nháp', 'circulatory',
  'classroom.demo-cloud.cse122', current_setting('bank.questions')::jsonb, false), true);
select set_config('bank.version', id, true) from public.content_versions where content_id = current_setting('bank.quiz');
select pg_temp.expect_state($stmt$update public.content_versions set questions = '[]'::jsonb
  where id = current_setting('bank.version')$stmt$, '42501');
select pg_temp.expect_state($stmt$select public.cloud_save_quiz_bank(current_setting('bank.quiz'), 'stale', 'Cũ',
  'circulatory', null, current_setting('bank.questions')::jsonb, false)$stmt$, 'PT409');
select public.cloud_save_quiz_bank(current_setting('bank.quiz'), current_setting('bank.version'), 'Quiz kiểm thử đã sửa',
  'circulatory', 'classroom.demo-cloud.cse122', current_setting('bank.questions')::jsonb, true);
select set_config('bank.review', id, true) from public.moderation_requests where content_id = current_setting('bank.quiz');

select set_config('request.jwt.claim.sub', current_setting('bank.student'), true);
select pg_temp.expect_state($stmt$select public.cloud_start_study_quiz(current_setting('bank.quiz'))$stmt$, 'PT404');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000188', true);
select public.cloud_admin_decide_review('content', current_setting('bank.review'), true, 'Đã duyệt');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000187', true);
select pg_temp.expect_state($stmt$select public.cloud_start_study_quiz(current_setting('bank.quiz'))$stmt$, 'PT404');
select set_config('request.jwt.claim.sub', current_setting('bank.teacher'), true);
select set_config('bank.assigned', public.cloud_assign_quiz_bank(current_setting('bank.quiz'),
  'classroom.demo-cloud.cse122', now() + interval '1 day')->>'id', true);
select public.cloud_archive_quiz_bank(current_setting('bank.quiz'), current_setting('bank.version'));

select set_config('request.jwt.claim.sub', current_setting('bank.student'), true);
select pg_temp.expect_state($stmt$select public.cloud_start_study_quiz(current_setting('bank.quiz'))$stmt$, 'PT404');
do $$
declare
  quiz jsonb := public.cloud_quiz_for_student(current_setting('bank.assigned'));
  graded jsonb;
begin
  if quiz#>>'{questions,0,id}' is distinct from 'test.q' or quiz::text ~ 'correctIndex' then
    raise exception 'Assignment needs its pinned questions and no answer fields';
  end if;
  graded := public.cloud_submit_quiz(current_setting('bank.assigned'), '{"test.q":0}');
  if graded->>'score' is distinct from '100' then raise exception 'Bank assignment was not graded'; end if;
  if not public.cloud_flashcards() @> '[{"id":"flash.cloud.seed.systems"}]' then
    raise exception 'Student must see the supplemental deck';
  end if;
end;
$$;

rollback;
