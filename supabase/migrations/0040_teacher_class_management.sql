begin;

create function public.cloud_teacher_classes()
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được quản lý lớp.' using errcode = '42501';
  end if;
  return query
    select jsonb_build_object('id', c.id, 'name', c.name, 'description', c.description, 'status', c.status,
      'joinCode', case when c.status = 'open' then c.join_code end,
      'studentCount', (select count(*) from public.class_members where class_id = c.id),
      'archivedAt', s.report->'frozenAt')
    from public.classes c left join private.teacher_report_snapshots s on s.class_id = c.id
    where c.teacher_id = private.current_profile_id()
    order by c.created_at desc, c.id;
end;
$$;

create function public.cloud_create_teaching_class(p_name text, p_description text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  created jsonb;
begin
  if char_length(coalesce(p_description, '')) > 1200 then
    raise exception 'Mô tả lớp tối đa 1.200 ký tự.' using errcode = 'PT422';
  end if;
  created := public.cloud_create_class(p_name);
  update public.classes set description = btrim(coalesce(p_description, ''))
  where id = created->>'id' and teacher_id = private.current_profile_id();
  return created;
end;
$$;

create function public.cloud_teacher_class_materials(p_class text, p_material text default null, p_resource text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  matches jsonb;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên phụ trách được xem học liệu.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.classes c where c.id = p_class and c.teacher_id = actor) then
    raise exception 'Không tìm thấy lớp bạn phụ trách.' using errcode = 'PT404';
  end if;
  select coalesce(jsonb_agg(ch || case when p_material is not null then jsonb_build_object('version', to_jsonb(v))
    else '{}'::jsonb end order by ch->>'title', ch->>'contentId', ch->>'resourceId'), '[]'::jsonb) into matches
  from private.cloud_assignment_choices(actor, p_class) ch
  join public.content_versions v on v.id = ch->>'versionId' and v.content_id = ch->>'contentId'
  where not private.is_managed_classroom_id(v.content_id)
    and (p_material is null or (v.content_id = p_material and ch->>'resourceId' is not distinct from p_resource))
    and case
      when v.visibility = 'class' and p_class = any(v.class_ids) then ch->>'resourceId' is null
      else ch->>'resourceId' is not null and exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(v.resources) = 'array' then v.resources else '[]'::jsonb end) r
        where r->>'id' = ch->>'resourceId' and r->>'visibility' = 'class'
          and (coalesce(r->'classIds', to_jsonb(v.class_ids)) ? p_class)
      )
    end;
  if p_material is not null then
    if jsonb_array_length(matches) = 0 then
      raise exception 'Không tìm thấy học liệu dành cho lớp.' using errcode = 'PT404';
    end if;
    return matches->0;
  end if;
  return matches;
end;
$$;

revoke all on function public.cloud_teacher_classes(), public.cloud_create_teaching_class(text,text),
  public.cloud_teacher_class_materials(text,text,text) from public, anon, authenticated;
grant execute on function public.cloud_teacher_classes(), public.cloud_create_teaching_class(text,text),
  public.cloud_teacher_class_materials(text,text,text) to authenticated;

commit;
