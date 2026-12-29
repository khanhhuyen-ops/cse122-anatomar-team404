begin;

create function public.cloud_organ_memory(p_organ_id text, p_active boolean default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được lưu tiến độ ghi nhớ.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organs where id = p_organ_id and kind = 'organ') then
    raise exception 'Không tìm thấy cơ quan.' using errcode = 'PT404';
  end if;

  if p_active is not null then
    if p_active then
      insert into public.memorized_markers (id, student_id, organ_id, marked_at)
      values ('memory.' || gen_random_uuid()::text, actor_id, p_organ_id, now())
      on conflict (student_id, organ_id) do update
        set active = true, marked_at = excluded.marked_at
        where not public.memorized_markers.active;
    else
      update public.memorized_markers
      set active = false, marked_at = null
      where student_id = actor_id and organ_id = p_organ_id and active;
    end if;
  end if;

  return exists (
    select 1 from public.memorized_markers
    where student_id = actor_id and organ_id = p_organ_id and active
  );
end;
$$;

create function public.cloud_memory_progress()
returns table ("systemId" text, "systemName" text, memorized integer, total integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được xem tiến độ ghi nhớ của mình.' using errcode = '42501';
  end if;

  return query
  select systems.id, systems.name_vi, count(markers.organ_id)::integer, count(organs.id)::integer
  from public.body_systems systems
  join public.organs organs
    on (organs.system_id = systems.id or systems.id = any(organs.system_ids)) and organs.kind = 'organ'
  left join public.memorized_markers markers
    on markers.organ_id = organs.id and markers.student_id = actor_id and markers.active
  group by systems.id, systems.name_vi
  order by systems.name_vi, systems.id;
end;
$$;

revoke all on function public.cloud_organ_memory(text, boolean), public.cloud_memory_progress()
  from public, anon, authenticated, service_role;
grant execute on function public.cloud_organ_memory(text, boolean), public.cloud_memory_progress()
  to authenticated;

commit;
