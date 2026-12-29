begin;

-- Only the Classroom RPCs below access new classroom data. Legacy rows keep their existing policies.
create function private.is_managed_classroom_id(id text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(id like 'classroom.%', false);
$$;

revoke all on function private.is_managed_classroom_id(text) from public, anon, authenticated, service_role;
grant execute on function private.is_managed_classroom_id(text) to anon, authenticated;

create policy classes_managed_classroom_rpc on public.classes as restrictive for all to anon, authenticated
  using (not private.is_managed_classroom_id(id));

create policy class_members_managed_classroom_rpc on public.class_members as restrictive for all to anon, authenticated
  using (not private.is_managed_classroom_id(class_id));

create policy assignments_managed_classroom_rpc on public.assignments as restrictive for all to anon, authenticated
  using (not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(class_id));

create policy assignment_items_managed_classroom_rpc on public.assignment_items as restrictive for all to anon, authenticated
  using (
    not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(assignment_id)
    and not private.is_managed_classroom_id(content_id) and not private.is_managed_classroom_id(version_id)
  );

create policy quizzes_managed_classroom_rpc on public.quizzes as restrictive for all to anon, authenticated
  using (not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(published_version_id));

create policy content_versions_managed_classroom_rpc on public.content_versions as restrictive for all to anon, authenticated
  using (not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(content_id));

create policy quiz_attempts_managed_classroom_rpc on public.quiz_attempts as restrictive for all to anon, authenticated
  using (
    not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(quiz_id)
    and not private.is_managed_classroom_id(version_id) and not private.is_managed_classroom_id(assignment_id)
    and not private.is_managed_classroom_id(item_id)
  );

create policy assignment_progress_managed_classroom_rpc on public.assignment_progress as restrictive for all to anon, authenticated
  using (
    not private.is_managed_classroom_id(id) and not private.is_managed_classroom_id(assignment_id)
    and not private.is_managed_classroom_id(item_id)
  );

-- An invoker-only helper used under the public RPCs' owner context. This result includes the pinned answers.
create function private.managed_student_quiz(p_assignment_id text, p_student_id text)
returns table (assignment_id text, item_id text, quiz_id text, version_id text, title text,
               status text, starts_at timestamptz, due_at timestamptz, questions jsonb)
language sql
stable
set search_path = ''
as $$
  select a.id, i.id, i.content_id, v.id, a.title, a.status, a.starts_at, a.due_at, v.questions
  from public.assignments a
  join public.classes c on c.id = a.class_id and c.status = 'open'
  join public.class_members m on m.class_id = c.id and m.student_id = p_student_id
  join public.assignment_items i on i.assignment_id = a.id and i.kind = 'quiz'
  join public.content_versions v on v.id = i.version_id and v.content_id = i.content_id
    and v.content_type = 'quiz' and v.state = 'published'
  where a.id = p_assignment_id and private.is_managed_classroom_id(a.id)
    and a.status in ('assigned', 'closed');
$$;

revoke all on function private.managed_student_quiz(text, text) from public, anon, authenticated, service_role;

create function public.cloud_classroom_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  actor_role text;
  actor_name text;
  payload jsonb;
begin
  select p.role, p.name into actor_role, actor_name from public.profiles p where p.id = actor_id;
  if actor_role is null then
    raise exception 'Bạn cần tài khoản đang hoạt động.' using errcode = '42501';
  end if;

  with visible_classes as (
    select c.*
    from public.classes c
    where private.is_managed_classroom_id(c.id)
      and (
        (actor_role = 'teacher' and c.teacher_id = actor_id)
        or (actor_role = 'student' and exists (
          select 1 from public.class_members m where m.class_id = c.id and m.student_id = actor_id
        ))
      )
  )
  select jsonb_build_object(
    'profile', jsonb_build_object('id', actor_id, 'name', actor_name, 'role', actor_role),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'joinCode', case when actor_role = 'teacher' and c.status = 'open' then c.join_code end,
        'studentCount', (select count(*) from public.class_members m where m.class_id = c.id)
      ) order by c.created_at desc, c.id)
      from visible_classes c
    ), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'classId', a.class_id,
        'title', a.title,
        'dueAt', a.due_at,
        'status', case when a.status = 'assigned' and (a.due_at <= now() or c.status <> 'open')
          then 'closed' else a.status end,
        'questionCount', jsonb_array_length(v.questions),
        'result', case when actor_role = 'student' then (
          select jsonb_build_object('score', r.result->'score', 'total', r.result->'total', 'correct', r.result->'correct')
          from public.quiz_attempts r
          where r.id = a.id || '.' || actor_id and r.student_id = actor_id and r.status = 'submitted'
        ) end,
        'results', case when actor_role = 'teacher' then coalesce((
          select jsonb_agg(jsonb_build_object(
            'studentId', r.student_id, 'studentName', p.name,
            'score', r.result->'score', 'total', r.result->'total', 'correct', r.result->'correct'
          ) order by p.name, r.student_id)
          from public.quiz_attempts r
          join public.profiles p on p.id = r.student_id
          where r.assignment_id = a.id and r.item_id = i.id
            and r.id = a.id || '.' || r.student_id and r.status = 'submitted'
        ), '[]'::jsonb) end
      ) order by a.due_at, a.id)
      from public.assignments a
      join visible_classes c on c.id = a.class_id
      join public.assignment_items i on i.assignment_id = a.id and i.kind = 'quiz'
      join public.content_versions v on v.id = i.version_id and v.content_id = i.content_id
        and v.content_type = 'quiz' and v.state = 'published'
      where private.is_managed_classroom_id(a.id) and a.status in ('assigned', 'closed')
    ), '[]'::jsonb)
  ) into payload;

  return payload;
end;
$$;

create function public.cloud_create_class(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  class_name text := btrim(p_name);
  new_id text := 'classroom.' || gen_random_uuid()::text;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được tạo lớp.' using errcode = '42501';
  end if;
  if class_name is null or char_length(class_name) not between 2 and 120 then
    raise exception 'Tên lớp cần từ 2 đến 120 ký tự.' using errcode = 'PT422';
  end if;

  insert into public.classes (id, name, teacher_id, join_code)
  values (new_id, class_name, actor_id, 'AM-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)));
  return jsonb_build_object('id', new_id);
end;
$$;

create function public.cloud_join_class(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  code text := upper(btrim(p_code));
  target_id text;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được tham gia lớp.' using errcode = '42501';
  end if;
  if code is null or code !~ '^AM-[0-9A-F]{12}$' then
    raise exception 'Mã lớp không hợp lệ.' using errcode = 'PT422';
  end if;

  select c.id into target_id from public.classes c
  where c.join_code = code and c.status = 'open' and private.is_managed_classroom_id(c.id);
  if target_id is null then
    raise exception 'Không tìm thấy lớp đang mở theo mã này.' using errcode = 'PT404';
  end if;

  insert into public.class_members (class_id, student_id) values (target_id, actor_id)
  on conflict (class_id, student_id) do nothing;
  return jsonb_build_object('id', target_id);
end;
$$;

create function public.cloud_publish_quiz(p_class_id text, p_title text, p_due_at timestamptz, p_questions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  quiz_title text := btrim(p_title);
  question jsonb;
  prompt text;
  option_value jsonb;
  option_text text;
  options jsonb;
  right_index numeric;
  questions jsonb := '[]'::jsonb;
  quiz_id text := 'classroom.' || gen_random_uuid()::text;
  version_id text := 'classroom.' || gen_random_uuid()::text;
  assignment_id text := 'classroom.' || gen_random_uuid()::text;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được giao bài.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.classes c where c.id = p_class_id and c.teacher_id = actor_id
      and c.status = 'open' and private.is_managed_classroom_id(c.id)
  ) then
    raise exception 'Không tìm thấy lớp đang mở do bạn phụ trách.' using errcode = 'PT404';
  end if;
  if quiz_title is null or char_length(quiz_title) not between 1 and 160 then
    raise exception 'Tên bài cần từ 1 đến 160 ký tự.' using errcode = 'PT422';
  end if;
  if p_due_at is null or not isfinite(p_due_at) or p_due_at <= clock_timestamp() then
    raise exception 'Hạn nộp phải ở tương lai.' using errcode = 'PT422';
  end if;
  if jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'Câu hỏi phải là một danh sách.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 50 then
    raise exception 'Bài cần từ 1 đến 50 câu hỏi.' using errcode = 'PT422';
  end if;

  for question in select value from jsonb_array_elements(p_questions)
  loop
    prompt := btrim(question->>'prompt');
    if jsonb_typeof(question->'prompt') is distinct from 'string'
      or prompt is null or char_length(prompt) not between 1 and 400 then
      raise exception 'Câu hỏi cần từ 1 đến 400 ký tự.' using errcode = 'PT422';
    end if;
    if jsonb_typeof(question->'options') is distinct from 'array' then
      raise exception 'Lựa chọn phải là một danh sách.' using errcode = 'PT422';
    end if;
    if jsonb_array_length(question->'options') not between 2 and 6 then
      raise exception 'Mỗi câu cần từ 2 đến 6 lựa chọn.' using errcode = 'PT422';
    end if;

    options := '[]'::jsonb;
    for option_value in select value from jsonb_array_elements(question->'options')
    loop
      option_text := btrim(option_value #>> '{}');
      if jsonb_typeof(option_value) is distinct from 'string'
        or option_text is null or char_length(option_text) not between 1 and 200 then
        raise exception 'Lựa chọn cần từ 1 đến 200 ký tự.' using errcode = 'PT422';
      end if;
      if options ? option_text then
        raise exception 'Các lựa chọn trong một câu không được trùng nhau.' using errcode = 'PT422';
      end if;
      options := options || jsonb_build_array(option_text);
    end loop;

    if jsonb_typeof(question->'correctIndex') is distinct from 'number' then
      raise exception 'Chỉ số đáp án đúng không hợp lệ.' using errcode = 'PT422';
    end if;
    right_index := (question->>'correctIndex')::numeric;
    if right_index < 0 or right_index >= jsonb_array_length(options) or right_index <> trunc(right_index) then
      raise exception 'Chỉ số đáp án đúng không hợp lệ.' using errcode = 'PT422';
    end if;
    questions := questions || jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text, 'prompt', prompt, 'options', options, 'correctIndex', right_index::integer
    ));
  end loop;

  insert into public.quizzes (id, owner_id) values (quiz_id, actor_id);
  insert into public.content_versions (id, content_type, content_id, state, visibility, class_ids, title, questions)
  values (version_id, 'quiz', quiz_id, 'published', 'class', array[p_class_id], quiz_title, questions);
  update public.quizzes set published_version_id = version_id where id = quiz_id;

  insert into public.assignments (id, class_id, title, due_at)
  values (assignment_id, p_class_id, quiz_title, p_due_at);
  insert into public.assignment_items (id, assignment_id, item_type, kind, content_id, version_id, version_number, title)
  values ('classroom.' || gen_random_uuid()::text, assignment_id, 'quiz', 'quiz', quiz_id, version_id, 1, quiz_title);
  return jsonb_build_object('id', assignment_id);
end;
$$;

create function public.cloud_quiz_for_student(p_assignment_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  quiz record;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở lượt làm bài.' using errcode = '42501';
  end if;
  select * into quiz from private.managed_student_quiz(p_assignment_id, actor_id);
  if not found then
    raise exception 'Không tìm thấy bài trong lớp của bạn.' using errcode = 'PT404';
  end if;
  if quiz.status <> 'assigned' or quiz.due_at <= now() or quiz.starts_at > now() then
    raise exception 'Bài hiện đã đóng hoặc chưa mở.' using errcode = 'PT409';
  end if;

  return jsonb_build_object(
    'id', quiz.assignment_id, 'title', quiz.title,
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'id', question->'id', 'prompt', question->'prompt', 'options', question->'options'
      ) order by ordinal)
      from jsonb_array_elements(quiz.questions) with ordinality as entries(question, ordinal)
    )
  );
end;
$$;

create function public.cloud_submit_quiz(p_assignment_id text, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id text := private.current_profile_id();
  quiz record;
  attempt_id text := p_assignment_id || '.' || actor_id;
  question jsonb;
  answer jsonb;
  option_index numeric;
  correct integer := 0;
  total integer;
  graded jsonb;
  stored jsonb;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được nộp bài.' using errcode = '42501';
  end if;
  select * into quiz from private.managed_student_quiz(p_assignment_id, actor_id);
  if not found then
    raise exception 'Không tìm thấy bài trong lớp của bạn.' using errcode = 'PT404';
  end if;
  select r.result into stored from public.quiz_attempts r
  where r.id = attempt_id and r.student_id = actor_id and r.status = 'submitted';
  if found then
    return stored;
  end if;

  if quiz.status <> 'assigned' or quiz.due_at <= clock_timestamp() or quiz.starts_at > clock_timestamp() then
    raise exception 'Bài hiện đã đóng hoặc chưa mở.' using errcode = 'PT409';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'Danh sách câu trả lời không hợp lệ.' using errcode = 'PT422';
  end if;

  total := jsonb_array_length(quiz.questions);
  if (select count(*) from jsonb_object_keys(p_answers)) <> total then
    raise exception 'Cần trả lời tất cả câu hỏi trước khi nộp.' using errcode = 'PT422';
  end if;

  for question in select value from jsonb_array_elements(quiz.questions)
  loop
    answer := p_answers->(question->>'id');
    if jsonb_typeof(answer) is distinct from 'number' then
      raise exception 'Câu hỏi hoặc lựa chọn không hợp lệ.' using errcode = 'PT422';
    end if;
    option_index := (answer #>> '{}')::numeric;
    if option_index < 0 or option_index >= jsonb_array_length(question->'options')
      or option_index <> trunc(option_index) then
      raise exception 'Câu hỏi hoặc lựa chọn không hợp lệ.' using errcode = 'PT422';
    end if;
    if option_index = (question->>'correctIndex')::numeric then
      correct := correct + 1;
    end if;
  end loop;

  graded := jsonb_build_object('score', round(100.0 * correct / total)::integer, 'total', total, 'correct', correct);

  -- The deterministic primary key admits only one final submission per student and assignment.
  insert into public.quiz_attempts (id, student_id, quiz_id, version_id, assignment_id, item_id,
    title, status, submitted_at, answers, result)
  values (attempt_id, actor_id, quiz.quiz_id, quiz.version_id, quiz.assignment_id, quiz.item_id,
    quiz.title, 'submitted', clock_timestamp(), p_answers, graded)
  on conflict (id) do nothing
  returning result into stored;

  if found then
    insert into public.assignment_progress (id, student_id, assignment_id, item_id, completed_at)
    values (attempt_id, actor_id, quiz.assignment_id, quiz.item_id, clock_timestamp());
    return stored;
  end if;

  select r.result into stored from public.quiz_attempts r
  where r.id = attempt_id and r.student_id = actor_id and r.status = 'submitted';
  return stored;
end;
$$;

revoke all on function public.cloud_classroom_state(), public.cloud_create_class(text), public.cloud_join_class(text),
  public.cloud_publish_quiz(text, text, timestamptz, jsonb), public.cloud_quiz_for_student(text),
  public.cloud_submit_quiz(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.cloud_classroom_state(), public.cloud_create_class(text), public.cloud_join_class(text),
  public.cloud_publish_quiz(text, text, timestamptz, jsonb), public.cloud_quiz_for_student(text),
  public.cloud_submit_quiz(text, jsonb) to authenticated;

commit;
