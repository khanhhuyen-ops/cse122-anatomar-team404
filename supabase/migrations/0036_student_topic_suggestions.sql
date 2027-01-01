begin;

create function public.cloud_submit_student_suggestion(
  p_id uuid, p_system text, p_organ text, p_kind text, p_name text, p_note text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  sid text := 'student.suggestion.' || p_id::text;
  title text := btrim(p_name);
  reason text := btrim(p_note);
  previous text;
  teacher text;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được gửi đề xuất trong khu vực học tập.' using errcode = '42501';
  end if;
  if p_id is null or p_kind is null or p_kind not in ('theory','model','animation','svg','image','pdf','video')
    or (p_organ is null and p_kind <> 'svg')
    or title is null or length(title) not between 2 and 120
    or reason is null or length(reason) not between 10 and 1200 then
    raise exception 'Kiểm tra loại, tên và lý do đề xuất.' using errcode = 'PT422';
  end if;
  if not exists (select 1 from public.body_systems where id = p_system and is_public and archived_at is null)
    or (p_organ is not null and not exists (
      select 1 from public.organs where id = p_organ and (system_id = p_system or p_system = any(system_ids))
    )) then
    raise exception 'Chọn hệ và cơ quan phù hợp.' using errcode = 'PT422';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(actor, p_system, p_organ, p_kind)::text, 73636));
  if exists (select 1 from public.topic_suggestions where id = sid) then
    if exists (select 1 from public.topic_suggestions where id = sid and requester_id = actor
      and system_id = p_system and organ_id is not distinct from p_organ and kind = p_kind
      and requested_name = title and note = reason) then
      return jsonb_build_object('id', sid, 'duplicate', false);
    end if;
    raise exception 'Đề xuất đã được gửi với nội dung khác.' using errcode = 'PT409';
  end if;
  select id into previous from public.topic_suggestions
  where requester_id = actor and system_id = p_system and organ_id is not distinct from p_organ
    and kind = p_kind and status in ('pending', 'accepted')
  order by created_at desc, id limit 1;
  if previous is not null then
    return jsonb_build_object('id', previous, 'duplicate', true);
  end if;

  select m.owner_id into teacher
  from public.organ_lessons m join public.profiles p on p.id = m.owner_id
  join public.content_versions v on v.id = m.published_version_id and v.content_id = m.id and v.content_type = 'organ'
  where m.organ_id = p_organ and m.archived_at is null and p.role = 'teacher' and p.is_active
    and p.auth_user_id is not null and v.state = 'published' and private.can_view_scoped_content(v.visibility, v.class_ids)
  order by v.updated_at desc, m.id limit 1;
  if teacher is null then
    select p.id into teacher from public.body_systems b join public.profiles p on p.id = b.teacher_id
    where b.id = p_system and p.role = 'teacher' and p.is_active and p.auth_user_id is not null;
  end if;

  insert into public.topic_suggestions
    (id, source, topic_type, kind, system_id, organ_id, requested_name, requester_id, assignee_id, note)
  values (sid, 'student', case when p_organ is null then 'system' else 'organ' end, p_kind,
    p_system, p_organ, title, actor, teacher, reason)
  on conflict (id) do nothing;
  if not found then
    raise exception 'Đề xuất đã được gửi với nội dung khác.' using errcode = 'PT409';
  end if;
  if teacher is not null then
    insert into public.notifications (id, recipient_id, event, entity_id, title, href)
    values ('proposal-new.' || sid, teacher, 'proposal-new', sid, title, 'teacher-proposals.html');
  end if;
  return jsonb_build_object('id', sid, 'duplicate', false);
end;
$$;

revoke all on function public.cloud_submit_student_suggestion(uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.cloud_submit_student_suggestion(uuid,text,text,text,text,text) to authenticated;
revoke insert on public.topic_suggestions from authenticated;

commit;
