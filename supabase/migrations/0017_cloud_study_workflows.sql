begin;

-- Keep existing profile keys and Cloud data. The browser may change its display name.
create function private.protect_profile_identity()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.role() = 'authenticated' and not private.is_admin() and
    (new.id, new.auth_user_id, new.email, new.role, new.is_active)
      is distinct from (old.id, old.auth_user_id, old.email, old.role, old.is_active) then
    raise exception 'Chỉ quản trị viên được đổi thông tin định danh hoặc vai trò.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_identity before update on public.profiles
  for each row execute function private.protect_profile_identity();

revoke update on public.notifications from anon, authenticated;
grant update (is_read, read_at) on public.notifications to authenticated;

create function public.cloud_save_organ_note(p_organ text, p_note text, p_flagged boolean)
returns public.study_notes
language plpgsql security invoker set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  organ public.organs%rowtype;
  saved public.study_notes;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được lưu ghi chú học tập.' using errcode = '42501';
  end if;
  select * into organ from public.organs where id = p_organ;
  if not found then raise exception 'Không tìm thấy cơ quan.' using errcode = 'PT404'; end if;
  if char_length(coalesce(p_note, '')) > 600 then
    raise exception 'Ghi chú tối đa 600 ký tự.' using errcode = 'PT422';
  end if;
  insert into public.study_notes (id, user_id, kind, target_id, system_id, system_ids, title, note, flagged)
  values ('note.' || gen_random_uuid(), actor, 'organ', organ.id, organ.system_id,
    organ.system_ids, organ.name_vi, btrim(coalesce(p_note, '')), coalesce(p_flagged, false))
  on conflict (user_id, kind, target_id) do update set note = excluded.note, flagged = excluded.flagged
  returning * into saved;
  return saved;
end;
$$;

revoke insert, update, delete on public.lesson_questions from anon, authenticated;

create function public.cloud_ask_lesson_question(p_id uuid, p_organ text, p_class text, p_text text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  entry_id text := 'question.' || p_id::text;
  organ public.organs%rowtype;
begin
  if private.current_user_role() is distinct from 'student' or not exists (
    select 1 from public.classes c join public.class_members m on m.class_id = c.id
    where c.id = p_class and c.status = 'open' and m.student_id = actor
  ) then
    raise exception 'Chọn lớp đang mở mà bạn tham gia.' using errcode = '42501';
  end if;
  select * into organ from public.organs where id = p_organ;
  if p_id is null or not found or p_text is null or char_length(btrim(p_text)) not between 5 and 1000 then
    raise exception 'Chọn cơ quan và nhập câu hỏi từ 5 đến 1000 ký tự.' using errcode = 'PT422';
  end if;
  insert into public.lesson_questions (id, organ_id, system_id, student_id, class_id, question_text)
  values (entry_id, organ.id, organ.system_id, actor, p_class, btrim(p_text))
  on conflict (id) do nothing;
  if not exists (select 1 from public.lesson_questions where id = entry_id and student_id = actor
    and organ_id = p_organ and class_id = p_class and question_text = btrim(p_text)) then
    raise exception 'Câu hỏi này đã có yêu cầu khác.' using errcode = 'PT409';
  end if;
  return entry_id;
end;
$$;

create function public.cloud_answer_lesson_question(p_id text, p_answer text, p_faq boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  item public.lesson_questions;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Trang yêu cầu giảng viên.' using errcode = '42501';
  end if;
  if p_answer is null or char_length(btrim(p_answer)) not between 2 and 2000 then
    raise exception 'Nhập câu trả lời từ 2 đến 2000 ký tự.' using errcode = 'PT422';
  end if;
  update public.lesson_questions q
  set answer = btrim(p_answer), answered_at = now(), answered_by = actor,
    is_faq = coalesce(p_faq, false), faq_pinned_at = case when p_faq then now() else null end
  where q.id = p_id and exists (
    select 1 from public.classes c where c.id = q.class_id and c.teacher_id = actor and c.status = 'open'
  ) returning q.* into item;
  if not found then raise exception 'Không tìm thấy câu hỏi trong lớp của bạn.' using errcode = 'PT404'; end if;
  insert into public.notifications (id, recipient_id, event, entity_id, title, message, href)
  values ('answer.' || item.id, item.student_id, 'lesson_answer', item.id, 'Giảng viên đã trả lời',
    item.answer, 'student-organ-model.html?organ=' || item.organ_id)
  on conflict (id) do update set message = excluded.message, is_read = false, read_at = null
    where public.notifications.message is distinct from excluded.message;
end;
$$;

create function public.cloud_answer_assigned_suggestion(p_id text, p_status text, p_response text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  item public.topic_suggestions;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Trang yêu cầu giảng viên.' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('accepted','rejected','fulfilled')
     or p_response is null or char_length(btrim(p_response)) not between 2 and 1200 then
    raise exception 'Chọn trạng thái và nhập phản hồi từ 2 đến 1200 ký tự.' using errcode = 'PT422';
  end if;
  update public.topic_suggestions q set status = p_status, response_vi = btrim(p_response),
    reviewed_by = actor, decided_at = now(), fulfilled_at = case when p_status = 'fulfilled' then now() else null end
  where q.id = p_id and q.assignee_id = actor and
    (q.status = p_status or q.status = 'pending' or (q.status = 'accepted' and p_status in ('rejected','fulfilled')))
  returning q.* into item;
  if not found then raise exception 'Đề xuất không thuộc phạm vi xử lý hoặc đã được cập nhật.' using errcode = 'PT409'; end if;
  if item.requester_id is not null then
    insert into public.notifications (id, recipient_id, event, entity_id, title, message, href)
    values ('suggestion.' || item.id, item.requester_id, 'suggestion_response', item.id,
      item.requested_name, item.response_vi, 'student-dashboard.html')
    on conflict (id) do update set message = excluded.message, is_read = false, read_at = null
      where public.notifications.message is distinct from excluded.message;
  end if;
end;
$$;

create function public.cloud_teacher_progress(p_class text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  data jsonb;
begin
  if private.current_user_role() is distinct from 'teacher' or not exists (
    select 1 from public.classes where id = p_class and teacher_id = actor
  ) then
    raise exception 'Chỉ giảng viên phụ trách được xem tiến độ lớp.' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name,
    'memorized', (select count(*) from public.memorized_markers m where m.student_id = p.id and m.active),
    'itemsCompleted', (select count(*) from public.assignment_progress x join public.assignments a on a.id=x.assignment_id
      where a.class_id=p_class and x.student_id=p.id and x.completed_at is not null),
    'quizAverage', (select round(avg((q.result->>'score')::numeric), 1)
      from public.quiz_attempts q join public.assignments a on a.id=q.assignment_id
      where a.class_id=p_class and q.student_id=p.id and q.status='submitted'
        and jsonb_typeof(q.result->'score')='number')
  ) order by p.name, p.id), '[]'::jsonb) into data
  from public.class_members m join public.profiles p on p.id = m.student_id where m.class_id = p_class;
  return data;
end;
$$;

create function public.cloud_update_class(p_class text, p_name text, p_description text, p_archive boolean)
returns void language plpgsql security definer set search_path = ''
as $$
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
end;
$$;

revoke all on function public.cloud_save_organ_note(text,text,boolean),
  public.cloud_ask_lesson_question(uuid,text,text,text), public.cloud_answer_lesson_question(text,text,boolean),
  public.cloud_answer_assigned_suggestion(text,text,text), public.cloud_teacher_progress(text),
  public.cloud_update_class(text,text,text,boolean) from public, anon;
grant execute on function public.cloud_save_organ_note(text,text,boolean),
  public.cloud_ask_lesson_question(uuid,text,text,text), public.cloud_answer_lesson_question(text,text,boolean),
  public.cloud_answer_assigned_suggestion(text,text,text), public.cloud_teacher_progress(text),
  public.cloud_update_class(text,text,text,boolean) to authenticated;

-- Only the server sees the answer key while a practice exam is open.
revoke all on public.mock_exams from public, anon, authenticated;

create function private.cloud_mock_payload(exam public.mock_exams)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object(
    'id', exam.id, 'title', exam.title, 'status', exam.status, 'expiresAt', exam.expires_at,
    'index', exam.current_index, 'answers', exam.answers, 'result', exam.result,
    'questions', private.quiz_safe_questions(exam.questions)
  )
$$;
revoke all on function private.cloud_mock_payload(public.mock_exams) from public, anon, authenticated;

create function public.cloud_start_mock_exam(p_count integer, p_minutes integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  exam public.mock_exams;
  questions jsonb;
  started timestamptz := clock_timestamp();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở đề thi thử.' using errcode = '42501';
  end if;
  if p_count is null or p_count not in (5, 10, 15, 20)
    or p_minutes is null or p_minutes not in (5, 10, 15, 20, 30) then
    raise exception 'Chọn số câu và thời gian thi thử hợp lệ.' using errcode = 'PT422';
  end if;
  perform pg_advisory_xact_lock(71171, hashtext(actor));
  select * into exam from public.mock_exams where student_id = actor and status = 'open'
    and id like 'mock.cloud.%' order by started_at desc limit 1;
  if found then return public.cloud_mock_payload(exam); end if;
  select jsonb_agg(question || jsonb_build_object('id', 'mock-' || position) order by position)
    into questions
  from (
    select question, row_number() over () as position from (
      select question
      from private.quiz_bank_published() v cross join lateral jsonb_array_elements(v.questions) as q(question)
      where (question->>'kind' is null or question->>'kind' = 'choice')
        and jsonb_typeof(question->'options') = 'array'
      order by random() limit p_count
    ) pool
  ) sampled;
  if questions is null then
    raise exception 'Chưa có câu hỏi chữ đã xuất bản cho đề thi thử.' using errcode = 'PT404';
  end if;
  insert into public.mock_exams (id, student_id, title, requested_count, duration_minutes, questions, started_at, expires_at)
  values ('mock.cloud.' || gen_random_uuid(), actor, 'Thi thử tổng hợp', p_count,
    p_minutes, questions, started, started + make_interval(mins => p_minutes))
  returning * into exam;
  return public.cloud_mock_payload(exam);
end;
$$;

create function public.cloud_mock_exam(p_id text default null, p_index integer default null,
  p_question text default null, p_answer text default null, p_finish boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  exam public.mock_exams;
  actor text := private.current_profile_id();
  question jsonb;
  chosen text;
  total integer;
  correct integer := 0;
  details jsonb := '[]'::jsonb;
  expired boolean;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở đề thi thử.' using errcode = '42501';
  end if;
  select * into exam from public.mock_exams where student_id = actor and id like 'mock.cloud.%'
    and (p_id is null or id = p_id) order by (status = 'open') desc, started_at desc limit 1 for update;
  if not found then return null; end if;
  if exam.status = 'submitted' then return public.cloud_mock_payload(exam); end if;
  total := jsonb_array_length(exam.questions);
  expired := clock_timestamp() >= exam.expires_at;
  if not expired then
    if p_index is not null then
      if p_index < 0 or p_index >= total then
        raise exception 'Vị trí câu hỏi không hợp lệ.' using errcode = 'PT422';
      end if;
      exam.current_index := p_index;
    end if;
    if p_question is not null then
      select value into question from jsonb_array_elements(exam.questions) where value->>'id' = p_question;
      if not found or not exists (select 1 from jsonb_array_elements(question->'options') item where item->>'id' = p_answer)
      then raise exception 'Lựa chọn không thuộc câu hỏi.' using errcode = 'PT422'; end if;
      exam.answers := jsonb_set(exam.answers, array[p_question], to_jsonb(p_answer));
    end if;
  end if;
  if expired or p_finish then
    for question in select value from jsonb_array_elements(exam.questions) loop
      chosen := exam.answers->>(question->>'id');
      if chosen = question->>'correctOptionId' then correct := correct + 1; end if;
      details := details || jsonb_build_array(jsonb_build_object(
        'question', private.quiz_safe_questions(jsonb_build_array(question))->0,
        'selected', chosen, 'correct', question->>'correctOptionId', 'explanation', question->>'explanationVi'
      ));
    end loop;
    update public.mock_exams set status = 'submitted', submitted_at = clock_timestamp(),
      auto_submitted = expired, current_index = exam.current_index, answers = exam.answers,
      result = jsonb_build_object('total', total, 'correct', correct, 'score', round(100.0 * correct / total), 'details', details)
      where id = exam.id returning * into exam;
  elsif p_index is not null or p_question is not null then
    update public.mock_exams set current_index = exam.current_index, answers = exam.answers
      where id = exam.id returning * into exam;
  end if;
  return private.cloud_mock_payload(exam);
end;
$$;

revoke all on function public.cloud_start_mock_exam(integer,integer),
  public.cloud_mock_exam(text,integer,text,text,boolean) from public, anon;
grant execute on function public.cloud_start_mock_exam(integer,integer),
  public.cloud_mock_exam(text,integer,text,text,boolean) to authenticated;

commit;
