begin;

create function private.keep_referenced_taxonomy()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'body_systems' then
    if old.archived_at is not null or new.archived_at is null then return new; end if;
    if exists (select 1 from public.organs o where old.id = o.system_id or old.id = any(o.system_ids)
        or o.memberships @> jsonb_build_array(jsonb_build_object('systemId', old.id)))
      or exists (select 1 from public.system_subdivisions where system_id = old.id and archived_at is null)
      or exists (select 1 from public.public_settings where old.id = any(featured_system_ids))
      or exists (select 1 from public.content_versions where system_id = old.id and state in ('draft', 'pending', 'published'))
      or exists (select 1 from public.assignment_items where system_id = old.id or old.id = any(system_ids)) then
      raise exception 'Hệ cơ quan còn được danh mục, học liệu, nhiệm vụ hoặc cấu hình công khai tham chiếu.' using errcode = 'PT409';
    end if;
    new.is_public := false;
  elsif (old.archived_at is null and new.archived_at is not null) or new.system_id <> old.system_id then
    if exists (select 1 from public.organs o
      where o.memberships @> jsonb_build_array(jsonb_build_object('subdivisionId', old.id))) then
      raise exception 'Đề mục còn được cơ quan tham chiếu.' using errcode = 'PT409';
    end if;
  end if;
  return new;
end;
$$;

create trigger body_systems_keep_references
  before update of archived_at on public.body_systems
  for each row execute function private.keep_referenced_taxonomy();

create trigger subdivisions_keep_references
  before update of archived_at, system_id on public.system_subdivisions
  for each row execute function private.keep_referenced_taxonomy();

create function private.check_active_taxonomy_reference()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  systems text[];
  old_systems text[] := '{}';
  old_memberships jsonb := '[]'::jsonb;
  entry record;
begin
  if tg_table_name = 'public_settings' then
    systems := new.featured_system_ids;
    old_systems := old.featured_system_ids;
  elsif tg_table_name = 'system_subdivisions' then
    if new.archived_at is not null then return new; end if;
    systems := array[new.system_id];
    if tg_op = 'UPDATE' and old.archived_at is null then old_systems := array[old.system_id]; end if;
  else
    systems := new.system_ids || array[new.system_id];
    if tg_op = 'UPDATE' then
      old_systems := old.system_ids || array[old.system_id];
      old_memberships := old.memberships;
    end if;
    if jsonb_typeof(new.memberships) <> 'array' then
      raise exception 'Danh sách hệ và đề mục của cơ quan không hợp lệ.' using errcode = 'PT422';
    end if;
    systems := systems || array(select m->>'systemId' from jsonb_array_elements(new.memberships) m);
    old_systems := old_systems || array(select m->>'systemId' from jsonb_array_elements(old_memberships) m);
    for entry in
      select m->>'systemId' as system_id, m->>'subdivisionId' as id
      from jsonb_array_elements(new.memberships) m
      where nullif(m->>'subdivisionId', '') is not null
      except
      select m->>'systemId', m->>'subdivisionId' from jsonb_array_elements(old_memberships) m
      order by id, system_id
    loop
      perform 1 from public.system_subdivisions d where d.id = entry.id and d.system_id = entry.system_id
        and d.archived_at is null for share;
      if not found then
        raise exception 'Chọn đề mục đang hoạt động và thuộc hệ cơ quan đã chọn.' using errcode = 'PT409';
      end if;
    end loop;
  end if;
  for entry in select unnest(systems) as id except select unnest(old_systems) order by id loop
    if entry.id is null then continue; end if;
    perform 1 from public.body_systems s where s.id = entry.id and s.archived_at is null for share;
    if not found then
      raise exception 'Chọn hệ cơ quan đang hoạt động.' using errcode = 'PT409';
    end if;
  end loop;
  return new;
end;
$$;

create trigger organs_check_taxonomy_reference
  before insert or update of system_id, system_ids, memberships on public.organs
  for each row execute function private.check_active_taxonomy_reference();

create trigger subdivisions_check_taxonomy_reference
  before insert or update of system_id, archived_at on public.system_subdivisions
  for each row execute function private.check_active_taxonomy_reference();

create trigger featured_systems_check_taxonomy_reference
  before update of featured_system_ids on public.public_settings
  for each row execute function private.check_active_taxonomy_reference();

revoke all on function private.keep_referenced_taxonomy(), private.check_active_taxonomy_reference()
  from public, anon, authenticated, service_role;

commit;
