-- Run with psql -v ON_ERROR_STOP=1 against a disposable Supabase/Postgres database.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'resources-teacher@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'resources-student@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'resources-other-teacher@example.test');
update public.profiles set role = 'teacher'
where auth_user_id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003');

set local role service_role;
select public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'reserve',
  '{"id":"00000000-0000-4000-8000-000000000101","slot":"file","resourceType":"glb","mimeType":"model/gltf-binary","size":120,
  "objectKey":"resources/glb/2026-12/00000000-0000-4000-8000-000000000201.glb"}');
select public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'save',
  '{"id":"00000000-0000-4000-8000-000000000101","title":"Mô hình thử","resourceType":"glb","status":"draft",
  "objectKey":"resources/glb/2026-12/00000000-0000-4000-8000-000000000201.glb","fileUrl":"https://example.test/resource/101"}');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
do $$
begin
  if exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000000101') then
    raise exception 'student read draft';
  end if;
  begin
    update public.resources set title = 'Unauthorized' where id = '00000000-0000-4000-8000-000000000101';
    raise exception 'direct update was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'delete', '{}');
    raise exception 'browser may call server-only RPC';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
do $$
begin
  if not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000000101') then
    raise exception 'teacher cannot read draft';
  end if;
end $$;
reset role;

set local role service_role;
do $$
begin
  begin
    perform public.r2_resource_change('00000000-0000-4000-8000-000000000002', 'delete',
      '{"id":"00000000-0000-4000-8000-000000000101","revision":1}');
    raise exception 'student actor was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.r2_resource_change('00000000-0000-4000-8000-000000000003', 'delete',
      '{"id":"00000000-0000-4000-8000-000000000101","revision":1}');
    raise exception 'non-owner teacher was allowed to delete';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'discard',
      '{"objectKey":"resources/glb/2026-12/00000000-0000-4000-8000-000000000201.glb"}');
    raise exception 'attached object was discarded';
  exception when sqlstate 'PT409' then null;
  end;
end $$;

select public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'reserve',
  '{"id":"00000000-0000-4000-8000-000000000101","revision":1,"slot":"file","resourceType":"glb",
  "mimeType":"model/gltf-binary","size":135,"objectKey":"resources/glb/2026-12/00000000-0000-4000-8000-000000000202.glb"}');
select public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'save',
  '{"id":"00000000-0000-4000-8000-000000000101","revision":1,"title":"Mô hình thử đã sửa","resourceType":"glb",
   "status":"published","objectKey":"resources/glb/2026-12/00000000-0000-4000-8000-000000000202.glb",
   "fileUrl":"https://example.test/resource/101"}');
do $$
begin
  if not exists (select 1 from public.resource_objects where object_key like '%0201.glb' and state = 'deleting') then
    raise exception 'old file not queued for cleanup';
  end if;
  begin
    perform public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'delete',
      '{"id":"00000000-0000-4000-8000-000000000101","revision":1}');
    raise exception 'stale delete was allowed';
  exception when sqlstate 'PT409' then null;
  end;
  if exists (select 1 from public.r2_resource_cleanup('00000000-0000-4000-8000-000000000001')
      where object_key like '%0201.glb') then
    raise exception 'file eligible for removal while PUT URL still valid';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
do $$ begin
  if not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000000101'
    and status = 'published' and file_size = 135) then
    raise exception 'student cannot read published replacement';
  end if;
end $$;
reset role;

set local role service_role;
select public.r2_resource_change('00000000-0000-4000-8000-000000000001', 'delete',
  '{"id":"00000000-0000-4000-8000-000000000101","revision":2}');
do $$ begin
  if exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000000101')
    or not exists (select 1 from public.resource_objects where object_key like '%0202.glb' and state = 'deleting') then
    raise exception 'delete did not revoke access and queue the file';
  end if;
end $$;
reset role;

select 'PASS resource role checks, versioning, replacement and cleanup queue' as result;
rollback;
