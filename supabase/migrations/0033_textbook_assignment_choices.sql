begin;

create or replace function private.cloud_assignment_choices(p_teacher text, p_class text)
returns setof jsonb
language sql stable set search_path = ''
as $$
  with activities as (
    select id, 'organ'::text as kind, published_version_id from public.organ_lessons where owner_id = p_teacher and archived_at is null
    union all select id, 'visual', published_version_id from public.visual_lessons where owner_id = p_teacher and archived_at is null
    union all select id, 'quiz', published_version_id from public.quizzes where owner_id = p_teacher and archived_at is null
    union all select id, 'flash', published_version_id from public.flashcard_groups where owner_id = p_teacher and archived_at is null
  ), published as (
    select v.*, a.kind from activities a join public.content_versions v on v.id = a.published_version_id
      and v.content_id = a.id and v.content_type = a.kind and v.state = 'published'
    where v.visibility in ('public', 'students') or (v.visibility = 'class' and p_class = any(v.class_ids))
  ), choices as (
    select jsonb_build_object('type', v.kind, 'kind', case when v.kind = 'organ' then 'theory' else v.kind end,
      'contentId', v.content_id, 'versionId', v.id, 'versionNumber', v.version_number, 'systemId', v.system_id,
      'organId', v.organ_id, 'title', v.title) as item from published v
    union all select jsonb_build_object('type', v.kind, 'kind', case when r.item->>'kind' = 'model' then 'model' else 'resource' end,
      'resourceId', r.item->>'id', 'contentId', v.content_id, 'versionId', v.id, 'versionNumber', v.version_number,
      'systemId', v.system_id, 'organId', v.organ_id, 'title', coalesce(r.item->>'title', v.title))
    from published v cross join lateral jsonb_array_elements(v.resources) r(item)
    where v.kind in ('organ', 'visual') and nullif(r.item->>'id', '') is not null and (
      coalesce(r.item->>'visibility', v.visibility) in ('public','students') or
      (coalesce(r.item->>'visibility', v.visibility) = 'class' and
      (coalesce(r.item->'classIds', to_jsonb(v.class_ids)) ? p_class)))
    union all select jsonb_build_object('type', 'reading', 'kind', 'reading', 'contentId', 'anatomar-atlas',
      'versionId', 'anatomar-atlas.v1',  'resourceId', s.id, 'title', 'Đọc sơ đồ · ' || s.name_vi, 'pages', 'Atlas AnatomAR',
      'systemId', s.id, 'systemIds', array[s.id]::text[]) from public.body_systems s
      where s.is_public and s.archived_at is null
    union all select jsonb_build_object('type', 'reading', 'kind', 'reading', 'contentId', 'anatomy-textbook',
      'versionId', 'anatomy-textbook.yhn-2006.v1', 'versionNumber', 1, 'resourceId', b.id,
      'title', b.title, 'pages', format('Trang in %s–%s · Trang PDF %s–%s',
        b.printed_from, b.printed_to, b.pdf_from, b.pdf_to),
      'systemId', s.id, 'systemIds', b.system_ids)
    from public.textbook_sections b left join public.body_systems s on s.id = b.system_ids[1]
    where exists (select 1 from public.resources
      where id = '0e26a8c9-51f0-4656-af33-2aea59d05032' and status = 'published'
        and resource_type = 'pdf' and storage_provider = 'r2')
  )
  select item from choices order by item->>'title', item->>'contentId', item->>'resourceId';
$$;

create or replace function public.cloud_confirm_assignment_item(p_assignment text, p_item text, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare selected public.assignment_items%rowtype := private.cloud_student_assignment_item(p_assignment, p_item, true);
begin
  if p_done is null or selected.item_type not in ('visual', 'reading', 'organ') then
    raise exception 'Mục này cần hoàn thành qua hoạt động được giao.' using errcode = 'PT422';
  end if;
  if p_done and selected.item_type = 'reading' and selected.content_id = 'anatomy-textbook'
    and not exists (select 1 from public.assignment_progress
      where student_id = private.current_profile_id() and assignment_id = p_assignment
        and item_id = p_item and opened_at is not null) then
    raise exception 'Mở bài đọc trước khi xác nhận đã đọc.' using errcode = 'PT422';
  end if;
  perform private.record_cloud_assignment_progress(selected, p_done);
end;
$$;

commit;
