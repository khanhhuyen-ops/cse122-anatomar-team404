-- Disposable verification of the A04 flow under real database roles.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000004401', 'library-admin@example.test'),
  ('00000000-0000-4000-8000-000000004402', 'library-student@example.test'),
  ('00000000-0000-4000-8000-000000004403', 'library-teacher@example.test');
update public.profiles set role = 'admin' where email = 'library-admin@example.test';
update public.profiles set role = 'teacher' where email = 'library-teacher@example.test';

insert into public.organ_models (id, kind, title, path, license, status, public_use_allowed, library_public_verified)
values ('asset.qa-metadata-private', 'pdf', 'Nguồn thử', 'https://example.test/reading.pdf', '', 'ready', false, false),
  ('asset.qa-metadata-featured', 'image', 'Tệp đã duyệt', 'assets/qa.png', 'Giấy phép QA', 'ready', true, true);
insert into public.resources (id, title, file_url, storage_provider, resource_type, file_size, mime_type,
  status, object_key, revision, legacy_model_id, license)
values ('00000000-0000-4000-8000-000000004410', 'Tệp tự tải', 'https://example.test/qa-image', 'r2', 'image',
  68, 'image/png', 'published', 'resources/image/2027-01/00000000-0000-4000-8000-000000004411.png', 1, null, null),
  ('00000000-0000-4000-8000-000000004412', 'Tệp đã duyệt', 'https://example.test/pinned-image', 'r2', 'image',
  68, 'image/png', 'published', 'resources/image/2027-01/00000000-0000-4000-8000-000000004413.png', 2,
  'asset.qa-metadata-featured', 'Giấy phép QA');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004402', true);
do $$ begin
  begin
    perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, now(), null, '{}');
    raise exception 'Student metadata edit was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004403', true);
do $$ begin
  begin
    perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, now(), null, '{}');
    raise exception 'Teacher metadata edit was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004401', true);

do $$
declare
  catalog_time timestamptz;
  resource_time timestamptz;
  pin_time timestamptz;
  linked_time timestamptz;
  fields jsonb := '{"title":"Tài nguyên QA đã chỉnh","description":"Mô tả QA","sourceUrl":"https://example.test/source",
    "author":"Nhóm QA","license":"Giấy phép QA","licenseUrl":"https://example.test/license","altText":"Ảnh kiểm thử",
    "changes":"Ghi chú QA","meshName":"PartQA","rightsStatus":"confirmed","publicUseAllowed":false}';
begin
  select updated_at into catalog_time from public.organ_models where id = 'asset.qa-metadata-private';

  begin
    perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, catalog_time, null,
      fields || '{"sourceUrl":"https://owner@example.test"}');
    raise exception 'Source URL containing credentials was allowed';
  exception when sqlstate 'PT422' then null;
  end;
  begin
    perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, catalog_time, null,
      fields || '{"sourceUrl":""}');
    raise exception 'Confirmation with no evidence was allowed';
  exception when sqlstate 'PT422' then null;
  end;
  begin
    perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, catalog_time, null,
      fields || '{"publicUseAllowed":true}');
    raise exception 'Confirmation granted a new public release';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.cloud_save_library_metadata('asset.qa-metadata-private', true, catalog_time, null, fields);
  if not exists (select 1 from public.organ_models where id = 'asset.qa-metadata-private'
    and rights_status = 'confirmed' and not public_use_allowed and path = 'https://example.test/reading.pdf') then
    raise exception 'Catalog confirmation changed delivery or did not save';
  end if;

  select updated_at into resource_time from public.resources where id = '00000000-0000-4000-8000-000000004410';
  perform public.cloud_save_library_metadata('00000000-0000-4000-8000-000000004410', false, resource_time, null, fields);
  if not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000004410'
    and license_url = 'https://example.test/license' and rights_status = 'confirmed' and alt_text = 'Ảnh kiểm thử'
    and revision = 2 and object_key like '%4411.png') then
    raise exception 'R2 revision, review, or file identity is incorrect';
  end if;
  begin
    perform public.cloud_save_library_metadata('00000000-0000-4000-8000-000000004410', false, resource_time, null, fields);
    raise exception 'Stale metadata overwrite was allowed';
  exception when sqlstate 'PT409' then null;
  end;

  select updated_at into pin_time from public.resources where id = '00000000-0000-4000-8000-000000004412';
  select updated_at into linked_time from public.organ_models where id = 'asset.qa-metadata-featured';
  begin
    perform public.cloud_save_library_metadata('00000000-0000-4000-8000-000000004412', false, pin_time, linked_time,
      fields || '{"license":"Giấy phép khác"}');
    raise exception 'A pinned release license was overwritten';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.cloud_save_library_metadata('00000000-0000-4000-8000-000000004412', false, pin_time, linked_time,
    fields || '{"publicUseAllowed":true}');
  if not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000004412'
    and revision = 2 and object_key like '%4413.png' and rights_status = 'confirmed') then
    raise exception 'Pinned file revision was changed';
  end if;
  if not exists (select 1 from public.organ_models where id = 'asset.qa-metadata-featured'
    and title = 'Tài nguyên QA đã chỉnh' and public_use_allowed and rights_status = 'confirmed') then
    raise exception 'Published alias evidence did not synchronize';
  end if;
  begin
    perform public.cloud_set_resource_archived('00000000-0000-4000-8000-000000004412', 2, true);
    raise exception 'Pinned release could be archived through the upload registry';
  exception when sqlstate 'PT409' then null;
  end;

  select updated_at into catalog_time from public.organ_models where id = 'asset.qa-metadata-private';
  perform public.cloud_set_catalog_archived('asset.qa-metadata-private', catalog_time, true);
  select updated_at into catalog_time from public.organ_models where id = 'asset.qa-metadata-private';
  perform public.cloud_set_catalog_archived('asset.qa-metadata-private', catalog_time, false);
  if not exists (select 1 from public.organ_models where id = 'asset.qa-metadata-private'
    and status = 'ready' and rights_status = 'confirmed') then
    raise exception 'Catalog restore lost previous metadata';
  end if;
end $$;

reset role;
update public.resources set object_key = 'resources/image/2027-01/00000000-0000-4000-8000-000000004414.png'
where id = '00000000-0000-4000-8000-000000004410';
do $$ begin
  if not exists (select 1 from public.resources where id = '00000000-0000-4000-8000-000000004410'
    and rights_status = 'pending' and rights_reviewed_at is null) then
    raise exception 'File replacement kept the old rights confirmation';
  end if;
end $$;

select 'PASS A04 metadata, catalog permissions, revision conflict, release pin and rights review' as result;
rollback;
