begin;

create function private.cloud_student_assignment_item(p_assignment text, p_item text, p_active boolean)
returns public.assignment_items
language plpgsql set search_path = ''
as $$
declare selected public.assignment_items%rowtype;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được thực hiện nhiệm vụ của lớp.' using errcode = '42501';
  end if;
  select i.* into selected from public.assignment_items i join public.assignments a on a.id = i.assignment_id
  join public.classes c on c.id = a.class_id and c.status = 'open'
  join public.class_members m on m.class_id = c.id and m.student_id = private.current_profile_id()
  where i.id = p_item and a.id = p_assignment and (a.starts_at is null or a.starts_at <= now()) and (
    a.status = 'assigned' and (not p_active or a.due_at is null or now() < a.due_at)
    or (not p_active and a.status = 'closed')
  ) for share of a, c, m;
  if not found then raise exception 'Mục nhiệm vụ hiện không khả dụng.' using errcode = 'PT404'; end if;
  return selected;
end;
$$;

create function public.cloud_get_assignment_item(p_assignment text, p_item text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  selected public.assignment_items%rowtype := private.cloud_student_assignment_item(p_assignment, p_item, false);
  assignment public.assignments%rowtype;
  material jsonb;
  item jsonb;
begin
  select * into strict assignment from public.assignments where id = p_assignment;
  select value into strict item from jsonb_array_elements(private.cloud_assignment_items(p_assignment)) where value->>'id' = selected.id;
  if selected.item_type in ('organ', 'visual') then
    select jsonb_build_object('title', v.title, 'anatomy', v.anatomy, 'function', v.function_text, 'location', v.location,
      'sourceUrl', v.source_url, 'resources', coalesce((
        select jsonb_agg(r.item) from jsonb_array_elements(v.resources) r(item)
        where (selected.resource_id is null or r.item->>'id' = selected.resource_id)
          and (coalesce(r.item->>'visibility', v.visibility) in ('public', 'students') or
            (coalesce(r.item->>'visibility', v.visibility) = 'class' and
             (coalesce(r.item->'classIds', to_jsonb(v.class_ids)) ? assignment.class_id)))
      ), '[]'::jsonb), 'organId', v.organ_id, 'systemId', v.system_id,
      'svg', v.svg, 'annotations', v.annotations) into material from public.content_versions v
    where v.id = selected.version_id and v.content_id = selected.content_id and v.content_type = selected.item_type
      and v.state in ('published', 'superseded', 'archived');
    if not found then raise exception 'Bản học liệu đã giao hiện không khả dụng.' using errcode = 'PT404'; end if;
  end if;
  return jsonb_build_object('assignment', private.cloud_assignment_summary(assignment), 'assigned', item, 'material', material,
    'progress', private.cloud_assignment_progress(assignment, private.current_profile_id()));
end;
$$;

create function private.record_cloud_assignment_progress(i public.assignment_items, p_done boolean)
returns void language sql set search_path = ''
as $$
  insert into public.assignment_progress as progress (id, student_id, assignment_id, item_id, opened_at, completed_at)
  values ('progress.' || gen_random_uuid()::text, private.current_profile_id(), i.assignment_id, i.id, now(),
    case when p_done then now() end)
  on conflict (student_id, assignment_id, item_id) do update set
    opened_at = coalesce(progress.opened_at, excluded.opened_at), completed_at = coalesce(progress.completed_at, excluded.completed_at);
$$;

create function public.cloud_confirm_assignment_item(p_assignment text, p_item text, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare selected public.assignment_items%rowtype := private.cloud_student_assignment_item(p_assignment, p_item, true);
begin
  if p_done is null or selected.item_type not in ('visual', 'reading', 'organ') then
    raise exception 'Mục này cần hoàn thành qua hoạt động được giao.' using errcode = 'PT422';
  end if;
  perform private.record_cloud_assignment_progress(selected, p_done);
end;
$$;

revoke all on function private.cloud_student_assignment_item(text,text,boolean),
  private.record_cloud_assignment_progress(public.assignment_items,boolean) from public, anon, authenticated;
revoke all on function public.cloud_get_assignment_item(text,text), public.cloud_confirm_assignment_item(text,text,boolean)
  from public, anon, authenticated;
grant execute on function public.cloud_get_assignment_item(text,text), public.cloud_confirm_assignment_item(text,text,boolean) to authenticated;

commit;
