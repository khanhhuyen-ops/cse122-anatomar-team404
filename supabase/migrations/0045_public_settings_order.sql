begin;

create or replace function public.cloud_admin_site_settings(
  p_systems text[], p_organs text[], p_assets text[], p_previous_update timestamptz
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_update timestamptz;
  active_systems integer;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được lưu cấu hình công khai.' using errcode = '42501';
  end if;

  if p_systems is null or cardinality(p_systems) not between 1 and 50
    or p_organs is null or cardinality(p_organs) > 50 or p_assets is null or cardinality(p_assets) > 50
    or array_position(p_systems,null) is not null or array_position(p_organs,null) is not null
    or array_position(p_assets,null) is not null then
    raise exception 'Chọn ít nhất một hệ. Mỗi danh sách có tối đa 50 mục.' using errcode = 'PT422';
  end if;

  select updated_at into current_update from public.public_settings where id = 'default' for update;
  if not found or current_update is distinct from p_previous_update then
    raise exception 'Cấu hình vừa thay đổi. Hãy tải lại trang.' using errcode = 'PT409';
  end if;

  -- Keep the first occurrence so the order sent by the editor remains authoritative.
  select array_agg(id order by position) into p_systems from (
    select id,min(i) as position from unnest(p_systems) with ordinality list(id,i) group by id
  ) ordered;
  select coalesce(array_agg(id order by position),'{}') into p_organs from (
    select id,min(i) as position from unnest(p_organs) with ordinality list(id,i) group by id
  ) ordered;
  select coalesce(array_agg(id order by position),'{}') into p_assets from (
    select id,min(i) as position from unnest(p_assets) with ordinality list(id,i) group by id
  ) ordered;

  select count(*) into active_systems from (
    select id from public.body_systems
    where id = any(p_systems) and archived_at is null
    order by id for update
  ) active;
  if active_systems <> cardinality(p_systems)
    or exists (select 1 from unnest(p_organs) ids(id) where not exists
      (select 1 from public.organs where id = ids.id))
    or exists (select 1 from unnest(p_assets) ids(id) where not exists
      (select 1 from public.organ_models where id = ids.id and public_use_allowed and status = 'ready')) then
    raise exception 'Cấu hình chứa mục không sẵn sàng để công khai.' using errcode = 'PT422';
  end if;

  update public.public_settings set featured_system_ids = p_systems,
    featured_organ_ids = p_organs, featured_asset_ids = p_assets
  where id = 'default';
  -- Removing a featured system hides it from the visitor catalog while leaving
  -- the broader signed-in teaching catalog available.
  update public.body_systems set is_public = true
  where id = any(p_systems) and archived_at is null and not is_public;
end;
$$;

commit;
