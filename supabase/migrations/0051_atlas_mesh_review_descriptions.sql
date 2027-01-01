begin;

create function private.require_atlas_mesh_descriptions()
returns trigger language plpgsql set search_path = '' as $$
declare
  missing_mesh text;
begin
  if new.content_type <> 'organ' or new.state <> 'pending' then return new; end if;
  if jsonb_typeof(new.resources) is distinct from 'array' then
    raise exception 'Danh sách tài nguyên phải là một mảng.' using errcode = 'PT422';
  end if;

  select coalesce(nullif(btrim(mesh->>'name'), ''), 'bộ phận')
  into missing_mesh
  from jsonb_array_elements(new.resources) resource
  cross join lateral jsonb_array_elements(case when jsonb_typeof(resource->'partFiles') = 'array'
    then resource->'partFiles' else '[]'::jsonb end) part
  cross join lateral jsonb_array_elements(case when jsonb_typeof(part->'meshes') = 'array'
    then part->'meshes' else '[]'::jsonb end) mesh
  where jsonb_typeof(mesh->'modelLocation') is distinct from 'string'
     or jsonb_typeof(mesh->'modelFunction') is distinct from 'string'
     or coalesce(mesh->>'modelLocation', '') !~ '[^[:space:]]'
     or coalesce(mesh->>'modelFunction', '') !~ '[^[:space:]]'
  limit 1;

  if found then
    raise exception 'Bổ sung vị trí và chức năng cho «%».', missing_mesh using errcode = 'PT422';
  end if;
  return new;
end;
$$;

create trigger content_versions_require_atlas_mesh_descriptions
  before insert or update of state, resources on public.content_versions
  for each row execute function private.require_atlas_mesh_descriptions();

revoke all on function private.require_atlas_mesh_descriptions() from public, anon, authenticated;

commit;
