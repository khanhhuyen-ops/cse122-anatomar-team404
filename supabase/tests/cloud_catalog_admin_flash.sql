-- Run after applying the matching migrations to a disposable database with seed data.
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

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000101', 'cloud-test-teacher@example.test', '{"name":"Teacher Cloud"}'),
 ('00000000-0000-4000-8000-000000000102', 'cloud-test-admin@example.test', '{"name":"Admin Cloud"}'),
 ('00000000-0000-4000-8000-000000000103', 'cloud-test-student@example.test', '{"name":"Student Cloud"}'),
 ('00000000-0000-4000-8000-000000000104', 'cloud-test-other@example.test', '{"name":"Student Separate"}');
update public.profiles set role='teacher' where auth_user_id='00000000-0000-4000-8000-000000000101';
update public.profiles set role='admin' where auth_user_id='00000000-0000-4000-8000-000000000102';

set local role anon;
select pg_temp.expect_state('select public.cloud_admin_overview()', '42501');
select pg_temp.expect_state('select public.cloud_flashcards()', '42501');
select pg_temp.expect_state('select resource_id from public.atlas_models', '42501');
select count(*) from public.atlas_catalog;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000101', true);
select pg_temp.expect_state('select public.cloud_admin_overview()', '42501');
select set_config('cloud_test.group', public.cloud_save_flashcards(null, null, 'Hai thẻ kiểm thử',
  'circulatory', '[{"front":"Tim?","back":"Bơm máu."},{"front":"Phổi?","back":"Trao đổi khí."}]', true), true);
select set_config('cloud_test.request', id, true), set_config('cloud_test.version', version_id, true)
  from public.moderation_requests where content_id = current_setting('cloud_test.group');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000103', true);
do $$
begin
  if public.cloud_flashcards() @> jsonb_build_array(jsonb_build_object('id', current_setting('cloud_test.group')))
    then raise exception 'A pending deck must not be visible to students'; end if;
end;
$$;
select pg_temp.expect_state('update public.profiles set role = ''admin''', '42501');
select pg_temp.expect_state('select public.cloud_rate_flashcard(''missing'',''missing'',''missing'',true)', 'PT404');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000102', true);
select public.cloud_admin_overview();
select public.cloud_admin_decide_review('content', current_setting('cloud_test.request'), true, 'Kiểm thử');
select public.cloud_admin_update_profile(id, 'Sinh viên Cloud', 'student', true, updated_at)
  from public.profiles where auth_user_id = '00000000-0000-4000-8000-000000000103';
select pg_temp.expect_state($stmt$
  select public.cloud_admin_update_profile(id, 'Đổi quản trị', 'student', false, updated_at)
  from public.profiles where role = 'admin' and email = 'cloud-test-admin@example.test'
$stmt$, 'PT409');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000103', true);
do $$
declare
  deck jsonb;
  first_card text;
  second_card text;
  result jsonb;
begin
  select value into deck from jsonb_array_elements(public.cloud_flashcards())
    where value->>'id' = current_setting('cloud_test.group');
  if deck is null then raise exception 'Expected published deck'; end if;
  first_card := deck#>>'{cards,0,id}';
  second_card := deck#>>'{cards,1,id}';
  perform public.cloud_rate_flashcard(deck->>'id', deck->>'version', first_card, true);
  result := public.cloud_rate_flashcard(deck->>'id', deck->>'version', second_card, false);
  if (result->'ratings'->>first_card)::boolean is distinct from true or
     (result->'ratings'->>second_card)::boolean is distinct from false then
    raise exception 'Both ratings should be retained';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000104', true);
do $$
begin
  if not public.cloud_flashcards() @> jsonb_build_array(jsonb_build_object('id', current_setting('cloud_test.group'),
       'ratings', '{}'::jsonb)) then raise exception 'Each student must have independent ratings'; end if;
end;
$$;

rollback;
