begin;

create table private.teacher_report_snapshots (
  class_id text primary key references public.classes(id) on delete cascade,
  report jsonb not null
);
alter table private.teacher_report_snapshots enable row level security;
revoke all on private.teacher_report_snapshots from public, anon, authenticated;

create function private.report_activity_in_class(p_class text, p_assignment text, p_item text,
  p_visibility text, p_classes text[])
returns boolean language sql stable set search_path = '' as $$
  select case when p_assignment is not null then
    exists (select 1 from public.assignments where id = p_assignment and class_id = p_class)
  when p_item is not null then false
  when p_visibility = 'class' then p_class = any(p_classes)
  else p_visibility is null or p_visibility in ('public','students') end;
$$;

create function private.teacher_report_payload(p_class text)
returns jsonb language sql stable set search_path = '' as $$
  with roster as (
    select p.id, p.name, p.email, p.is_active
    from public.class_members m join public.profiles p on p.id = m.student_id
    where m.class_id = p_class and p.role = 'student'
  ), systems as (
    select id, name_vi, display_order from public.body_systems where is_public and archived_at is null
  ), catalog as (
    select s.id as system_id, o.id as organ_id from systems s join public.organs o
      on o.system_id = s.id or s.id = any(o.system_ids)
  ), published_tasks as (
    select a.* from public.assignments a where a.class_id = p_class
      and (a.status in ('assigned','closed') or (a.status = 'archived' and a.assigned_at is not null))
  )
  select jsonb_build_object('group', jsonb_build_object('id', g.id, 'name', g.name, 'status', g.status),
    'asOf', now(), 'systems', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nameVi', name_vi)
      order by display_order, id) from systems), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(private.cloud_assignment_summary(a) order by a.due_at, a.id)
      from published_tasks a), '[]'::jsonb),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'email', p.email, 'active', p.is_active,
      'memory', (select jsonb_build_object('total', count(distinct c.organ_id),
        'known', count(distinct m.organ_id)) from catalog c left join public.memorized_markers m
        on m.organ_id = c.organ_id and m.student_id = p.id and m.active),
      'bySystem', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'known', x.known, 'total', x.total))
        from (select s.id, count(c.organ_id) as total, count(m.organ_id) as known from systems s
          left join catalog c on c.system_id = s.id
          left join public.memorized_markers m on m.organ_id = c.organ_id and m.student_id = p.id and m.active
          group by s.id) x), '[]'::jsonb),
      'tasks', coalesce((select jsonb_object_agg(a.id, private.cloud_assignment_progress(a, p.id))
        from published_tasks a), '{}'::jsonb),
      'quizzes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', q.id, 'quizId', q.quiz_id, 'versionId', q.version_id, 'versionNumber', v.version_number,
        'assignmentId', q.assignment_id, 'itemId', q.item_id, 'systemId', coalesce(q.system_id, v.system_id),
        'title', q.title, 'submittedAt', q.submitted_at,
        'correct', q.result->'correct', 'total', q.result->'total',
        'score', case when jsonb_typeof(q.result->'score') = 'number' then q.result->'score'
          else to_jsonb(round(100.0 * (q.result->>'correct')::numeric / nullif((q.result->>'total')::int, 0))) end,
        'threshold', coalesce(i.minimum_score, 70),
        'outcomes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'label', d.label,
          'organId', d.organ_id, 'correct', coalesce(d.selected = d.answer, false)) order by d.position)
          from (
            select detail.item->'question'->>'id' as id, detail.item->'question'->>'promptVi' as label,
              detail.item->'question'->>'organId' as organ_id, detail.item->>'selected' as selected,
              detail.item->>'correct' as answer, detail.position
            from jsonb_array_elements(case when jsonb_typeof(q.result->'details') = 'array'
              then q.result->'details' else '[]'::jsonb end) with ordinality detail(item,position)
            union all
            select prompt.item->>'id', coalesce(prompt.item->>'promptVi', prompt.item->>'prompt'),
              prompt.item->>'organId', q.answers->>(prompt.item->>'id'),
              coalesce(prompt.item->>'correctOptionId', prompt.item->>'correctIndex'), prompt.position
            from jsonb_array_elements(case when jsonb_typeof(v.questions) = 'array'
              and jsonb_typeof(q.result->'details') is distinct from 'array' then v.questions else '[]'::jsonb end)
              with ordinality prompt(item,position)
          ) d where nullif(d.id, '') is not null and d.answer is not null), '[]'::jsonb)
        ) order by q.submitted_at desc nulls last, q.id)
        from public.quiz_attempts q left join public.content_versions v on v.id = q.version_id and v.content_type = 'quiz'
        left join public.assignment_items i on i.id = q.item_id and i.assignment_id = q.assignment_id
        where q.student_id = p.id and q.status = 'submitted'
          and (jsonb_typeof(q.result->'score') = 'number' or
            (jsonb_typeof(q.result->'correct') = 'number' and jsonb_typeof(q.result->'total') = 'number'))
          and private.report_activity_in_class(p_class, q.assignment_id, q.item_id, v.visibility, v.class_ids)), '[]'::jsonb),
      'reviews', coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id, 'title', f.title, 'systemId', coalesce(f.system_id, v.system_id), 'assignmentId', f.assignment_id,
        'status', f.status, 'total', cardinality(f.card_ids), 'known',
        (select count(*) from unnest(f.card_ids) c(id) where f.ratings->c.id = 'true'::jsonb),
        'rated', (select count(*) from unnest(f.card_ids) c(id) where f.ratings ? c.id))
        order by f.updated_at desc, f.id)
        from public.flashcard_reviews f left join public.content_versions v on v.id = f.version_id and v.content_type = 'flash'
        where f.student_id = p.id and private.report_activity_in_class(p_class, f.assignment_id, f.item_id, v.visibility, v.class_ids)), '[]'::jsonb)
      ) order by p.name, p.id) from roster p), '[]'::jsonb))
  from public.classes g where g.id = p_class;
$$;

create function private.teacher_report_risks(p_report jsonb, p_system text, p_assignment text)
returns jsonb language sql stable set search_path = '' as $$
  with tasks as (
    select t from jsonb_array_elements(p_report->'tasks') t
    where t->>'status' = 'assigned' and (t->>'startsAt' is null or (t->>'startsAt')::timestamptz <= now())
      and (t->>'dueAt')::timestamptz <= now() + interval '48 hours'
      and (p_assignment is null or t->>'id' = p_assignment)
      and (p_system is null or exists (select 1 from jsonb_array_elements(t->'items') i
        where i->>'systemId' = p_system or (i->'systemIds') ? p_system))
  ), student as (
    select r from jsonb_array_elements(p_report->'rows') r
    where p_report->'group'->>'status' = 'open' and r->>'active' = 'true'
  ), due as (
    select s.r->>'id' student_id, t.t, s.r->'tasks'->(t.t->>'id') progress
    from student s cross join tasks t
  ), recent as (
    select distinct on (s.r->>'id', coalesce(q->>'quizId', q->>'versionId', q->>'id'), q->>'assignmentId', q->>'itemId')
      s.r->>'id' student_id, q
    from student s cross join lateral jsonb_array_elements(s.r->'quizzes') q
    where (p_system is null or q->>'systemId' = p_system)
      and (p_assignment is null or q->>'assignmentId' = p_assignment)
    order by s.r->>'id', coalesce(q->>'quizId', q->>'versionId', q->>'id'), q->>'assignmentId', q->>'itemId',
      (q->>'submittedAt')::timestamptz desc nulls last, q->>'id'
  ), signals as (
    select student_id,
      case when (t->>'dueAt')::timestamptz < now() then 'overdue' else 'due_soon' end as reason,
      case when (t->>'dueAt')::timestamptz < now() then 0
        when (t->>'dueAt')::timestamptz <= now() + interval '24 hours' then 1 else 2 end as urgency,
      jsonb_build_object('assignmentId', t->>'id', 'title', t->>'title', 'dueAt', t->>'dueAt',
        'completed', progress->'completed', 'total', progress->'total') as detail
    from due where (progress->>'completed')::int < (progress->>'total')::int
    union all
    select student_id, 'low_quiz', 3, q - 'outcomes' from recent
    where coalesce((q->>'total')::int, 0) > 0
      and 100.0 * (q->>'correct')::numeric / nullif((q->>'total')::int, 0) < (q->>'threshold')::numeric
  )
  select coalesce(jsonb_agg(result.item order by result.urgency, result.name), '[]'::jsonb)
  from (
    select min(s.urgency) as urgency, r.r->>'name' as name,
      jsonb_build_object('id', r.r->>'id', 'name', r.r->>'name',
        'signals', jsonb_agg(s.detail || jsonb_build_object('reason', s.reason, 'urgency', s.urgency)
          order by s.urgency, s.detail->>'dueAt', s.detail->>'title')) as item
    from student r join signals s on s.student_id = r.r->>'id'
    group by r.r
  ) result;
$$;

create function public.cloud_teacher_class_report(p_class text, p_system text default null, p_assignment text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  live_status text;
  payload jsonb;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được xem tiến độ lớp.' using errcode = '42501';
  end if;
  select status into live_status from public.classes where id = p_class and teacher_id = actor;
  if not found then raise exception 'Không tìm thấy lớp bạn phụ trách.' using errcode = 'PT404'; end if;
  select report into payload from private.teacher_report_snapshots where class_id = p_class;
  payload := coalesce(payload, private.teacher_report_payload(p_class));
  if p_system is not null and not exists (select 1 from jsonb_array_elements(payload->'systems') s where s->>'id' = p_system) then
    raise exception 'Không tìm thấy hệ cơ quan.' using errcode = 'PT404';
  end if;
  if p_assignment is not null and not exists (select 1 from jsonb_array_elements(payload->'tasks') a where a->>'id' = p_assignment) then
    raise exception 'Nhiệm vụ không thuộc lớp này.' using errcode = 'PT404';
  end if;
  return payload || jsonb_build_object('risks', private.teacher_report_risks(payload, p_system, p_assignment),
    'choices', case when live_status = 'open' then coalesce((
      select jsonb_agg(i) from private.cloud_assignment_choices(actor,p_class) i
      where i->>'type' in ('organ','flash') and i->>'resourceId' is null
    ), '[]'::jsonb) else '[]'::jsonb end);
end;
$$;

create function public.cloud_remind_class_students(p_class text, p_students text[],
  p_system text default null, p_assignment text default null, p_reason text default 'all')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  day_key text := (now() at time zone 'Asia/Ho_Chi_Minh')::date::text;
  payload jsonb;
  targets bigint;
  sent bigint;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên phụ trách được gửi lời nhắc.' using errcode = '42501';
  end if;
  if p_reason is null or p_reason not in ('all','overdue','due_soon','low_quiz') then
    raise exception 'Chọn nhóm cảnh báo hợp lệ.' using errcode = 'PT422';
  end if;
  perform 1 from public.classes where id = p_class and teacher_id = private.current_profile_id()
    and status = 'open' for share;
  if not found then raise exception 'Không tìm thấy lớp đang mở bạn phụ trách.' using errcode = 'PT404'; end if;
  payload := private.teacher_report_payload(p_class);
  with verified_members as materialized (
    select m.student_id from public.class_members m join public.profiles p on p.id = m.student_id
    where m.class_id = p_class and m.student_id = any(p_students) and p.role = 'student' and p.is_active
    for share of m
  ), scoped as (
    select r->>'id' as student_id, s->>'assignmentId' as assignment_id
    from jsonb_array_elements(private.teacher_report_risks(payload, p_system, p_assignment)) r
    cross join lateral jsonb_array_elements(r->'signals') s
    where exists (select 1 from verified_members m where m.student_id = r->>'id')
      and (p_reason = 'all' or s->>'reason' = p_reason)
  ), mapped as (
    select distinct s.student_id, a.id, a.title
    from scoped s left join public.assignments a on a.id = s.assignment_id
      and a.class_id = p_class and a.status = 'assigned' and coalesce(a.starts_at, now()) <= now()
  ), recipients as (
    select m.* from mapped m where m.id is not null
      or not exists (select 1 from mapped a where a.student_id = m.student_id and a.id is not null)
  ), inserted as (
    insert into public.notifications (id, recipient_id, event, entity_id, assignment_id, title, message, href)
    select case when r.id is null then 'notice.' || p_class || '.' || r.student_id || '.study-reminder.' || day_key
        else 'notice.' || r.id || '.' || r.student_id || '.assignment-reminder.' || day_key end,
      r.student_id, case when r.id is null then 'study-reminder' else 'assignment-reminder' end,
      coalesce(r.id, p_class), r.id,
      case when r.id is null then 'Nhắc nhở ôn tập' else 'Nhắc hoàn thành nhiệm vụ' end,
      coalesce(r.title, 'Giảng viên nhắc bạn ôn tập trong lớp ' || (payload->'group'->>'name') || '.'),
      case when r.id is null then 'student-dashboard.html?class=' || p_class
        else 'student-dashboard.html?assignment=' || r.id end
    from recipients r on conflict (id) do nothing returning 1
  ) select (select count(*) from recipients), (select count(*) from inserted) into targets, sent;
  return jsonb_build_object('sent', sent, 'skipped', targets - sent);
end;
$$;

create function public.cloud_teacher_dashboard_reports()
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được xem tổng quan giảng dạy.' using errcode = '42501';
  end if;
  return query
  with reports as materialized (
    select private.teacher_report_payload(c.id) as payload from public.classes c
    where c.teacher_id = private.current_profile_id() and c.status = 'open'
  )
  select jsonb_build_object('group', payload->'group', 'tasks', payload->'tasks', 'systems', payload->'systems',
    'risks', private.teacher_report_risks(payload,null,null),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', r->'id', 'memory', r->'memory',
      'bySystem', r->'bySystem', 'tasks', r->'tasks', 'quizzes', coalesce((
        select jsonb_agg(q - 'outcomes') from jsonb_array_elements(r->'quizzes') q
      ), '[]'::jsonb))) from jsonb_array_elements(payload->'rows') r), '[]'::jsonb))
  from reports order by payload->'group'->>'name', payload->'group'->>'id';
end;
$$;

create or replace function public.cloud_update_class(p_class text, p_name text, p_description text, p_archive boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên phụ trách được sửa lớp.' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120
     or char_length(coalesce(p_description, '')) > 1200 then
    raise exception 'Kiểm tra tên lớp và mô tả.' using errcode = 'PT422';
  end if;
  update public.classes set name = btrim(p_name), description = btrim(coalesce(p_description, '')),
    status = case when p_archive then 'archived' else status end
  where id = p_class and teacher_id = private.current_profile_id() and status = 'open';
  if not found then raise exception 'Lớp không còn mở hoặc không thuộc tài khoản này.' using errcode = 'PT409'; end if;
  if p_archive then
    insert into private.teacher_report_snapshots(class_id, report)
    values (p_class, private.teacher_report_payload(p_class) || jsonb_build_object('frozenAt', now()));
  end if;
end;
$$;

revoke all on function private.report_activity_in_class(text,text,text,text,text[]),
  private.teacher_report_payload(text), private.teacher_report_risks(jsonb,text,text),
  public.cloud_teacher_class_report(text,text,text), public.cloud_remind_class_students(text,text[],text,text,text),
  public.cloud_teacher_dashboard_reports() from public, anon, authenticated;
grant execute on function public.cloud_teacher_class_report(text,text,text),
  public.cloud_remind_class_students(text,text[],text,text,text), public.cloud_teacher_dashboard_reports() to authenticated;

commit;
