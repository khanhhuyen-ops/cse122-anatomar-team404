begin;

alter table public.resources
  add column previous_status text check (previous_status in ('draft', 'published')),
  add column previous_legacy_status text check (previous_legacy_status in ('ready', 'pending', 'rejected'));

-- Each version stores the original asset alias, the resource id, or the files of a model bundle.
create function private.resource_reference_ids(p_resources jsonb, p_svg jsonb)
returns setof text language sql immutable set search_path = '' as $$
  with items as (
    select value from jsonb_array_elements(case when jsonb_typeof(p_resources) = 'array'
      then p_resources else '[]'::jsonb end)
    union all select p_svg
  )
  select ref from items cross join lateral (values (value->>'id'), (value->>'assetId'), (value->>'wholeId')) refs(ref)
  where ref is not null
  union
  select part->>'id' from items cross join lateral jsonb_array_elements(
    case when jsonb_typeof(value->'partFiles') = 'array' then value->'partFiles' else '[]'::jsonb end) part
  where part->>'id' is not null;
$$;

create function private.keep_referenced_resource()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'archived' and new.status <> 'archived' then
      if old.previous_legacy_status is not null then
        update public.organ_models set status = old.previous_legacy_status
        where id = old.legacy_model_id and status = 'archived';
      end if;
      new.previous_status := null;
      new.previous_legacy_status := null;
      return new;
    end if;
    if new.status = old.status or new.status = 'published' then return new; end if;
  end if;

  if old.id = '0e26a8c9-51f0-4656-af33-2aea59d05032'
      or exists (select 1 from public.atlas_models where resource_id = old.id) then
    raise exception 'Tài nguyên đang được Atlas hoặc trình đọc giáo trình sử dụng.' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.public_settings
      where featured_asset_ids && array[old.id::text, old.legacy_model_id])
    or exists (select 1 from public.content_versions v
      cross join lateral private.resource_reference_ids(v.resources, v.svg) refs(id)
      where refs.id in (old.id::text, old.legacy_model_id))
    or exists (select 1 from public.assignment_items i where i.resource_id in (old.id::text, old.legacy_model_id)) then
    raise exception 'Tài nguyên còn được học liệu, nhiệm vụ hoặc cấu hình công khai tham chiếu.' using errcode = 'PT409';
  end if;
  if tg_op = 'DELETE' then return old; end if;

  if new.status = 'archived' then
    new.previous_status := old.status;
    if old.legacy_model_id is not null then
      select status into new.previous_legacy_status
      from public.organ_models where id = old.legacy_model_id and status <> 'archived' for update;
      if found then
        update public.organ_models set status = 'archived' where id = old.legacy_model_id;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger resources_keep_references
  before update of status or delete on public.resources
  for each row execute function private.keep_referenced_resource();

-- Take share locks for newly added references so they cannot race an archive.
create function private.check_new_resource_references()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  ids text[];
  item record;
begin
  if tg_table_name = 'public_settings' then
    select array(select unnest(new.featured_asset_ids) except select unnest(old.featured_asset_ids)) into ids;
  elsif tg_op = 'INSERT' then
    select array(select private.resource_reference_ids(new.resources, new.svg)) into ids;
  else
    select array(select private.resource_reference_ids(new.resources, new.svg)
      except select private.resource_reference_ids(old.resources, old.svg)) into ids;
  end if;
  if cardinality(ids) = 0 then return new; end if;
  for item in
    select r.status from public.resources r where r.id::text = any(ids) or r.legacy_model_id = any(ids)
    order by r.id for share
  loop
    if item.status = 'archived' then
      raise exception 'Tài nguyên đã lưu trữ. Chọn tài nguyên khác hoặc khôi phục trước.' using errcode = 'PT409';
    end if;
  end loop;
  return new;
end;
$$;

create trigger content_versions_check_resource_references
  before insert or update of resources, svg on public.content_versions
  for each row execute function private.check_new_resource_references();

create trigger public_settings_check_resource_references
  before update of featured_asset_ids on public.public_settings
  for each row execute function private.check_new_resource_references();

create function public.cloud_set_resource_archived(p_id uuid, p_revision integer, p_archive boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  entry public.resources%rowtype;
  next_status text;
begin
  if not (private.is_admin() or private.is_teacher()) then
    raise exception 'Bạn không có quyền quản lý tài nguyên.' using errcode = '42501';
  end if;
  if p_archive is null or p_revision is null then
    raise exception 'Thiếu trạng thái hoặc phiên bản tài nguyên.' using errcode = 'PT422';
  end if;
  select * into entry from public.resources where id = p_id for update;
  if not found then
    raise exception 'Không tìm thấy tài nguyên.' using errcode = 'PT404';
  end if;
  if not private.is_admin() and entry.created_by is distinct from auth.uid() then
    raise exception 'Bạn không có quyền quản lý tài nguyên này.' using errcode = '42501';
  end if;
  if entry.revision <> p_revision or p_archive = (entry.status = 'archived') then
    raise exception 'Tài nguyên đã thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
  end if;
  if p_archive then
    next_status := 'archived';
    update public.resources set status = next_status, revision = revision + 1, updated_at = clock_timestamp()
    where id = p_id;
  else
    next_status := coalesce(entry.previous_status, 'draft');
    update public.resources set status = next_status, revision = revision + 1, updated_at = clock_timestamp()
    where id = p_id;
  end if;
  return next_status;
end;
$$;

revoke all on function private.resource_reference_ids(jsonb,jsonb),
  private.keep_referenced_resource(), private.check_new_resource_references(),
  public.cloud_set_resource_archived(uuid,integer,boolean) from public, anon, authenticated, service_role;
grant execute on function public.cloud_set_resource_archived(uuid,integer,boolean) to authenticated;

commit;
