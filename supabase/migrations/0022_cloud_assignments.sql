begin;

alter table public.assignments add column client_edit_key text;
alter table public.assignments alter column assigned_at drop not null;
alter table public.assignment_items add column shuffle_questions boolean not null default false;
alter table public.assignment_items add column shuffle_options boolean not null default false;
alter table public.assignment_progress add column opened_at timestamptz;
alter table public.assignment_progress alter column completed_at drop not null;
revoke insert, update, delete on public.assignments, public.assignment_items, public.assignment_progress from anon, authenticated;

create function private.cloud_assignment_choices(p_teacher text, p_class text)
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
  )
  select item from choices order by item->>'title', item->>'contentId', item->>'resourceId';
$$;

create function private.cloud_assignment_items(p_id text)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'type', i.item_type, 'kind', i.kind,
    'contentId', i.content_id, 'versionId', i.version_id, 'versionNumber', i.version_number, 'resourceId', i.resource_id,
    'organId', v.organ_id, 'systemId', i.system_id, 'systemIds', i.system_ids, 'title', i.title, 'pages', i.pages,
    'minimumScore', i.minimum_score, 'shuffleQuestions', i.shuffle_questions, 'shuffleOptions', i.shuffle_options)
    order by i.item_order, i.id), '[]'::jsonb)
  from public.assignment_items i left join public.content_versions v on v.id = i.version_id where i.assignment_id = p_id;
$$;

create function private.cloud_assignment_progress(p_assignment public.assignments, p_student text)
returns jsonb
language sql stable set search_path = ''
as $$
  with stats as (
    select count(*) filter (where progress.completed_at is not null) done, count(*) total, max(progress.completed_at) last_done,
      coalesce(jsonb_agg(jsonb_build_object('itemId', i.id, 'openedAt', progress.opened_at, 'completedAt', progress.completed_at))
        filter (where progress.id is not null), '[]'::jsonb) as rows
    from public.assignment_items i left join public.assignment_progress progress on progress.item_id = i.id
      and progress.assignment_id = i.assignment_id and progress.student_id = p_student where i.assignment_id = p_assignment.id
  ) select jsonb_build_object('rows', rows, 'completed', done, 'total', total,
      'status', case when total > 0 and done = total then 'complete' when rows <> '[]'::jsonb then 'started' else 'new' end,
      'late', case when total > 0 and done = total then last_done > p_assignment.due_at else now() > p_assignment.due_at end)
    from stats;
$$;

create function private.cloud_assignment_summary(a public.assignments)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', a.id, 'classId', a.class_id, 'title', a.title, 'description', a.description,
    'updatedAt', a.updated_at, 'startsAt', a.starts_at, 'dueAt', a.due_at, 'assignedAt', a.assigned_at,
    'status', case when a.status = 'archived' then 'cancelled' else a.status end,
    'state', case when a.status = 'assigned' and coalesce(a.starts_at, now()) <= now() and a.due_at >= now() then 'active'
      when a.status = 'archived' then 'cancelled' else a.status end, 'items', private.cloud_assignment_items(a.id));
$$;

create function public.cloud_teacher_assignments()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  result jsonb;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được quản lý nhiệm vụ.' using errcode = '42501';
  end if;
  with groups as (select * from public.classes where teacher_id = actor)
  select jsonb_build_object('groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'status', g.status)
    order by g.name, g.id) from groups g), '[]'::jsonb), 'choices', coalesce((select jsonb_object_agg(g.id,
      (select coalesce(jsonb_agg(item), '[]'::jsonb) from private.cloud_assignment_choices(actor, g.id) item))
      from groups g where g.status = 'open'), '{}'::jsonb), 'entries', coalesce((
    select jsonb_agg(private.cloud_assignment_summary(a) || jsonb_build_object('students', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'displayName', p.name) || private.cloud_assignment_progress(a, p.id)
        order by p.name, p.id)
      from public.class_members m join public.profiles p on p.id = m.student_id where m.class_id = a.class_id and a.status <> 'draft'
    ), '[]'::jsonb)) order by a.updated_at desc, a.id)
    from groups g join public.assignments a on a.class_id = g.id
  ), '[]'::jsonb)) into result;
  return result;
end;
$$;

create function private.notify_cloud_assignment(a public.assignments, event_name text)
returns void language sql set search_path = ''
as $$
  insert into public.notifications (id, recipient_id, event, entity_id, assignment_id, title, message, href)
  select 'notice.' || a.id || '.' || m.student_id || '.' || event_name || case when event_name = 'assignment-reminder'
      then '.' || (now() at time zone 'Asia/Ho_Chi_Minh')::date::text else '' end,
    m.student_id, event_name, a.id, a.id,
    case when event_name = 'assignment-reminder' then 'Nhắc hoàn thành nhiệm vụ' else 'Có nhiệm vụ mới' end,
    a.title, 'student-dashboard.html?assignment=' || a.id
  from public.class_members m where m.class_id = a.class_id on conflict (id) do nothing;
$$;

create function public.cloud_save_assignment(p_id text, p_class text, p_title text, p_description text,
  p_starts timestamptz, p_due timestamptz, p_items jsonb, p_previous timestamptz, p_send boolean, p_edit_key text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  assignment public.assignments%rowtype;
  entry jsonb;
  candidate jsonb;
  candidates jsonb;
  expected text;
  position int := 0;
  score int;
  keys text[] := '{}'::text[];
begin
  if private.current_user_role() is distinct from 'teacher' then raise exception 'Bạn cần vai trò giảng viên.' using errcode = '42501'; end if;
  perform 1 from public.classes where id = p_class and teacher_id = actor and status = 'open' for share;
  if not found then raise exception 'Lớp đã lưu trữ hoặc ngoài phạm vi phụ trách.' using errcode = 'PT404'; end if;
  if nullif(btrim(p_title), '') is null or char_length(btrim(p_title)) > 160 or p_due is null or p_starts >= p_due
    or jsonb_typeof(p_items) is distinct from 'array' or p_send is null then
    raise exception 'Kiểm tra tên, thời hạn và học liệu của nhiệm vụ.' using errcode = 'PT422';
  end if;
  if p_send and (p_due <= now() or jsonb_array_length(p_items) = 0) then
    raise exception 'Chọn học liệu và hạn hoàn thành trong tương lai.' using errcode = 'PT422';
  end if;

  select a.* into assignment from public.assignments a join public.classes c on c.id = a.class_id
    where a.id = p_id and c.teacher_id = actor for update of a;
  if found then
    if p_edit_key is not null and assignment.client_edit_key = p_edit_key and assignment.class_id = p_class
      and ((p_send and assignment.status = 'assigned') or (not p_send and assignment.status = 'draft')) then
      return private.cloud_assignment_summary(assignment);
    end if;
    if assignment.status <> 'draft' or assignment.updated_at is distinct from p_previous then
      raise exception 'Nhiệm vụ đã thay đổi. Hãy tải lại.' using errcode = 'PT409';
    end if;
  else
    if p_previous is not null or p_id is null or p_id !~ '^[0-9a-f-]{36}$' then
      raise exception 'Không tìm thấy bản nháp có thể chỉnh sửa.' using errcode = 'PT404';
    end if;
    insert into public.assignments (id, class_id, title) values (p_id, p_class, btrim(p_title))
      on conflict (id) do nothing;
    if not found then raise exception 'Nhiệm vụ vừa được tạo. Hãy tải lại.' using errcode = 'PT409'; end if;
  end if;

  select jsonb_object_agg(concat(item->>'type', '|', item->>'contentId', '|', item->>'resourceId'), item)
    into candidates from private.cloud_assignment_choices(actor, p_class) item;
  delete from public.assignment_items where assignment_id = p_id;
  for entry in select value from jsonb_array_elements(p_items) loop
    expected := entry->>'key';
    candidate := candidates->expected;
    if candidate is null or candidate->>'versionId' is distinct from entry->>'versionId' or expected = any(keys) then
      raise exception 'Học liệu trùng, đã đổi phiên bản hoặc ngoài phạm vi lớp.' using errcode = 'PT422';
    end if;
    score := case when candidate->>'kind' = 'quiz' then nullif(entry->>'minimumScore', '')::int end;
    keys := array_append(keys, expected);
    insert into public.assignment_items (id, assignment_id, item_order, item_type, kind, content_id, version_id, version_number,
      resource_id, system_id, system_ids, title, pages, minimum_score, shuffle_questions, shuffle_options)
    values (p_id || '.' || position, p_id, position, candidate->>'type', candidate->>'kind', candidate->>'contentId',
      candidate->>'versionId', (candidate->>'versionNumber')::int, candidate->>'resourceId', candidate->>'systemId',
      array(select value from jsonb_array_elements_text(coalesce(candidate->'systemIds', '[]'::jsonb))),
      candidate->>'title', candidate->>'pages', score, coalesce((entry->>'shuffleQuestions')::boolean, false),
      coalesce((entry->>'shuffleOptions')::boolean, false));
    position := position + 1;
  end loop;

  update public.assignments set class_id = p_class, title = btrim(p_title), description = coalesce(btrim(p_description), ''),
    starts_at = p_starts, due_at = p_due, status = case when p_send then 'assigned' else 'draft' end,
    assigned_at = case when p_send then now() end, client_edit_key = p_edit_key where id = p_id returning * into assignment;
  if p_send then perform private.notify_cloud_assignment(assignment, 'assignment-assigned'); end if;
  return private.cloud_assignment_summary(assignment);
end;
$$;

create function public.cloud_assignment_action(p_id text, p_action text, p_due timestamptz default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare a public.assignments%rowtype;
begin
  if private.current_user_role() is distinct from 'teacher' then raise exception 'Bạn cần vai trò giảng viên.' using errcode = '42501'; end if;
  select assignment.* into a from public.assignments assignment join public.classes c on c.id = assignment.class_id
    where assignment.id = p_id and c.teacher_id = private.current_profile_id() and c.status = 'open'
    for update of assignment for share of c;
  if not found then raise exception 'Nhiệm vụ ngoài phạm vi lớp đang phụ trách.' using errcode = 'PT404'; end if;
  if (p_action = 'close' and a.status = 'closed') or (p_action = 'cancel' and a.status = 'archived') then return; end if;
  if a.status <> 'assigned' and not (a.status = 'draft' and p_action = 'cancel') then
    raise exception 'Nhiệm vụ không còn mở.' using errcode = 'PT409';
  end if;
  case p_action
  when 'close' then update public.assignments set status = 'closed' where id = p_id;
  when 'cancel' then update public.assignments set status = 'archived',
    assigned_at = case when a.status = 'draft' then null else a.assigned_at end where id = p_id;
  when 'remind' then perform private.notify_cloud_assignment(a, 'assignment-reminder');
  when 'deadline' then
    if p_due is null or p_due <= now() or p_due <= a.starts_at then
      raise exception 'Hạn mới phải sau hiện tại và thời điểm bắt đầu.' using errcode = 'PT422';
    end if;
    update public.assignments set due_at = p_due where id = p_id;
  else raise exception 'Thao tác không hợp lệ.' using errcode = 'PT422';
  end case;
end;
$$;

create function public.cloud_student_assignments()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(private.cloud_assignment_summary(a) || private.cloud_assignment_progress(a, m.student_id) ||
    jsonb_build_object('className', c.name, 'readOnly', c.status <> 'open') order by a.due_at, a.id), '[]'::jsonb)
  from public.class_members m join public.classes c on c.id = m.class_id join public.assignments a on a.class_id = c.id
  where private.current_user_role() = 'student' and m.student_id = private.current_profile_id()
    and (a.status in ('assigned','closed') or (a.status = 'archived' and a.assigned_at is not null));
$$;

revoke all on function private.cloud_assignment_choices(text,text), private.cloud_assignment_items(text),
  private.cloud_assignment_progress(public.assignments,text), private.cloud_assignment_summary(public.assignments),
  private.notify_cloud_assignment(public.assignments,text) from public, anon, authenticated;
revoke all on function public.cloud_teacher_assignments(), public.cloud_student_assignments(),
  public.cloud_save_assignment(text,text,text,text,timestamptz,timestamptz,jsonb,timestamptz,boolean,text),
  public.cloud_assignment_action(text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.cloud_teacher_assignments(), public.cloud_student_assignments(),
  public.cloud_save_assignment(text,text,text,text,timestamptz,timestamptz,jsonb,timestamptz,boolean,text),
  public.cloud_assignment_action(text,text,timestamptz) to authenticated;

commit;
