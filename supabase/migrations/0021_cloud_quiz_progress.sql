begin;

create function private.ordered_quiz_questions(p_questions jsonb, p_order jsonb, p_options jsonb)
returns jsonb
language sql immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_set(q.item, '{options}', (
    select jsonb_agg(o.item order by coalesce(array_position(array(
      select value from jsonb_array_elements_text(coalesce(p_options->(q.item->>'id'), '[]'::jsonb))
    ), o.item->>'id'), o.position::integer))
    from jsonb_array_elements(q.item->'options') with ordinality o(item, position)
  )) order by coalesce(array_position(array(select value from jsonb_array_elements_text(coalesce(p_order, '[]'::jsonb))),
    q.item->>'id'), q.position::integer)), '[]'::jsonb)
  from jsonb_array_elements(p_questions) with ordinality q(item, position);
$$;

create or replace function public.cloud_start_study_quiz(p_quiz text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  version_row public.content_versions%rowtype;
  attempt_id text;
  question_order jsonb;
  option_orders jsonb;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được làm trắc nghiệm.' using errcode = '42501';
  end if;
  select * into version_row from private.quiz_bank_published() where content_id = p_quiz;
  if not found then raise exception 'Không tìm thấy bài có quyền truy cập.' using errcode = 'PT404'; end if;
  select jsonb_agg(q.item->'id' order by random()), jsonb_object_agg(q.item->>'id', (
    select jsonb_agg(o.item->'id' order by random()) from jsonb_array_elements(q.item->'options') o(item)
  )) into question_order, option_orders from jsonb_array_elements(version_row.questions) q(item);

  insert into public.quiz_attempts as saved (id, student_id, quiz_id, version_id, title, system_id, question_order, option_orders)
  values ('quiz.study.' || gen_random_uuid()::text, actor, p_quiz, version_row.id, version_row.title, version_row.system_id,
    question_order, option_orders)
  on conflict (student_id, quiz_id, version_id) where id like 'quiz.study.%' and status = 'open'
  do update set question_order = coalesce(saved.question_order, excluded.question_order),
    option_orders = coalesce(saved.option_orders, excluded.option_orders)
  returning id into attempt_id;
  return public.cloud_open_study_quiz(attempt_id);
end;
$$;

create function public.cloud_open_study_quiz(p_attempt text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  attempt public.quiz_attempts%rowtype;
  version_row public.content_versions%rowtype;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được tiếp tục bài tự luyện.' using errcode = '42501';
  end if;
  select * into attempt from public.quiz_attempts where id = p_attempt and id like 'quiz.study.%'
    and student_id = private.current_profile_id();
  if not found then raise exception 'Không tìm thấy lượt làm của bạn.' using errcode = 'PT404'; end if;
  if attempt.status = 'submitted' then return jsonb_build_object('id', attempt.id, 'submitted', true); end if;
  select * into version_row from public.content_versions where id = attempt.version_id and content_type = 'quiz'
    and content_id = attempt.quiz_id and state in ('published', 'superseded');
  if not found or not private.can_view_scoped_content(version_row.visibility, version_row.class_ids) then
    raise exception 'Bản câu hỏi hiện không còn quyền truy cập.' using errcode = 'PT404';
  end if;
  return jsonb_build_object('id', attempt.id, 'quiz', attempt.quiz_id, 'title', attempt.title,
    'systemId', attempt.system_id, 'answers', attempt.answers, 'index', attempt.current_index,
    'questions', private.quiz_safe_questions(private.ordered_quiz_questions(version_row.questions, attempt.question_order, attempt.option_orders)));
end;
$$;

create function public.cloud_save_study_progress(p_attempt text, p_index int, p_choice text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  snapshot jsonb;
  question jsonb;
  answers jsonb;
begin
  perform 1 from public.quiz_attempts where id = p_attempt and id like 'quiz.study.%'
    and student_id = private.current_profile_id() for update;
  snapshot := public.cloud_open_study_quiz(p_attempt);
  if snapshot->>'submitted' = 'true' then raise exception 'Bài đã được nộp.' using errcode = 'PT409'; end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(snapshot->'questions') then
    raise exception 'Vị trí câu hỏi không hợp lệ.' using errcode = 'PT422';
  end if;
  question := snapshot->'questions'->p_index;
  if p_choice is not null and not exists (select 1 from jsonb_array_elements(question->'options') o where o->>'id' = p_choice) then
    raise exception 'Lựa chọn không thuộc câu hỏi.' using errcode = 'PT422';
  end if;
  update public.quiz_attempts a set current_index = p_index, answers = case when p_choice is null then a.answers
    else a.answers || jsonb_build_object(question->>'id', p_choice) end where id = p_attempt returning a.answers into answers;
  return jsonb_build_object('index', p_index, 'answers', answers);
end;
$$;

create function public.cloud_finish_study_quiz(p_attempt text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare saved jsonb;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được nộp bài tự luyện.' using errcode = '42501';
  end if;
  select answers into saved from public.quiz_attempts where id = p_attempt and id like 'quiz.study.%'
    and student_id = private.current_profile_id() for update;
  if not found then raise exception 'Không tìm thấy lượt làm của bạn.' using errcode = 'PT404'; end if;
  return public.cloud_submit_study_quiz(p_attempt, saved);
end;
$$;

revoke all on function private.ordered_quiz_questions(jsonb,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.cloud_open_study_quiz(text), public.cloud_save_study_progress(text,int,text),
  public.cloud_finish_study_quiz(text) from public, anon, authenticated;
grant execute on function public.cloud_open_study_quiz(text), public.cloud_save_study_progress(text,int,text),
  public.cloud_finish_study_quiz(text) to authenticated;

commit;
