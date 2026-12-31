-- Reuse the private response builder for fresh and resumed exams.
create or replace function public.cloud_start_mock_exam(p_count integer, p_minutes integer)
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
  if found then return private.cloud_mock_payload(exam); end if;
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
  return private.cloud_mock_payload(exam);
end;
$$;
