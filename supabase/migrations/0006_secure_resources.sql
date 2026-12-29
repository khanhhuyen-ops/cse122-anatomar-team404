begin;

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  organ_id text references public.organs(id),
  system_id text references public.body_systems(id),
  legacy_model_id text unique references public.organ_models(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 140),
  description text not null default '' check (length(description) <= 2000),
  source_url text,
  author text,
  license text,
  resource_type text not null check (resource_type in ('glb', 'usdz', 'pdf', 'image', 'video')),
  storage_provider text not null default 'r2' check (storage_provider in ('local_asset', 'r2')),
  object_key text unique,
  file_url text not null,
  thumbnail_url text,
  thumbnail_object_key text unique,
  file_size bigint check (file_size between 1 and 157286400),
  mime_type text,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (storage_provider = 'local_asset' and object_key is null and thumbnail_object_key is null
      and file_url ~ '^assets/[[:alnum:]_ /.-]+$' and file_url !~ '(^|/)\.\.?(/|$)')
    or (storage_provider = 'r2' and object_key is not null and object_key like 'resources/%'
      and (file_url like 'https://%' or file_url ~ '^http://(localhost|127[.]0[.]0[.]1)(:[0-9]+)?/')
      and file_size is not null and mime_type is not null)
  )
);

create index resources_organ_idx on public.resources (organ_id, status);
create index resources_system_idx on public.resources (system_id, status);
create index resources_owner_idx on public.resources (created_by);
alter table public.resources enable row level security;
revoke all on public.resources from public, anon, authenticated;
grant select on public.resources to authenticated;
grant select, insert, update, delete on public.resources to service_role;
grant select (auth_user_id, role, is_active) on public.profiles to service_role;

create policy resources_read on public.resources for select to authenticated using (
  private.current_profile_id() is not null
  and (status = 'published' or private.is_teacher() or private.is_admin())
);

-- Pending uploads and cleanup tombstones belong to the server. Do not grant browser roles access.
create table public.resource_objects (
  object_key text primary key check (
    object_key ~ '^resources/(glb|usdz|pdf|image|video)/[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}\.(glb|usdz|pdf|png|jpg|jpeg|webp|mp4)$'
  ),
  resource_id uuid not null,
  uploader uuid references auth.users(id) on delete set null,
  slot text not null check (slot in ('file', 'thumbnail')),
  resource_type text not null check (resource_type in ('glb', 'usdz', 'pdf', 'image', 'video')),
  mime_type text not null,
  file_size bigint not null check (file_size between 1 and 157286400),
  put_expires_at timestamptz not null,
  expires_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending', 'attached', 'deleting'))
);

create index resource_objects_resource_idx on public.resource_objects (resource_id, state);
create index resource_objects_cleanup_idx on public.resource_objects (state, expires_at, put_expires_at);
alter table public.resource_objects enable row level security;
revoke all on public.resource_objects from public, anon, authenticated;
grant select, insert, update, delete on public.resource_objects to service_role;

-- Copy metadata where the existing catalog already points at a safe bundled path.
-- Keep organ_models and all existing lesson references intact.
insert into public.resources (legacy_model_id, organ_id, system_id, title, description, source_url, author, license, resource_type,
  storage_provider, file_url, thumbnail_url, status, created_at, updated_at)
select model.id, model.organ_id, organ.system_id, left(model.title, 140), left(model.alt_text, 2000),
  nullif(model.source_url, ''), nullif(model.author, ''), nullif(model.license, ''),
  case when model.kind = 'model' and model.path ~* '\.usdz$' then 'usdz'
       when model.kind = 'model' then 'glb' else model.kind end,
  'local_asset', model.path,
  case when model.poster ~ '^assets/[[:alnum:]_ /.-]+$' and model.poster !~ '(^|/)\.\.?(/|$)'
    then model.poster end,
  case when model.status = 'archived' then 'archived'
       when model.status = 'ready' and model.public_use_allowed then 'published'
       else 'draft' end,
  model.created_at, model.updated_at
from public.organ_models model
left join public.organs organ on organ.id = model.organ_id
where model.kind in ('model', 'pdf', 'image', 'video')
  and (model.kind <> 'model' or model.path ~* '\.(glb|usdz)$')
  and trim(model.title) <> ''
  and model.path ~ '^assets/[[:alnum:]_ /.-]+$' and model.path !~ '(^|/)\.\.?(/|$)'
on conflict (legacy_model_id) do nothing;

-- Only Edge can call these mutations. Re-check staff and ownership inside the transaction.
create function public.r2_resource_change(p_actor uuid, p_action text, p_input jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff_role text;
  target_id uuid := (p_input->>'id')::uuid;
  existing public.resources%rowtype;
  changed public.resources%rowtype;
  ticket public.resource_objects%rowtype;
  new_file public.resource_objects%rowtype;
  new_thumbnail public.resource_objects%rowtype;
  provider text;
  resource_kind text := p_input->>'resourceType';
  file_key text := nullif(p_input->>'objectKey', '');
  thumb_key text := nullif(p_input->>'thumbnailKey', '');
  thumb_href text;
  file_href text;
  remove_thumb boolean := coalesce((p_input->>'removeThumbnail')::boolean, false);
begin
  select role into staff_role from public.profiles
    where auth_user_id = p_actor and is_active for share;
  if staff_role is null or staff_role not in ('teacher', 'admin') then
    raise exception 'staff required' using errcode = '42501';
  end if;

  if p_action = 'discard' then
    select * into ticket from public.resource_objects where object_key = file_key for update;
    if not found then return jsonb_build_object('queued', false); end if;
    if (ticket.uploader is distinct from p_actor and staff_role <> 'admin') then
      raise exception 'upload owner required' using errcode = '42501';
    end if;
    if ticket.state = 'attached' then
      raise exception 'object is in use' using errcode = 'PT409';
    end if;
    update public.resource_objects set state = 'deleting' where object_key = file_key;
    return jsonb_build_object('queued', true, 'keys', jsonb_build_array(file_key));
  end if;

  if target_id is null then raise exception 'resource id required' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_id::text, 606));
  select * into existing from public.resources where id = target_id for update;
  if existing.id is not null and existing.created_by is distinct from p_actor and staff_role <> 'admin' then
    raise exception 'resource owner required' using errcode = '42501';
  end if;

  if p_action = 'reserve' then
    if existing.id is null and p_input->>'revision' is not null then
      raise exception 'resource no longer exists' using errcode = 'PT409';
    end if;
    if existing.id is not null and existing.revision is distinct from (p_input->>'revision')::integer then
      raise exception 'resource changed' using errcode = 'PT409';
    end if;
    -- Serialize quota checks for different resources belonging to the same uploader.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text, 607));
    if (select count(*) from public.resource_objects
        where uploader = p_actor and state = 'pending' and expires_at > now()) >= 20 then
      raise exception 'too many pending uploads' using errcode = 'PT429';
    end if;
    insert into public.resource_objects (object_key, resource_id, uploader, slot, resource_type, mime_type,
      file_size, put_expires_at, expires_at)
    values (file_key, target_id, p_actor, p_input->>'slot', resource_kind, p_input->>'mimeType',
      (p_input->>'size')::bigint, clock_timestamp() + interval '6 minutes', now() + interval '1 hour');
    return jsonb_build_object('reserved', true);
  end if;

  if existing.revision is distinct from (p_input->>'revision')::integer then
    raise exception 'resource changed' using errcode = 'PT409';
  end if;

  if p_action = 'delete' then
    if existing.id is null then return jsonb_build_object('deleted', false, 'keys', '[]'::jsonb); end if;
    update public.resource_objects set state = 'deleting'
      where object_key in (existing.object_key, existing.thumbnail_object_key);
    delete from public.resources where id = target_id;
    return jsonb_build_object('deleted', true, 'keys', to_jsonb(array_remove(
      array[existing.object_key, existing.thumbnail_object_key], null)));
  end if;
  if p_action <> 'save' then raise exception 'invalid action' using errcode = '22023'; end if;

  if file_key is not null then
    select * into new_file from public.resource_objects
      where object_key = file_key and resource_id = target_id and uploader = p_actor and slot = 'file'
        and state = 'pending' and expires_at > now() for update;
    if not found or new_file.resource_type is distinct from resource_kind then
      raise exception 'file reservation invalid' using errcode = 'PT409';
    end if;
  end if;
  if thumb_key is not null then
    select * into new_thumbnail from public.resource_objects
      where object_key = thumb_key and resource_id = target_id and uploader = p_actor and slot = 'thumbnail'
        and resource_type = 'image' and state = 'pending' and expires_at > now() for update;
    if not found then raise exception 'thumbnail reservation invalid' using errcode = 'PT409'; end if;
  end if;

  if existing.id is null and file_key is null then
    raise exception 'new resource requires uploaded file' using errcode = '22023';
  end if;
  if file_key is null and resource_kind is distinct from existing.resource_type then
    raise exception 'changing resource type requires uploaded file' using errcode = '22023';
  end if;
  if existing.storage_provider = 'local_asset' and file_key is null and thumb_key is not null then
    raise exception 'replace local file before attaching R2 thumbnail' using errcode = '22023';
  end if;

  provider := case when file_key is not null then 'r2' else existing.storage_provider end;
  file_href := coalesce(p_input->>'fileUrl', existing.file_url);
  thumb_href := case when thumb_key is not null then p_input->>'thumbnailUrl'
                    when remove_thumb then null else existing.thumbnail_url end;
  update public.resource_objects set state = 'attached' where object_key in (file_key, thumb_key);
  update public.resource_objects set state = 'deleting' where
    (file_key is not null and object_key = existing.object_key)
    or ((thumb_key is not null or remove_thumb) and object_key = existing.thumbnail_object_key);

  insert into public.resources (id, organ_id, system_id, title, description, source_url, author, license, resource_type, storage_provider,
    object_key, file_url, thumbnail_url, thumbnail_object_key, file_size, mime_type, status, created_by)
  values (target_id, nullif(p_input->>'organId', ''), nullif(p_input->>'systemId', ''), trim(p_input->>'title'),
    coalesce(p_input->>'description', ''), nullif(p_input->>'sourceUrl', ''), nullif(p_input->>'author', ''),
    nullif(p_input->>'license', ''), resource_kind, provider, coalesce(file_key, existing.object_key), file_href,
    thumb_href, case when remove_thumb then thumb_key else coalesce(thumb_key, existing.thumbnail_object_key) end,
    coalesce(new_file.file_size, existing.file_size), coalesce(new_file.mime_type, existing.mime_type),
    p_input->>'status', p_actor)
  on conflict (id) do update set
    organ_id = excluded.organ_id, system_id = excluded.system_id, title = excluded.title,
    description = excluded.description, source_url = excluded.source_url, author = excluded.author, license = excluded.license,
    resource_type = excluded.resource_type, storage_provider = excluded.storage_provider,
    object_key = excluded.object_key, file_url = excluded.file_url, thumbnail_url = excluded.thumbnail_url,
    thumbnail_object_key = excluded.thumbnail_object_key, file_size = excluded.file_size, mime_type = excluded.mime_type,
    status = excluded.status, revision = public.resources.revision + 1, updated_at = clock_timestamp()
  returning * into changed;

  return jsonb_build_object('resource', to_jsonb(changed), 'keys', to_jsonb(array_remove(array[
    case when file_key is not null then existing.object_key end,
    case when thumb_key is not null or remove_thumb then existing.thumbnail_object_key end
  ], null)));
end;
$$;

create function public.r2_resource_cleanup(p_actor uuid)
returns setof public.resource_objects
language plpgsql
set search_path = ''
as $$
declare
  staff_role text;
begin
  -- NULL is reserved for a service-authenticated scheduled sweep.
  if p_actor is not null then
    select role into staff_role from public.profiles where auth_user_id = p_actor and is_active;
    if staff_role is null or staff_role not in ('teacher', 'admin') then
      raise exception 'staff required' using errcode = '42501';
    end if;
  end if;
  return query
    with ready as (
      select object_key from public.resource_objects
      where put_expires_at <= now() and (state = 'deleting' or (state = 'pending' and expires_at <= now()))
        and (p_actor is null or staff_role = 'admin' or uploader = p_actor)
      order by put_expires_at limit 25 for update skip locked
    )
    update public.resource_objects o set state = 'deleting' from ready
    where o.object_key = ready.object_key returning o.*;
end;
$$;

revoke execute on function public.r2_resource_change(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.r2_resource_cleanup(uuid) from public, anon, authenticated;
grant execute on function public.r2_resource_change(uuid, text, jsonb) to service_role;
grant execute on function public.r2_resource_cleanup(uuid) to service_role;

commit;
