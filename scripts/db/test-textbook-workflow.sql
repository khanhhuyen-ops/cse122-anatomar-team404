-- Run on an isolated database with the migrations and seed applied.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000003201', 'parity-book-student@example.test', '{"name":"Sinh viên QA","role":"admin"}'),
  ('00000000-0000-4000-8000-000000003202', 'parity-book-teacher@example.test', '{"name":"Giảng viên QA"}'),
  ('00000000-0000-4000-8000-000000003203', 'parity-book-other@example.test', '{"name":"Sinh viên ngoài lớp"}');

update public.profiles set role = 'teacher' where auth_user_id = '00000000-0000-4000-8000-000000003202';
insert into public.classes (id, name, teacher_id, join_code)
values ('classroom.parity-book-qa', 'Lớp kiểm thử giáo trình',
  'auth.00000000-0000-4000-8000-000000003202', 'AM-000032010001');

-- A fresh local database has the metadata but needs a stand-in for the existing R2 object.
insert into public.resources (id, title, resource_type, storage_provider, object_key, file_url, file_size, mime_type, status)
values ('0e26a8c9-51f0-4656-af33-2aea59d05032', 'Giáo trình QA', 'pdf', 'r2',
  'resources/pdf/2026-12/00000000-0000-4000-8000-000000003232.pdf',
  'https://fixture.invalid/pdf', 61631537, 'application/pdf', 'published')
on conflict (id) do nothing;

set local role anon;
do $$
begin
  if has_table_privilege(current_user, 'public.textbook_sections', 'SELECT') or
      has_table_privilege(current_user, 'public.resources', 'SELECT') then
    raise exception 'Guest can read authenticated-only textbook data';
  end if;
end $$;

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003202"}';
select public.cloud_save_assignment('00000000-0000-4000-8000-000000003233',
  'classroom.parity-book-qa', 'Đọc Bài 20', '', null, now() + interval '1 day',
  '[{"key":"reading|anatomy-textbook|20","versionId":"anatomy-textbook.yhn-2006.v1"}]'::jsonb,
  null, true, null);

set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003201"}';
select public.cloud_join_class('AM-000032010001');
select (public.cloud_save_textbook_note('20', 'Ghi chú sách kiểm thử', true)).id;
do $$
declare
  a constant text := '00000000-0000-4000-8000-000000003233';
  item text := a || '.0';
  status jsonb;
begin
  if private.current_user_role() <> 'student' then
    raise exception 'Registration metadata changed student role';
  end if;
  if not exists (select 1 from public.textbook_sections where id = '20' and pdf_from = 214 and pdf_to = 225) then
    raise exception 'Incorrect page range for Bài 20';
  end if;
  if not exists (select 1 from public.resources where id = '0e26a8c9-51f0-4656-af33-2aea59d05032') then
    raise exception 'Active profile cannot access published textbook';
  end if;
  begin
    perform public.cloud_confirm_assignment_item(a, item, true);
    raise exception 'Completion without opening was accepted';
  exception when sqlstate 'PT422' then
    null;
  end;
  perform public.cloud_confirm_assignment_item(a, item, false);
  status := public.cloud_get_assignment_item(a, item);
  if coalesce(status->'progress'->>'completed', '') <> '0' then
    raise exception 'Opening marked the assignment completed';
  end if;
  perform public.cloud_confirm_assignment_item(a, item, true);
  status := public.cloud_get_assignment_item(a, item);
  if coalesce(status->'progress'->>'completed', '') <> '1' then
    raise exception 'Confirmation was not persisted';
  end if;
end $$;

set local "request.jwt.claims" = '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003203"}';
do $$
begin
  begin
    perform public.cloud_get_assignment_item('00000000-0000-4000-8000-000000003233',
      '00000000-0000-4000-8000-000000003233.0');
    raise exception 'Student outside the class read the assignment';
  exception when sqlstate 'PT404' then
    null;
  end;
  if exists (select 1 from public.study_notes where note = 'Ghi chú sách kiểm thử') then
    raise exception 'Student outside the account read a private note';
  end if;
end $$;

reset role;
rollback;
