begin;

-- Quiz versions contain answer keys. Students and visitors use the projected RPCs below.
create policy quiz_versions_staff_only on public.content_versions
as restrictive for select to anon, authenticated using (
  content_type <> 'quiz' or private.is_admin() or private.is_content_owner('quiz', content_id)
);
create policy quiz_versions_rpc_insert on public.content_versions
as restrictive for insert to anon, authenticated with check (content_type <> 'quiz');
create policy quiz_versions_rpc_update on public.content_versions
as restrictive for update to anon, authenticated using (content_type <> 'quiz') with check (content_type <> 'quiz');
create policy quiz_versions_rpc_delete on public.content_versions
as restrictive for delete to anon, authenticated using (content_type <> 'quiz');

create policy study_attempts_server_only on public.quiz_attempts
as restrictive for all to anon, authenticated using (id not like 'quiz.study.%')
with check (id not like 'quiz.study.%');

create unique index quiz_study_one_open on public.quiz_attempts (student_id, quiz_id, version_id)
where id like 'quiz.study.%' and status = 'open';

create function private.quiz_bank_published()
returns setof public.content_versions
language sql stable set search_path = ''
as $$
  select v.*
  from public.quizzes q
  join public.content_versions v
    on v.id = q.published_version_id and v.content_id = q.id and v.content_type = 'quiz'
  where q.archived_at is null and not private.is_managed_classroom_id(q.id)
    and v.state = 'published' and v.questions @? '$[*].correctOptionId'
    and private.can_view_scoped_content(v.visibility, v.class_ids);
$$;

create function private.quiz_safe_questions(p_questions jsonb)
returns jsonb language sql immutable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', question->'id', 'kind', question->'kind', 'promptVi', question->'promptVi',
    'organId', question->'organId', 'modelId', question->'modelId',
    'options', (
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', choice->'id', 'label', choice->'label', 'regionId', choice->'regionId',
        'structureId', choice->'structureId'
      )) order by position)
      from jsonb_array_elements(question->'options') with ordinality as options(choice, position)
    )
  )) order by ordinal), '[]'::jsonb)
  from jsonb_array_elements(p_questions) with ordinality as entries(question, ordinal);
$$;

create function public.cloud_quiz_bank()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'role', private.current_user_role(),
    'available', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.content_id, 'version', v.id, 'title', v.title,
        'systemId', v.system_id, 'count', jsonb_array_length(v.questions)) order by v.title, v.content_id)
      from private.quiz_bank_published() v
    ), '[]'::jsonb),
    'mine', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'version', v.id, 'title', v.title,
        'systemId', v.system_id, 'questions', v.questions, 'state', v.state, 'classId', v.class_ids[1])
        order by q.updated_at desc, q.id)
      from public.quizzes q
      join lateral (
        select * from public.content_versions where content_type = 'quiz' and content_id = q.id
        order by version_number desc limit 1
      ) v on true
      where private.current_user_role() = 'teacher' and q.owner_id = private.current_profile_id()
        and q.archived_at is null and not private.is_managed_classroom_id(q.id)
    ), '[]'::jsonb),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name, id)
      from public.classes where status = 'open' and teacher_id = private.current_profile_id()
        and private.current_user_role() = 'teacher'
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'quiz', h.quiz_id, 'title', h.title,
        'score', h.result->'score', 'submittedAt', h.submitted_at) order by h.submitted_at desc, h.id)
      from (
        select * from public.quiz_attempts where student_id = private.current_profile_id()
          and id like 'quiz.study.%' and status = 'submitted'
        order by submitted_at desc, id limit 30
      ) h
    ), '[]'::jsonb)
  );
$$;

create function public.cloud_start_study_quiz(p_quiz text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  version_row public.content_versions%rowtype;
  attempt_id text;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được làm trắc nghiệm.' using errcode = '42501';
  end if;
  select * into version_row from private.quiz_bank_published() where content_id = p_quiz;
  if not found then raise exception 'Không tìm thấy bài có quyền truy cập.' using errcode = 'PT404'; end if;
  insert into public.quiz_attempts (id, student_id, quiz_id, version_id, title, system_id)
  values ('quiz.study.' || gen_random_uuid()::text, actor, p_quiz, version_row.id, version_row.title, version_row.system_id)
  on conflict (student_id, quiz_id, version_id) where id like 'quiz.study.%' and status = 'open'
  do update set version_id = excluded.version_id
  returning id into attempt_id;
  return jsonb_build_object('id', attempt_id, 'quiz', p_quiz, 'title', version_row.title,
    'systemId', version_row.system_id, 'questions', private.quiz_safe_questions(version_row.questions));
end;
$$;

create function public.cloud_study_quiz_result(p_attempt text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  attempt public.quiz_attempts%rowtype;
begin
  select * into attempt from public.quiz_attempts where id = p_attempt and id like 'quiz.study.%'
    and student_id = private.current_profile_id() and status = 'submitted';
  if not found then raise exception 'Không tìm thấy kết quả của bạn.' using errcode = 'PT404'; end if;
  return attempt.result || jsonb_build_object('id', attempt.id, 'quiz', attempt.quiz_id,
    'title', attempt.title, 'systemId', attempt.system_id);
end;
$$;

create function public.cloud_submit_study_quiz(p_attempt text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  attempt public.quiz_attempts%rowtype;
  version_row public.content_versions%rowtype;
  question jsonb;
  chosen text;
  details jsonb := '[]'::jsonb;
  correct integer := 0;
  total integer;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được nộp trắc nghiệm.' using errcode = '42501';
  end if;
  select * into attempt from public.quiz_attempts where id = p_attempt and id like 'quiz.study.%'
    and student_id = private.current_profile_id() for update;
  if not found then raise exception 'Không tìm thấy lượt làm của bạn.' using errcode = 'PT404'; end if;
  if attempt.status = 'submitted' then return public.cloud_study_quiz_result(attempt.id); end if;
  select * into version_row from public.content_versions where id = attempt.version_id
    and content_type = 'quiz' and content_id = attempt.quiz_id and state in ('published', 'superseded');
  if not found or not private.can_view_scoped_content(version_row.visibility, version_row.class_ids) then
    raise exception 'Bản câu hỏi hiện không còn quyền truy cập.' using errcode = 'PT404';
  end if;
  total := jsonb_array_length(version_row.questions);
  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'Danh sách đáp án không hợp lệ.' using errcode = 'PT422';
  end if;
  if total < 1 or (select count(*) from jsonb_object_keys(p_answers)) <> total then
    raise exception 'Cần trả lời đủ câu hỏi.' using errcode = 'PT422';
  end if;
  for question in select value from jsonb_array_elements(version_row.questions) loop
    chosen := p_answers->>(question->>'id');
    if jsonb_typeof(p_answers->(question->>'id')) is distinct from 'string' or not exists (
      select 1 from jsonb_array_elements(question->'options') option where option->>'id' = chosen
    ) then raise exception 'Lựa chọn không thuộc câu hỏi.' using errcode = 'PT422'; end if;
    if chosen = question->>'correctOptionId' then correct := correct + 1; end if;
    details := details || jsonb_build_array(jsonb_build_object(
      'question', private.quiz_safe_questions(jsonb_build_array(question))->0,
      'selected', chosen, 'correct', question->>'correctOptionId', 'explanation', question->>'explanationVi'));
  end loop;
  update public.quiz_attempts set status = 'submitted', submitted_at = clock_timestamp(), answers = p_answers,
    result = jsonb_build_object('score', round(100.0 * correct / total)::integer, 'correct', correct,
      'total', total, 'details', details)
  where id = attempt.id;
  return public.cloud_study_quiz_result(attempt.id);
end;
$$;

create function private.validate_cloud_quiz_questions(p_questions jsonb)
returns void language plpgsql stable set search_path = ''
as $$
declare
  q jsonb;
  kind text;
  option_count integer;
begin
  if jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'Câu hỏi phải là một danh sách.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 50 or
    (select count(distinct value->>'id') from jsonb_array_elements(p_questions)) <> jsonb_array_length(p_questions) then
    raise exception 'Bài cần từ 1 đến 50 câu hỏi có mã riêng.' using errcode = 'PT422';
  end if;
  for q in select value from jsonb_array_elements(p_questions) loop
    kind := coalesce(q->>'kind', 'choice');
    if q->>'id' !~ '^[A-Za-z0-9_.:-]{1,120}$' or kind not in ('choice', 'svg', 'model3d')
      or char_length(btrim(coalesce(q->>'promptVi', ''))) not between 1 and 400
      or char_length(btrim(coalesce(q->>'explanationVi', ''))) not between 1 and 1500
      or jsonb_typeof(q->'options') is distinct from 'array' then
      raise exception 'Kiểm tra mã, loại, nội dung và giải thích của câu hỏi.' using errcode = 'PT422';
    end if;
    option_count := jsonb_array_length(q->'options');
    if option_count not between 2 and 6 or (
      select count(distinct value->>'id') from jsonb_array_elements(q->'options')
    ) <> option_count or exists (
      select 1 from jsonb_array_elements(q->'options') o
      where o->>'id' !~ '^[A-Za-z0-9_.:-]{1,120}$'
        or char_length(btrim(coalesce(o->>'label', ''))) not between 1 and 200
    ) or not exists (
      select 1 from jsonb_array_elements(q->'options') o where o->>'id' = q->>'correctOptionId'
    ) then raise exception 'Lựa chọn hoặc đáp án đúng không hợp lệ.' using errcode = 'PT422'; end if;
    if kind = 'svg' and ((select count(distinct value->>'regionId') from jsonb_array_elements(q->'options')) <> option_count
      or exists (select 1 from jsonb_array_elements(q->'options') o where not exists (
        select 1 from public.organs where id = o->>'regionId'
      ))) then raise exception 'Mỗi lựa chọn SVG cần một vùng cơ quan hợp lệ.' using errcode = 'PT422'; end if;
    if kind = 'model3d' and (not exists (select 1 from public.organs where id = q->>'organId')
      or option_count <> 4
      or (select count(distinct value->>'structureId') from jsonb_array_elements(q->'options')) <> option_count
      or not exists (select 1 from jsonb_array_elements(q->'options') o
        where o->>'id' = q->>'correctOptionId' and o->>'structureId' = q->>'structureId')) then
      raise exception 'Câu định vị 3D cần bốn mã cấu trúc và đáp án khớp bộ mô hình.' using errcode = 'PT422';
    end if;
  end loop;
end;
$$;

create function public.cloud_save_quiz_bank(
  p_quiz text, p_version text, p_title text, p_system text, p_class text, p_questions jsonb, p_submit boolean
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  quiz_id text := coalesce(p_quiz, 'quiz.cloud.' || gen_random_uuid()::text);
  latest public.content_versions%rowtype;
  version_id text;
  title text := btrim(coalesce(p_title, ''));
  new_visibility text := case when p_class is null then 'students' else 'class' end;
  scopes text[] := case when p_class is null then '{}'::text[] else array[p_class] end;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được soạn trắc nghiệm.' using errcode = '42501';
  end if;
  if char_length(title) not between 2 and 160 or p_submit is null
    or (p_system is not null and not exists (select 1 from public.body_systems where id = p_system)) then
    raise exception 'Tên hoặc hệ cơ quan không hợp lệ.' using errcode = 'PT422';
  end if;
  if p_class is not null and not exists (
    select 1 from public.classes where id = p_class and teacher_id = actor and status = 'open'
  ) then raise exception 'Chỉ chọn được lớp đang mở do bạn phụ trách.' using errcode = '42501'; end if;
  perform private.validate_cloud_quiz_questions(p_questions);
  if p_quiz is null then
    insert into public.quizzes (id, owner_id) values (quiz_id, actor);
  else
    perform pg_advisory_xact_lock(hashtextextended('quiz:' || quiz_id, 233));
    perform 1 from public.quizzes where id = quiz_id and owner_id = actor and archived_at is null
      and not private.is_managed_classroom_id(id) for update;
    if not found then raise exception 'Không tìm thấy bộ câu hỏi của bạn.' using errcode = 'PT404'; end if;
    select * into latest from public.content_versions where content_type = 'quiz' and content_id = quiz_id
      order by version_number desc limit 1 for update;
    if latest.id is distinct from p_version or latest.state = 'pending' then
      raise exception 'Phiên bản đã thay đổi hoặc đang chờ duyệt.' using errcode = 'PT409';
    end if;
  end if;
  if latest.state = 'draft' then
    update public.content_versions set title = btrim(p_title), system_id = p_system,
      visibility = new_visibility, class_ids = scopes, questions = p_questions,
      state = case when p_submit then 'pending' else 'draft' end
      where id = latest.id returning id into version_id;
  else
    version_id := 'quiz.cloud.' || gen_random_uuid()::text;
    insert into public.content_versions (id, content_type, content_id, version_number, state, visibility,
      class_ids, title, system_id, questions)
    values (version_id, 'quiz', quiz_id, coalesce(latest.version_number, 0) + 1,
      case when p_submit then 'pending' else 'draft' end, new_visibility, scopes, title, p_system, p_questions);
  end if;
  if p_submit then
    insert into public.moderation_requests (id, content_type, content_id, version_id, compared_version_id, submitted_by)
    select 'quiz.cloud.' || gen_random_uuid()::text, 'quiz', q.id, version_id, q.published_version_id, actor
    from public.quizzes q where q.id = quiz_id;
  end if;
  return quiz_id;
end;
$$;

create function public.cloud_archive_quiz_bank(p_quiz text, p_version text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được lưu trữ trắc nghiệm.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('quiz:' || p_quiz, 233));
  update public.quizzes set archived_at = now() where id = p_quiz
    and owner_id = private.current_profile_id() and archived_at is null
    and not private.is_managed_classroom_id(id)
    and exists (
      select 1 from public.content_versions where content_type = 'quiz' and content_id = p_quiz
      and id = p_version and state <> 'pending'
      and version_number = (select max(version_number) from public.content_versions
        where content_type = 'quiz' and content_id = p_quiz)
    );
  if not found then raise exception 'Bộ câu hỏi đã thay đổi hoặc không thể lưu trữ.' using errcode = 'PT409'; end if;
end;
$$;

-- A classroom item keeps its pinned version. The existing classroom grader accepts
-- choice indices, so adapt bank questions at this boundary and retain their original IDs.
create or replace function private.managed_student_quiz(p_assignment_id text, p_student_id text)
returns table (assignment_id text, item_id text, quiz_id text, version_id text, title text,
               status text, starts_at timestamptz, due_at timestamptz, questions jsonb)
language sql stable set search_path = ''
as $$
  select a.id, i.id, i.content_id, v.id, a.title, a.status, a.starts_at, a.due_at,
    case when v.questions @? '$[*].correctOptionId' then (
      select jsonb_agg(jsonb_build_object(
        'id', question->'id', 'prompt', question->'promptVi',
        'options', (select jsonb_agg(o->'label' order by n)
          from jsonb_array_elements(question->'options') with ordinality as options(o, n)),
        'correctIndex', (select n - 1
          from jsonb_array_elements(question->'options') with ordinality as options(o, n)
          where o->>'id' = question->>'correctOptionId')
      ) order by ordinal)
      from jsonb_array_elements(v.questions) with ordinality as entries(question, ordinal)
    ) else v.questions end
  from public.assignments a
  join public.classes c on c.id = a.class_id and c.status = 'open'
  join public.class_members m on m.class_id = c.id and m.student_id = p_student_id
  join public.assignment_items i on i.assignment_id = a.id and i.kind = 'quiz'
  join public.content_versions v on v.id = i.version_id and v.content_id = i.content_id
    and v.content_type = 'quiz' and v.state in ('published', 'superseded')
  where a.id = p_assignment_id and private.is_managed_classroom_id(a.id)
    and a.status in ('assigned', 'closed');
$$;

create function public.cloud_assign_quiz_bank(p_quiz text, p_class text, p_due_at timestamptz)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  selected public.content_versions%rowtype;
  assignment_id text := 'classroom.' || gen_random_uuid()::text;
begin
  if private.current_user_role() is distinct from 'teacher' or not exists (
    select 1 from public.classes where id = p_class and teacher_id = actor and status = 'open'
      and private.is_managed_classroom_id(id)
  ) then raise exception 'Chỉ giao bài vào lớp Cloud của bạn.' using errcode = '42501'; end if;
  if p_due_at is null or not isfinite(p_due_at) or p_due_at <= clock_timestamp() then
    raise exception 'Hạn nộp phải ở tương lai.' using errcode = 'PT422';
  end if;
  select * into selected from private.quiz_bank_published() where content_id = p_quiz
    and (visibility = 'public' or private.is_content_owner('quiz', p_quiz))
    and (visibility <> 'class' or p_class = any(class_ids));
  if not found then raise exception 'Bộ câu hỏi chưa được công bố cho lớp này.' using errcode = 'PT404'; end if;
  insert into public.assignments (id, class_id, title, due_at) values (assignment_id, p_class, selected.title, p_due_at);
  insert into public.assignment_items (id, assignment_id, item_type, kind, content_id, version_id, version_number, title)
  values ('classroom.' || gen_random_uuid()::text, assignment_id, 'quiz', 'quiz', p_quiz,
    selected.id, selected.version_number, selected.title);
  return jsonb_build_object('id', assignment_id);
end;
$$;

revoke execute on function private.quiz_bank_published(), private.quiz_safe_questions(jsonb),
  private.validate_cloud_quiz_questions(jsonb) from public, anon, authenticated;
revoke execute on function public.cloud_quiz_bank(), public.cloud_start_study_quiz(text),
  public.cloud_study_quiz_result(text), public.cloud_submit_study_quiz(text, jsonb),
  public.cloud_save_quiz_bank(text, text, text, text, text, jsonb, boolean),
  public.cloud_archive_quiz_bank(text, text), public.cloud_assign_quiz_bank(text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.cloud_quiz_bank() to anon, authenticated;
grant execute on function public.cloud_start_study_quiz(text), public.cloud_study_quiz_result(text),
  public.cloud_submit_study_quiz(text, jsonb), public.cloud_save_quiz_bank(text, text, text, text, text, jsonb, boolean),
  public.cloud_archive_quiz_bank(text, text), public.cloud_assign_quiz_bank(text, text, timestamptz) to authenticated;

commit;
