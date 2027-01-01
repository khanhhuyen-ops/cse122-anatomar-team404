begin;

create function private.atlas_discussion_context(p_organ text, p_lesson text, p_assignment text, p_item text)
returns table(version_id text, system_id text, task_class text, visibility text, class_ids text[])
language plpgsql set search_path = '' as $$
declare
  assigned public.assignment_items%rowtype;
begin
  if p_assignment is not null or p_item is not null then
    assigned := private.cloud_student_assignment_item(p_assignment, p_item, false);
    if assigned.item_type <> 'organ' then
      raise exception 'Mục nhiệm vụ không phải bài cơ quan.' using errcode = 'PT404';
    end if;
    return query select v.id, v.system_id, a.class_id, v.visibility, v.class_ids
      from public.content_versions v join public.assignments a on a.id = assigned.assignment_id
      where v.id = assigned.version_id and v.content_type = 'organ' and v.content_id = assigned.content_id
        and v.organ_id = p_organ and v.state in ('published','superseded','archived');
    if not found then
      raise exception 'Bài cơ quan không khớp nhiệm vụ.' using errcode = 'PT404';
    end if;
  else
    return query select v.id, v.system_id, null::text, v.visibility, v.class_ids
      from public.organ_lessons l
      join public.content_versions v on v.id = l.published_version_id and v.content_id = l.id and v.content_type = 'organ'
      where l.organ_id = p_organ and (p_lesson is null or l.id = p_lesson) and l.archived_at is null
        and v.state = 'published' and private.can_view_scoped_content(v.visibility, v.class_ids);
  end if;
end;
$$;

create function private.atlas_discussion_classes(p_scope text, p_classes text[], p_task_class text)
returns table(id text, name text)
language sql stable set search_path = '' as $$
  select c.id, c.name from public.classes c
  join public.class_members m on m.class_id = c.id and m.student_id = private.current_profile_id()
  join public.profiles teacher on teacher.id = c.teacher_id and teacher.role = 'teacher' and teacher.is_active
  where c.status = 'open' and (p_task_class is null or c.id = p_task_class)
    and (p_scope in ('public','students') or (p_scope = 'class' and c.id = any(p_classes)));
$$;

create function private.atlas_discussion_materials(p_class text)
returns table(id text, organ_id text, system_id text, title text)
language sql stable set search_path = '' as $$
  select l.id, l.organ_id, v.system_id, v.title
  from public.classes c join public.organ_lessons l on l.owner_id = c.teacher_id and l.archived_at is null
  join public.content_versions v on v.id = l.published_version_id and v.content_type = 'organ' and v.content_id = l.id
  where c.id = p_class and c.status = 'open' and v.state = 'published'
    and (v.visibility in ('public','students') or (v.visibility = 'class' and c.id = any(v.class_ids)));
$$;

create function private.atlas_discussion_related(p_id text)
returns table(id text, organ_id text, system_id text, title text)
language sql stable set search_path = '' as $$
  select l.id, l.organ_id, v.system_id, v.title from public.organ_lessons l
  join public.content_versions v on v.id = l.published_version_id and v.content_id = l.id and v.content_type = 'organ'
  where l.id = p_id and l.archived_at is null and v.state = 'published'
    and private.can_view_scoped_content(v.visibility,v.class_ids);
$$;

create function public.cloud_atlas_discussion(p_organ text, p_lesson text, p_assignment text, p_item text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  scope record;
  classes jsonb;
  available boolean;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở hỏi đáp bài cơ quan.' using errcode = '42501';
  end if;
  select * into scope from private.atlas_discussion_context(p_organ, p_lesson, p_assignment, p_item);
  available := scope.version_id is not null or (p_lesson is null and p_assignment is null and p_item is null
    and exists (select 1 from public.organs where id = p_organ));
  select coalesce(jsonb_agg(to_jsonb(c) order by c.name, c.id),'[]'::jsonb) into classes
    from private.atlas_discussion_classes(coalesce(scope.visibility, 'students'), scope.class_ids, scope.task_class) c
    where available;
  return jsonb_build_object('available', available, 'classes',classes,
    'questions',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'question_text',q.question_text,
      'answer',q.answer,'related',to_jsonb(related)) order by q.created_at desc)
      from public.lesson_questions q
      left join lateral private.atlas_discussion_related(q.related_id) related on true
      where q.student_id = private.current_profile_id() and q.organ_id = p_organ
        and (scope.task_class is null or q.class_id = scope.task_class)), '[]'::jsonb),
    'faqs',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'class_name',c.name,
      'question_text',f.question_text,'answer',f.answer,'related',to_jsonb(related))
      order by f.faq_pinned_at desc nulls last,f.answered_at desc)
      from public.class_faqs f join public.classes c on c.id = f.class_id and c.status = 'open'
      join public.class_members m on m.class_id = c.id and m.student_id = private.current_profile_id()
      left join lateral private.atlas_discussion_related(f.related_id) related on true
      where f.organ_id = p_organ and (scope.task_class is null or c.id = scope.task_class)), '[]'::jsonb));
end;
$$;

create function public.cloud_teacher_atlas_questions()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Trang yêu cầu giảng viên.' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'class_id',c.id,'class_name',c.name,
    'active',c.status = 'open','can_reply',c.status = 'open' and m.student_id is not null,
    'organ_id',q.organ_id,'lesson_title',v.title,'version_number',v.version_number,
    'question_text',q.question_text,'answer',q.answer,'is_faq',q.is_faq,'related_id',q.related_id) order by q.created_at desc,q.id)
    from public.lesson_questions q join public.classes c on c.id = q.class_id and c.teacher_id = private.current_profile_id()
    left join public.class_members m on m.class_id = c.id and m.student_id = q.student_id
    left join public.content_versions v on v.id = q.version_id and v.organ_id = q.organ_id and v.content_type = 'organ'
    where q.is_faq or m.student_id is not null),
    '[]'::jsonb);
end;
$$;

create function public.cloud_ask_atlas_question(p_id uuid, p_organ text, p_class text, p_text text,
  p_lesson text, p_assignment text, p_item text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  entry_id text := 'question.' || p_id::text;
  scope record;
  system text;
  affected int;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được gửi câu hỏi.' using errcode = '42501';
  end if;
  if p_id is null or char_length(btrim(coalesce(p_text,''))) not between 5 and 1000 then
    raise exception 'Nhập câu hỏi từ 5 đến 1000 ký tự.' using errcode = 'PT422';
  end if;
  select * into scope from private.atlas_discussion_context(p_organ, p_lesson, p_assignment, p_item);
  perform 1 from public.classes c join public.class_members m on m.class_id = c.id
    where c.id = p_class and c.status = 'open' and m.student_id = actor for share of c, m;
  if not found or (scope.task_class is not null and scope.task_class <> p_class) then
    raise exception 'Chọn lớp đang học bài này.' using errcode = 'PT422';
  end if;
  if exists (select 1 from public.lesson_questions where id = entry_id and student_id = actor and organ_id = p_organ
      and class_id = p_class and question_text = btrim(p_text)) then return entry_id; end if;
  select coalesce(scope.system_id,o.system_id) into system from public.organs o where o.id = p_organ;
  if not found or (p_lesson is not null and scope.version_id is null) or not exists (
    select 1 from private.atlas_discussion_classes(coalesce(scope.visibility, 'students'), scope.class_ids, scope.task_class)
      where id = p_class) then
    raise exception 'Chọn lớp đang học bài này.' using errcode = 'PT422';
  end if;
  insert into public.lesson_questions (id,organ_id,system_id,version_id,student_id,class_id,question_text)
  values (entry_id,p_organ,system,scope.version_id,actor,p_class,btrim(p_text))
  on conflict (id) do nothing;
  get diagnostics affected = row_count;
  if not exists (select 1 from public.lesson_questions where id = entry_id and student_id = actor and organ_id = p_organ
      and class_id = p_class and question_text = btrim(p_text)) then
    raise exception 'Câu hỏi này đã có yêu cầu khác.' using errcode = 'PT409';
  end if;
  if affected = 1 then
    insert into public.notifications (id,recipient_id,event,entity_id,title,message,href)
    select 'ask.' || entry_id,c.teacher_id,'lesson_question',entry_id,'Câu hỏi mới của lớp',
      btrim(p_text),'teacher-proposals.html#' || entry_id from public.classes c where c.id = p_class;
  end if;
  return entry_id;
end;
$$;

create function private.owned_atlas_question(p_id text)
returns public.lesson_questions language plpgsql set search_path = '' as $$
declare
  item public.lesson_questions%rowtype;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Trang yêu cầu giảng viên.' using errcode = '42501';
  end if;
  select q.* into item from public.lesson_questions q
  join public.classes c on c.id = q.class_id and c.teacher_id = private.current_profile_id() and c.status = 'open'
  where q.id = p_id for update of q for share of c;
  if not found then
    raise exception 'Không tìm thấy câu hỏi trong lớp đang mở của bạn.' using errcode = 'PT404';
  end if;
  return item;
end;
$$;

create function public.cloud_atlas_reply_materials(p_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item public.lesson_questions := private.owned_atlas_question(p_id);
begin
  if not exists (select 1 from public.class_members where class_id = item.class_id and student_id = item.student_id) then
    raise exception 'Sinh viên không còn thuộc lớp đang mở.' using errcode = 'PT409';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(m) order by m.title,m.id)
    from private.atlas_discussion_materials(item.class_id) m),'[]'::jsonb);
end;
$$;

create function public.cloud_reply_atlas_question(p_id text, p_answer text, p_faq boolean, p_related text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.lesson_questions := private.owned_atlas_question(p_id);
  related text := nullif(p_related,'');
begin
  if char_length(btrim(coalesce(p_answer,''))) not between 2 and 2000 then
    raise exception 'Nhập câu trả lời từ 2 đến 2000 ký tự.' using errcode = 'PT422';
  end if;
  perform 1 from public.class_members
    where class_id = item.class_id and student_id = item.student_id for share;
  if not found then
    raise exception 'Sinh viên không còn thuộc lớp đang mở.' using errcode = 'PT409';
  end if;
  if related is not null and related is distinct from item.related_id and not exists (
    select 1 from private.atlas_discussion_materials(item.class_id) m
      where m.id = related) then
    raise exception 'Học liệu không còn khả dụng cho lớp này.' using errcode = 'PT422';
  end if;
  update public.lesson_questions
    set answer = btrim(p_answer), answered_at = now(), answered_by = private.current_profile_id(), related_id = related,
      is_faq = coalesce(p_faq,false), faq_pinned_at = case when p_faq then coalesce(item.faq_pinned_at,now()) end
    where id = item.id;
  insert into public.notifications (id,recipient_id,event,entity_id,title,message,href)
    values ('answer.' || item.id,item.student_id,'lesson_answer',item.id,'Giảng viên đã trả lời',
      btrim(p_answer),'student-organ-model.html?organ=' || item.organ_id || '&tab=questions#' || item.id)
  on conflict (id) do update set message = excluded.message, href = excluded.href, is_read = false, read_at = null
    where public.notifications.message is distinct from excluded.message or item.related_id is distinct from related;
end;
$$;

create or replace function public.cloud_answer_lesson_question(p_id text, p_answer text, p_faq boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.lesson_questions := private.owned_atlas_question(p_id);
begin
  perform public.cloud_reply_atlas_question(p_id,p_answer,p_faq,item.related_id);
end;
$$;

create function public.cloud_pin_atlas_question(p_id text, p_faq boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.lesson_questions := private.owned_atlas_question(p_id);
begin
  if p_faq is null or item.answered_at is null then
    raise exception 'Chỉ có thể đổi trạng thái FAQ của câu hỏi đã được trả lời.' using errcode = 'PT409';
  end if;
  if p_faq then
    perform 1 from public.class_members
      where class_id = item.class_id and student_id = item.student_id for share;
    if not found then
      raise exception 'Sinh viên không còn thuộc lớp đang mở.' using errcode = 'PT409';
    end if;
  end if;
  update public.lesson_questions set is_faq = p_faq,
    faq_pinned_at = case when p_faq then coalesce(item.faq_pinned_at,now()) end
  where id = item.id and is_faq is distinct from p_faq;
end;
$$;

revoke all on function private.atlas_discussion_context(text,text,text,text),
  private.atlas_discussion_classes(text,text[],text), private.atlas_discussion_materials(text),
  private.atlas_discussion_related(text), private.owned_atlas_question(text),
  public.cloud_atlas_discussion(text,text,text,text), public.cloud_teacher_atlas_questions(),
  public.cloud_ask_atlas_question(uuid,text,text,text,text,text,text), public.cloud_atlas_reply_materials(text),
  public.cloud_reply_atlas_question(text,text,boolean,text), public.cloud_pin_atlas_question(text,boolean)
  from public, anon, authenticated;
grant execute on function public.cloud_atlas_discussion(text,text,text,text), public.cloud_teacher_atlas_questions(),
  public.cloud_ask_atlas_question(uuid,text,text,text,text,text,text), public.cloud_atlas_reply_materials(text),
  public.cloud_reply_atlas_question(text,text,boolean,text), public.cloud_pin_atlas_question(text,boolean) to authenticated;

commit;
