begin;

create function private.suggestion_scope_allows(p_student text, p_visibility text, p_classes text[])
returns boolean language sql stable set search_path = '' as $$
  select case
    when p_visibility = 'public' then true
    when p_visibility = 'students' then p_student is not null
    when p_visibility = 'class' then exists (
      select 1 from public.class_members where student_id = p_student and class_id = any(p_classes)
    )
    else false
  end;
$$;

create function private.suggestion_matches(
  p_suggestion public.topic_suggestions, p_version public.content_versions
)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(
    p_version.system_id = p_suggestion.system_id
    and private.suggestion_scope_allows(p_suggestion.requester_id, p_version.visibility, p_version.class_ids)
    and case when p_suggestion.topic_type = 'system' then p_version.content_type = 'visual'
      else p_version.content_type = 'organ' and p_version.organ_id = p_suggestion.organ_id
        and (p_suggestion.kind = 'theory' or exists (
          select 1 from jsonb_array_elements(p_version.resources) r
          where r->>'kind' = p_suggestion.kind
            and private.suggestion_scope_allows(p_suggestion.requester_id,
              coalesce(r->>'visibility',p_version.visibility),
              case when jsonb_typeof(r->'classIds') = 'array'
                then array(select jsonb_array_elements_text(r->'classIds'))
                else p_version.class_ids end)
        ))
      end,
    false);
$$;

create function private.complete_linked_suggestions(p_version public.content_versions)
returns void language sql set search_path = '' as $$
  with completed as (
    update public.topic_suggestions s set status = 'fulfilled', fulfilled_at = now()
    where s.status = 'accepted' and s.source = 'student' and s.target_content_id = p_version.content_id
      and p_version.state = 'published' and private.suggestion_matches(s, p_version)
      and exists (select 1 from private.teacher_materials m where m.kind = p_version.content_type
        and m.id = p_version.content_id and m.owner_id = s.assignee_id
        and m.published_version_id = p_version.id and m.archived_at is null)
    returning s.id, s.requester_id, s.requested_name, s.response_vi
  )
  insert into public.notifications (id, recipient_id, event, entity_id, title, message, href)
  select 'suggestion.fulfilled.' || id, requester_id, 'suggestion_response', id, requested_name,
    coalesce(nullif(response_vi, ''), 'Học liệu theo đề xuất đã được công bố.'), 'student-dashboard.html#requests'
  from completed where requester_id is not null
  on conflict (id) do update set message = excluded.message, is_read = false, read_at = null;
$$;

create function private.on_suggestion_material_published()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.state = 'published' and old.state <> new.state and new.content_type in ('organ','visual') then
    perform private.complete_linked_suggestions(new);
  end if;
  return new;
end;
$$;

create trigger complete_suggestions_on_publish
  after update of state on public.content_versions
  for each row execute function private.on_suggestion_material_published();

create function public.cloud_handle_suggestion(p_id text, p_action text, p_material text, p_response text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  item public.topic_suggestions;
  published_id text;
  kind text;
  working public.content_versions;
  published public.content_versions;
  reason text := nullif(btrim(p_response), '');
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên phụ trách được xử lý đề xuất.' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('transfer','link') or length(reason) > 1200 then
    raise exception 'Kiểm tra thao tác và giới hạn 1.200 ký tự.' using errcode = 'PT422';
  end if;

  select s.* into item from public.topic_suggestions s
  where s.id = p_id and s.source = 'student' and s.assignee_id = actor;
  if not found then
    raise exception 'Không tìm thấy đề xuất được giao.' using errcode = 'PT404';
  end if;
  kind := case when item.topic_type = 'system' then 'visual' else 'organ' end;
  if p_action = 'link' then
    -- Lock the material first, as the approval flow does, so an ongoing publication cannot miss this link.
    if kind = 'visual' then
      select published_version_id into published_id from public.visual_lessons
      where id = p_material and owner_id = actor and archived_at is null for share;
    else
      select published_version_id into published_id from public.organ_lessons
      where id = p_material and owner_id = actor and archived_at is null for share;
    end if;
    if not found then
      raise exception 'Chọn học liệu đang soạn hoặc đã công bố do bạn quản lý.' using errcode = 'PT422';
    end if;
  end if;
  select s.* into item from public.topic_suggestions s
  where s.id = p_id and s.assignee_id = actor and s.status in ('pending','accepted')
  for update;
  if not found then
    raise exception 'Đề xuất đã được cập nhật. Hãy tải lại.' using errcode = 'PT409';
  end if;
  if p_action = 'transfer' then
    update public.topic_suggestions set assignee_id = null, status = 'pending', target_content_id = null,
      reviewed_by = null, decided_at = null, response_vi = coalesce(reason, response_vi)
    where id = item.id;
    return 'pending';
  end if;
  if item.status <> 'accepted' then
    raise exception 'Tiếp nhận đề xuất trước khi liên kết học liệu.' using errcode = 'PT409';
  end if;
  working := private.teacher_material_version(kind, p_material, published_id);
  select * into published from public.content_versions where id = published_id;
  if not private.suggestion_matches(item, working) and not private.suggestion_matches(item, published) then
    raise exception 'Học liệu phải đúng cơ quan, loại và phạm vi của sinh viên.' using errcode = 'PT422';
  end if;
  update public.topic_suggestions set target_content_id = p_material, response_vi = coalesce(reason, response_vi)
  where id = item.id;
  if published.id is not null then
    perform private.complete_linked_suggestions(published);
  end if;
  return (select status from public.topic_suggestions where id = item.id);
end;
$$;

revoke all on function private.suggestion_scope_allows(text,text,text[]),
  private.suggestion_matches(public.topic_suggestions,public.content_versions),
  private.complete_linked_suggestions(public.content_versions), private.on_suggestion_material_published(),
  public.cloud_handle_suggestion(text,text,text,text) from public, anon, authenticated;
grant execute on function public.cloud_handle_suggestion(text,text,text,text) to authenticated;

commit;
