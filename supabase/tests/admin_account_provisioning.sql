begin;

insert into public.profiles (id,name,email,role)
values ('qa.seeded-teacher','Giảng viên mẫu','seeded-admin-account@example.test','teacher');

insert into auth.users (id,email,raw_user_meta_data,raw_app_meta_data) values
  ('00000000-0000-4000-8000-000000004701','account-ordinary@example.test',
    '{"name":"Sinh viên QA","role":"admin","anatomar_initial_role":"teacher"}','{}'),
  ('00000000-0000-4000-8000-000000004702','account-managed@example.test','{"name":"Giảng viên QA"}',
    '{"anatomar_initial_role":"teacher"}'),
  ('00000000-0000-4000-8000-000000004703','account-invalid@example.test','{}',
    '{"anatomar_initial_role":"admin"}'),
  ('00000000-0000-4000-8000-000000004704','seeded-admin-account@example.test','{}','{}'),
  ('00000000-0000-4000-8000-000000004705','account-two-step@example.test','{"name":"Giảng viên sau cập nhật"}','{}'),
  ('00000000-0000-4000-8000-000000004706','account-later-update@example.test','{}','{}');

update public.profiles set created_at = created_at - interval '1 day'
where auth_user_id='00000000-0000-4000-8000-000000004706';
update auth.users set raw_app_meta_data='{"anatomar_initial_role":"teacher"}'
where id in ('00000000-0000-4000-8000-000000004705','00000000-0000-4000-8000-000000004706');

do $$ begin
  if (select role from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004701') is distinct from 'student'
    or (select role from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004703') is distinct from 'student' then
    raise exception 'An unapproved account acquired elevated privileges';
  end if;
  if (select role from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004702') is distinct from 'teacher' then
    raise exception 'Managed teacher profile was not created in the Auth transaction';
  end if;
  if (select role from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004705') is distinct from 'teacher' then
    raise exception 'Auth wrote app metadata after insert without activating the managed teacher role';
  end if;
  if (select role from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004706') is distinct from 'student' then
    raise exception 'A later Auth update silently changed an existing role';
  end if;
  if exists (select 1 from public.profiles where auth_user_id='00000000-0000-4000-8000-000000004704')
    or not exists (select 1 from public.profiles where id='qa.seeded-teacher' and auth_user_id is null) then
    raise exception 'An Auth account claimed a seeded profile';
  end if;
end $$;

select 'PASS A02 atomic Auth profile creation, role validation and seeded profile isolation' as result;
rollback;
