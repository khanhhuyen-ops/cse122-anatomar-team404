begin;

alter table public.resources
  add column rights_status text check (rights_status in ('pending', 'confirmed')),
  add column rights_reviewed_at timestamptz,
  add column license_url text,
  add column alt_text text,
  add column changes text,
  add column mesh_name text;

alter table public.organ_models
  add column library_public_verified boolean not null default false,
  add column library_previous_status text check (library_previous_status in ('ready', 'pending', 'rejected'));

-- A workbench confirmation can preserve an existing release, but cannot authorize a new file.
update public.organ_models set library_public_verified = true where public_use_allowed;

create function private.library_file_locked(p_id uuid, p_alias text)
returns boolean language sql stable set search_path = '' as $$
  select p_id = '0e26a8c9-51f0-4656-af33-2aea59d05032'
    or exists (select 1 from public.atlas_models where resource_id = p_id)
    or exists (
      select 1 from public.resources r join public.organ_models m on m.id = p_alias
      where r.id = p_id and r.storage_provider = 'r2' and r.revision = 2 and m.library_public_verified
    );
$$;

create function public.cloud_library_locked_resources()
returns setof uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được quản lý thư viện.' using errcode = '42501';
  end if;
  return query select id from public.resources where private.library_file_locked(id, legacy_model_id);
end;
$$;

create function private.library_alias_in_use(p_id text, p_revoke_public boolean)
returns boolean language sql stable set search_path = '' as $$
  with aliases as (
    select p_id as id
    union all select id::text from public.resources where legacy_model_id = p_id
  )
  select p_id = 'asset.cloud.thorax' or p_id like 'asset.heart-part.%'
    or exists (select 1 from public.public_settings s join aliases a on a.id = any(s.featured_asset_ids))
    or exists (
      select 1 from public.content_versions v
      cross join lateral private.resource_reference_ids(v.resources, v.svg) ref(id)
      join aliases a on a.id = ref.id
      where not p_revoke_public or v.visibility = 'public'
    )
    or (not p_revoke_public and exists (
      select 1 from public.assignment_items i join aliases a on a.id = i.resource_id
    ));
$$;

create function private.library_https(p_url text)
returns boolean language sql immutable set search_path = '' as $$
  select p_url ~* '^https://[a-z0-9][a-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
    and position(chr(92) in p_url) = 0;
$$;

create function public.cloud_save_library_metadata(
  p_id text, p_catalog boolean, p_previous timestamptz, p_catalog_previous timestamptz, p_fields jsonb
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entry public.resources%rowtype;
  model public.organ_models%rowtype;
  locked boolean;
  title_text text := btrim(coalesce(p_fields->>'title', ''));
  description_text text := btrim(coalesce(p_fields->>'description', ''));
  source_text text := btrim(coalesce(p_fields->>'sourceUrl', ''));
  author_text text := btrim(coalesce(p_fields->>'author', ''));
  license_text text := btrim(coalesce(p_fields->>'license', ''));
  license_url_text text := btrim(coalesce(p_fields->>'licenseUrl', ''));
  alt_text_value text := btrim(coalesce(p_fields->>'altText', ''));
  changes_text text := btrim(coalesce(p_fields->>'changes', ''));
  mesh_text text := btrim(coalesce(p_fields->>'meshName', ''));
  rights_text text := p_fields->>'rightsStatus';
  organ text := nullif(p_fields->>'organId', '');
  system text := nullif(p_fields->>'systemId', '');
  public_allowed boolean;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được sửa metadata thư viện.' using errcode = '42501';
  end if;
  if p_catalog is null or p_previous is null or jsonb_typeof(p_fields) is distinct from 'object'
    or char_length(title_text) not between 1 and 140 or char_length(description_text) > 2000
    or char_length(source_text) > 500 or char_length(author_text) > 150 or char_length(license_text) > 150
    or char_length(license_url_text) > 500 or char_length(alt_text_value) > 2000
    or char_length(changes_text) > 1000 or char_length(mesh_text) > 150
    or coalesce(rights_text, '') not in ('pending', 'confirmed') then
    raise exception 'Kiểm tra các trường metadata và trạng thái xác nhận.' using errcode = 'PT422';
  end if;
  if (source_text <> '' and not private.library_https(source_text))
    or (license_url_text <> '' and not private.library_https(license_url_text)) then
    raise exception 'Nguồn và giấy phép cần dùng URL HTTPS hợp lệ.' using errcode = 'PT422';
  end if;
  if rights_text = 'confirmed' and (source_text = '' or author_text = '' or license_text = '' or alt_text_value = '') then
    raise exception 'Nhập nguồn, tác giả, giấy phép và mô tả thay thế trước khi xác nhận.' using errcode = 'PT422';
  end if;

  if p_catalog then
    select * into model from public.organ_models where id = p_id for update;
    if not found then raise exception 'Không tìm thấy mục danh mục.' using errcode = 'PT404'; end if;
    if exists (select 1 from public.resources where legacy_model_id = model.id) or model.updated_at <> p_previous then
      raise exception 'Tài nguyên đã thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
    end if;
    locked := model.library_public_verified or model.r2_key is not null;
  else
    if p_id is null or p_id !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      raise exception 'Mã tài nguyên không hợp lệ.' using errcode = 'PT422';
    end if;
    select * into entry from public.resources where id = p_id::uuid for update;
    if not found then raise exception 'Không tìm thấy tài nguyên.' using errcode = 'PT404'; end if;
    if entry.updated_at <> p_previous then
      raise exception 'Tài nguyên đã thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
    end if;
    if entry.legacy_model_id is not null then
      select * into model from public.organ_models where id = entry.legacy_model_id for update;
      if model.updated_at is distinct from p_catalog_previous then
        raise exception 'Danh mục đã thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
      end if;
    end if;
    locked := private.library_file_locked(entry.id, entry.legacy_model_id);
  end if;

  if locked and license_text is distinct from coalesce(entry.license, model.license, '') then
    raise exception 'Giấy phép của tệp đã duyệt được cập nhật theo quy trình phát hành.' using errcode = 'PT409';
  end if;
  if rights_text = 'confirmed' and coalesce(nullif(entry.file_url, ''), nullif(model.path, '')) is null then
    raise exception 'Cần có tệp hoặc địa chỉ học liệu trước khi xác nhận quyền.' using errcode = 'PT422';
  end if;
  if (organ is not null and not exists (select 1 from public.organs where id = organ))
    or (system is not null and not exists (select 1 from public.body_systems where id = system)) then
    raise exception 'Cơ quan hoặc hệ được chọn không tồn tại.' using errcode = 'PT422';
  end if;

  if model.id is not null then
    if jsonb_typeof(p_fields->'publicUseAllowed') is distinct from 'boolean' then
      raise exception 'Chọn quyền sử dụng công khai cho danh mục.' using errcode = 'PT422';
    end if;
    public_allowed := (p_fields->>'publicUseAllowed')::boolean;
    if public_allowed and not model.public_use_allowed
      and (not model.library_public_verified or model.status <> 'ready' or rights_text <> 'confirmed') then
      raise exception 'Chỉ bật công khai cho tệp đã được duyệt phát hành và xác nhận quyền.' using errcode = 'PT409';
    end if;
    if not public_allowed and model.public_use_allowed and private.library_alias_in_use(model.id, true) then
      raise exception 'Tài nguyên còn được học liệu hoặc cấu hình công khai sử dụng.' using errcode = 'PT409';
    end if;

    update public.organ_models set title = title_text, organ_id = organ,
      source_url = source_text, author = author_text, license = case when locked then model.license else license_text end,
      license_url = nullif(license_url_text, ''), changes = nullif(changes_text, ''),
      alt_text = alt_text_value, mesh_name = mesh_text, rights_status = rights_text, public_use_allowed = public_allowed
    where id = model.id;
  end if;

  if entry.id is not null then
    update public.resources set title = title_text, description = description_text, organ_id = organ, system_id = system,
      source_url = nullif(source_text, ''), author = nullif(author_text, ''),
      license = case when locked then entry.license else nullif(license_text, '') end,
      license_url = nullif(license_url_text, ''), changes = nullif(changes_text, ''),
      alt_text = nullif(alt_text_value, ''), mesh_name = nullif(mesh_text, ''),
      rights_status = rights_text, rights_reviewed_at = clock_timestamp(),
      revision = revision + case when locked then 0 else 1 end, updated_at = clock_timestamp()
    where id = entry.id;
  end if;
end;
$$;

-- A replacement or evidence change through the file editor requires a fresh rights review.
create function private.refresh_library_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.object_key, new.file_url) is distinct from (old.object_key, old.file_url) or
    (new.rights_reviewed_at is not distinct from old.rights_reviewed_at and
     (new.source_url, new.author, new.license) is distinct from (old.source_url, old.author, old.license)) then
    new.rights_status := 'pending';
    new.rights_reviewed_at := null;
  end if;
  return new;
end;
$$;

create trigger resources_refresh_library_review
  before update of object_key, file_url, source_url, author, license on public.resources
  for each row execute function private.refresh_library_review();

-- The public viewer verifies both the file and its release revision.
create function private.keep_library_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.library_file_locked(old.id, old.legacy_model_id) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if (new.revision, new.object_key, new.file_url, new.resource_type, new.status, new.license)
      is not distinct from (old.revision, old.object_key, old.file_url, old.resource_type, old.status, old.license) then
      return new;
    end if;
  end if;
  raise exception 'Tệp đang được dùng trong bản phát hành. Dùng quy trình phát hành để thay tệp hoặc đổi trạng thái.' using errcode = 'PT409';
end;
$$;

create trigger resources_keep_library_publication
  before update of revision, object_key, file_url, resource_type, status, license or delete on public.resources
  for each row execute function private.keep_library_publication();

create function public.cloud_set_catalog_archived(p_id text, p_previous timestamptz, p_archive boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  model public.organ_models%rowtype;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được quản lý thư viện.' using errcode = '42501';
  end if;
  select * into model from public.organ_models where id = p_id for update;
  if not found then raise exception 'Không tìm thấy mục danh mục.' using errcode = 'PT404'; end if;
  if p_archive is null or model.updated_at is distinct from p_previous or p_archive = (model.status = 'archived')
    or exists (select 1 from public.resources where legacy_model_id = p_id) then
    raise exception 'Tài nguyên đã thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
  end if;
  if p_archive then
    if private.library_alias_in_use(p_id, false) then
      raise exception 'Tài nguyên còn được học liệu, nhiệm vụ hoặc cấu hình công khai sử dụng.' using errcode = 'PT409';
    end if;
    update public.organ_models set library_previous_status = model.status, status = 'archived' where id = p_id;
  else
    update public.organ_models set status = coalesce(model.library_previous_status, 'ready'), library_previous_status = null where id = p_id;
  end if;
end;
$$;

-- Validate catalog aliases as well as the upload registry when adding a new reference.
create or replace function private.check_new_resource_references()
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
  for item in select r.status from public.resources r where r.id::text = any(ids) or r.legacy_model_id = any(ids)
    order by r.id for share loop
    if item.status = 'archived' then
      raise exception 'Tài nguyên đã lưu trữ. Chọn tài nguyên khác hoặc khôi phục trước.' using errcode = 'PT409';
    end if;
  end loop;
  for item in select m.status, m.public_use_allowed from public.organ_models m where m.id = any(ids)
    order by m.id for share loop
    if item.status = 'archived' or (tg_table_name = 'public_settings' and not item.public_use_allowed) then
      raise exception 'Tài nguyên danh mục chưa sẵn sàng để liên kết.' using errcode = 'PT409';
    end if;
  end loop;
  return new;
end;
$$;

revoke insert, update, delete on public.organ_models from authenticated;
revoke all on function private.library_file_locked(uuid,text), private.library_alias_in_use(text,boolean),
  private.library_https(text), private.refresh_library_review(), private.keep_library_publication(),
  public.cloud_library_locked_resources(),
  public.cloud_save_library_metadata(text,boolean,timestamptz,timestamptz,jsonb),
  public.cloud_set_catalog_archived(text,timestamptz,boolean) from public, anon, authenticated, service_role;
grant execute on function public.cloud_library_locked_resources(),
  public.cloud_save_library_metadata(text,boolean,timestamptz,timestamptz,jsonb),
  public.cloud_set_catalog_archived(text,timestamptz,boolean) to authenticated;

commit;
