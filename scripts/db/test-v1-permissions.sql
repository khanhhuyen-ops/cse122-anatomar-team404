-- Run only against an isolated Supabase/PostgreSQL test database with the full schema and seed.
begin;

insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-4000-8000-00000000a111', 'v1-permission-a@anatomar.test', '{"name":"QA sinh viên A"}', now()),
  ('00000000-0000-4000-8000-00000000b111', 'v1-permission-b@anatomar.test', '{"name":"QA sinh viên B"}', now()),
  ('00000000-0000-4000-8000-00000000a222', 'v1-teacher-a@anatomar.test', '{"name":"QA giảng viên A"}', now()),
  ('00000000-0000-4000-8000-00000000b222', 'v1-teacher-b@anatomar.test', '{"name":"QA giảng viên B"}', now());
update public.profiles set role = 'teacher'
  where auth_user_id in ('00000000-0000-4000-8000-00000000a222', '00000000-0000-4000-8000-00000000b222');

insert into public.classes (id, name, teacher_id, join_code)
select 'classroom.v1-qa-permissions', 'Lớp QA kiểm tra quyền', id, 'AM-A111B222C333'
from public.profiles where auth_user_id = '00000000-0000-4000-8000-00000000a222';

set local role authenticated;
set local "request.jwt.claim.role" = 'authenticated';
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a111';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a111"}';
select public.cloud_join_class('AM-A111B222C333');
select (public.cloud_save_organ_note('organ.heart', 'Ghi chú riêng kiểm tra RLS', true)).id;

do $$
begin
  begin
    update public.profiles set role = 'admin' where auth_user_id = auth.uid();
    if found then raise exception 'Student profile roles were writable'; end if;
  exception when insufficient_privilege then
    null;
  end;
  if has_table_privilege(current_user, 'public.quiz_attempts', 'INSERT,UPDATE,DELETE') then
    raise exception 'Student can write directly to quiz attempts';
  end if;
  begin
    perform public.cloud_teacher_class_report('classroom.v1-qa-permissions');
    raise exception 'Student could read the teacher report';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cloud_admin_dashboard();
    raise exception 'Student could read the administrator dashboard';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000b111';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000b111"}';
do $$
begin
  if exists (select 1 from public.study_notes where note = 'Ghi chú riêng kiểm tra RLS') then
    raise exception 'A different student could read the private note';
  end if;
  update public.study_notes set note = 'Sửa sai quyền' where note = 'Ghi chú riêng kiểm tra RLS';
  if found then raise exception 'A different student could update the private note'; end if;
end
$$;

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000b222';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000b222"}';
do $$
begin
  begin
    perform public.cloud_class_members('classroom.v1-qa-permissions');
    raise exception 'Teacher outside the class could read its roster';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform public.cloud_teacher_class_report('classroom.v1-qa-permissions');
    raise exception 'Teacher outside the class could read its learning report';
  exception when sqlstate 'PT404' then null;
  end;
  if exists (select 1 from public.cloud_teacher_classes() c where c->>'id' = 'classroom.v1-qa-permissions') then
    raise exception 'Teacher outside the class could list its metadata';
  end if;
  begin
    perform public.cloud_teacher_class_materials('classroom.v1-qa-permissions');
    raise exception 'Teacher outside the class could read its library';
  exception when sqlstate 'PT404' then null;
  end;
  begin
    perform public.cloud_admin_published_coverage('circulatory', 'organ');
    raise exception 'Teacher could read administrator coverage details';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a222';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a222"}';
do $$
begin
  if (select count(*) from public.cloud_class_members('classroom.v1-qa-permissions')) <> 1 then
    raise exception 'Class owner could not read the expected roster';
  end if;
end
$$;

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a111';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a111"}';
select public.cloud_organ_memory('organ.heart', true);
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a222';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a222"}';
select public.cloud_update_class('classroom.v1-qa-permissions', 'Lớp QA kiểm tra quyền', '', true);

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a111';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a111"}';
select public.cloud_organ_memory('organ.heart', false);
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-00000000a222';
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a222"}';
do $$
declare snap jsonb := public.cloud_teacher_class_report('classroom.v1-qa-permissions');
begin
  if snap->>'frozenAt' is null or (snap->'rows'->0->'memory'->>'known')::int is distinct from 1 then
    raise exception 'Archived report did not retain the earlier memory marker';
  end if;
  if snap->'risks' <> '[]'::jsonb then raise exception 'Archived class produced new reminders'; end if;
end
$$;
reset role;
rollback;
