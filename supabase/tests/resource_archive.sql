-- Run against a disposable Supabase database after migrations.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000004201', 'archive-owner@example.test'),
  ('00000000-0000-4000-8000-000000004202', 'archive-teacher@example.test'),
  ('00000000-0000-4000-8000-000000004203', 'archive-student@example.test'),
  ('00000000-0000-4000-8000-000000004204', 'archive-admin@example.test');
update public.profiles set role = 'teacher'
where email in ('archive-owner@example.test', 'archive-teacher@example.test');
update public.profiles set role = 'admin' where email = 'archive-admin@example.test';

insert into public.organ_models (id, kind, title, path, public_use_allowed)
values ('asset.qa-archive', 'image', 'Ảnh QA', 'assets/qa.png', true);
insert into public.resources (id, legacy_model_id, title, resource_type, storage_provider, object_key,
  file_url, file_size, mime_type, status, created_by)
values ('00000000-0000-4000-8000-000000004210', 'asset.qa-archive', 'Ảnh QA', 'image', 'r2',
  'resources/image/2027-01/00000000-0000-4000-8000-000000004211.png', 'https://example.test/qa.png',
  68, 'image/png', 'published', '00000000-0000-4000-8000-000000004201');
insert into public.resource_objects (object_key, resource_id, uploader, slot, resource_type, mime_type,
  file_size, put_expires_at, expires_at, state)
values ('resources/image/2027-01/00000000-0000-4000-8000-000000004211.png',
  '00000000-0000-4000-8000-000000004210', '00000000-0000-4000-8000-000000004201',
  'file', 'image', 'image/png', 68, now(), now(), 'attached');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004203', true);
do $$ begin
  begin
    perform public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 1, true);
    raise exception 'Student archived a resource';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004202', true);
do $$ begin
  begin
    perform public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 1, true);
    raise exception 'Non-owner archived a resource';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
declare
  reference jsonb;
begin
  for reference in select item from (values
      ('{"id":"00000000-0000-4000-8000-000000004210"}'::jsonb),
      ('{"assetId":"asset.qa-archive"}'),
      ('{"wholeId":"00000000-0000-4000-8000-000000004210"}'),
      ('{"partFiles":[{"id":"00000000-0000-4000-8000-000000004210"}]}')
  ) examples(item)
  loop
    insert into public.content_versions (id, content_type, content_id, state, visibility, title, resources)
    values ('resource-archive-qa', 'organ', 'qa.archive', 'superseded', 'private', 'Ảnh QA', jsonb_build_array(reference));
    begin
      update public.resources set status = 'archived' where id = '00000000-0000-4000-8000-000000004210';
      raise exception 'Archived a resource referenced by a version';
    exception when sqlstate 'PT409' then null;
    end;
    delete from public.content_versions where id = 'resource-archive-qa';
  end loop;
  update public.public_settings set featured_asset_ids = array_append(featured_asset_ids, 'asset.qa-archive')
  where id = 'default';
  begin
    delete from public.resources where id = '00000000-0000-4000-8000-000000004210';
    raise exception 'Deleted a featured resource';
  exception when sqlstate 'PT409' then null;
  end;
  update public.public_settings set featured_asset_ids = array_remove(featured_asset_ids, 'asset.qa-archive')
  where id = 'default';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004204', true);
do $$ begin
  if public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 1, true) <> 'archived' then
    raise exception 'Admin archive failed';
  end if;
  begin
    perform public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 1, false);
    raise exception 'Stale revision restored the resource';
  exception when sqlstate 'PT409' then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004203', true);
do $$ begin
  if exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000004210')
      or exists (select 1 from public.organ_models where id = 'asset.qa-archive') then
    raise exception 'Student can still read an archived resource or its public alias';
  end if;
end $$;
reset role;

do $$ begin
  if not exists (select 1 from public.resource_objects where resource_id = '00000000-0000-4000-8000-000000004210'
      and state = 'attached') then
    raise exception 'Archiving changed the file queue';
  end if;
  begin
    insert into public.content_versions (id, content_type, content_id, state, visibility, title, svg)
    values ('resource-archive-qa', 'visual', 'qa.archive', 'draft', 'private', 'Ảnh QA', '{"assetId":"asset.qa-archive"}');
    raise exception 'New version referenced an archived resource';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.public_settings set featured_asset_ids = array_append(featured_asset_ids, 'asset.qa-archive')
    where id = 'default';
    raise exception 'Public settings accepted an archived resource';
  exception when sqlstate 'PT409' then null;
  end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004201', true);
do $$ begin
  if public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 2, false) <> 'published' then
    raise exception 'Restoring did not preserve published status';
  end if;
end $$;
reset role;
update public.resources set status = 'draft' where id = '00000000-0000-4000-8000-000000004210';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004204', true);
do $$ begin
  if public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 3, true) <> 'archived'
    or public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004210', 4, false) <> 'draft' then
    raise exception 'Restoring did not preserve draft status';
  end if;
end $$;
reset role;

do $$ begin
  if not exists (select 1 from public.organ_models where id = 'asset.qa-archive' and status = 'ready')
      or not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000004210'
        and status = 'draft' and revision = 5 and previous_status is null and previous_legacy_status is null
        and object_key = 'resources/image/2027-01/00000000-0000-4000-8000-000000004211.png') then
    raise exception 'Restore changed the file key or failed to restore alias';
  end if;
end $$;

select 'PASS archive permission, references, R2 queue, stale revision and status restoration' as result;
rollback;
