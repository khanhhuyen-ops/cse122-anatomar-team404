begin;

create function public.cloud_student_class_library(p_class text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  group_row public.classes;
  teacher_name text;
  materials jsonb := '[]'::jsonb;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở học liệu của lớp.' using errcode = '42501';
  end if;
  select c.* into group_row from public.classes c join public.class_members m on m.class_id = c.id
  where c.id = p_class and m.student_id = actor;
  if not found then
    raise exception 'Không tìm thấy lớp bạn đã tham gia.' using errcode = 'PT404';
  end if;
  select name into teacher_name from public.profiles where id = group_row.teacher_id;

  if group_row.status = 'open' then
    with versions as (
      select m.id, m.kind, v.title, v.organ_id, v.system_id, v.visibility, v.class_ids, v.resources
      from private.teacher_materials m join public.content_versions v on v.id = m.published_version_id
        and v.content_id = m.id and v.content_type = m.kind
      where m.archived_at is null and v.state = 'published' and not private.is_managed_classroom_id(m.id)
        and private.can_view_scoped_content(v.visibility, v.class_ids)
    ), items as (
      select id, kind, title, organ_id, system_id, null::text as resource_id, null::text as resource_kind
      from versions where visibility = 'class' and p_class = any(class_ids)
      union all
      select v.id, 'resource', r->>'title', v.organ_id, v.system_id, r->>'id', r->>'kind'
      from versions v
      cross join lateral jsonb_array_elements(case when jsonb_typeof(v.resources) = 'array'
        then v.resources else '[]'::jsonb end) r
      where v.kind = 'organ' and v.organ_id is not null
        and (v.visibility <> 'class' or not coalesce(p_class = any(v.class_ids), false))
        and r->>'visibility' = 'class' and r->>'kind' in ('svg','image','pdf','model','video','animation')
        and case when jsonb_typeof(r->'classIds') = 'array' then (r->'classIds') ? p_class
          else p_class = any(v.class_ids) end and nullif(r->>'id', '') is not null
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'title', title, 'organId', organ_id,
      'systemId', system_id, 'resourceId', resource_id, 'resourceKind', resource_kind)
      order by title, kind, id, resource_id), '[]'::jsonb)
    into materials from items;
  end if;
  return jsonb_build_object('name', group_row.name, 'teacher', teacher_name, 'status', group_row.status, 'materials', materials);
end;
$$;

revoke all on function public.cloud_student_class_library(text) from public, anon, authenticated;
grant execute on function public.cloud_student_class_library(text) to authenticated;

commit;
