-- Reuse the private response builder when reading an already submitted exam.
create or replace function public.cloud_mock_exam(p_id text default null, p_index integer default null,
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
  if exam.status = 'submitted' then return private.cloud_mock_payload(exam); end if;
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
