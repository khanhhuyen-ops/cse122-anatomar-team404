-- Requires the migrations and development seed in a disposable database.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000091', 'memory-student-a@example.test', '{"name":"Student A"}'),
  ('00000000-0000-4000-8000-000000000092', 'memory-student-b@example.test', '{"name":"Student B"}'),
  ('00000000-0000-4000-8000-000000000093', 'memory-teacher@example.test', '{"name":"Teacher"}');
update public.profiles set role = 'teacher' where auth_user_id = '00000000-0000-4000-8000-000000000093';

set local role anon;
do $$
begin
  perform public.cloud_memory_progress();
  raise exception 'Anonymous progress must be denied';
exception when insufficient_privilege then null;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
do $$
declare
  actual integer;
begin
  if public.cloud_organ_memory('organ.heart') then raise exception 'Unexpected initial marker'; end if;
  if not public.cloud_organ_memory('organ.heart', true) then raise exception 'Mark was not saved'; end if;
  if not public.cloud_organ_memory('organ.heart', true) then raise exception 'Repeated mark failed'; end if;
  select memorized into actual from public.cloud_memory_progress() where "systemId" = 'circulatory';
  if actual is distinct from 1 then raise exception 'Unexpected circulatory total: %', actual; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000092', true);
do $$
begin
  if public.cloud_organ_memory('organ.heart') or exists (
    select 1 from public.cloud_memory_progress() where memorized <> 0
  ) then raise exception 'Progress leaked between students'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000093', true);
do $$
begin
  perform public.cloud_organ_memory('organ.heart', true);
  raise exception 'Teacher must not create a student marker';
exception when insufficient_privilege then null;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
do $$
begin
  if public.cloud_organ_memory('organ.heart', false) or public.cloud_organ_memory('organ.heart') then
    raise exception 'Marker was not cleared';
  end if;
  if exists (select 1 from public.cloud_memory_progress() where memorized <> 0) then
    raise exception 'Progress still includes a cleared marker';
  end if;
end;
$$;

rollback;
