begin;

create policy cloud_mock_exams_rpc_only on public.mock_exams as restrictive for all to anon, authenticated
  using (id not like 'exam.cloud.%') with check (id not like 'exam.cloud.%');

create function private.cloud_mock_exam_view(exam public.mock_exams)
returns jsonb
language sql volatile set search_path = ''
as $$
  select jsonb_build_object('id', exam.id, 'title', exam.title, 'systemIds', exam.system_ids, 'index', exam.current_index,
    'systemId', exam.system_ids[1], 'answers', exam.answers, 'expiresAt', exam.expires_at, 'serverNow', clock_timestamp(),
    'submitted', exam.status = 'submitted', 'autoSubmitted', exam.auto_submitted,
    'questions', private.quiz_safe_questions(exam.questions), 'result', exam.result);
$$;

create function public.cloud_finish_mock_exam(p_exam text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  exam public.mock_exams%rowtype;
  grade jsonb;
  submitted timestamptz;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được nộp bài thi thử.' using errcode = '42501';
  end if;
  select * into exam from public.mock_exams where id = p_exam and student_id = private.current_profile_id()
    and (id like 'exam.cloud.%' or id like 'mock.cloud.%') for update;
  if not found then raise exception 'Không tìm thấy bài thi thử của bạn.' using errcode = 'PT404'; end if;
  if exam.status = 'submitted' then return private.cloud_mock_exam_view(exam); end if;
  submitted := clock_timestamp();
  select jsonb_build_object('total', count(*),
    'correct', count(*) filter (where exam.answers->>(q.item->>'id') = q.item->>'correctOptionId'),
    'score', round(100.0 * count(*) filter (where exam.answers->>(q.item->>'id') = q.item->>'correctOptionId') / nullif(count(*), 0))::int,
    'elapsedSeconds', greatest(0, least(exam.duration_minutes * 60, extract(epoch from submitted - exam.started_at)::int)),
    'details', jsonb_agg(jsonb_build_object('question', private.quiz_safe_questions(jsonb_build_array(q.item))->0,
      'selected', exam.answers->(q.item->>'id'), 'correct', q.item->'correctOptionId', 'explanation', q.item->'explanationVi') order by q.position))
    into grade from jsonb_array_elements(exam.questions) with ordinality q(item, position);
  update public.mock_exams set status = 'submitted', submitted_at = submitted, auto_submitted = submitted >= exam.expires_at, result = grade
  where id = exam.id returning * into exam;
  return private.cloud_mock_exam_view(exam);
end;
$$;

create function public.cloud_open_mock_exam(p_exam text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare exam public.mock_exams%rowtype;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở bài thi thử.' using errcode = '42501';
  end if;
  select * into exam from public.mock_exams where id = p_exam and student_id = private.current_profile_id() and (id like 'exam.cloud.%' or id like 'mock.cloud.%');
  if not found then raise exception 'Không tìm thấy bài thi thử của bạn.' using errcode = 'PT404'; end if;
  if exam.status = 'open' and exam.expires_at <= clock_timestamp() then return public.cloud_finish_mock_exam(exam.id); end if;
  return private.cloud_mock_exam_view(exam);
end;
$$;

create function public.cloud_mock_exam_menu()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare actor text := private.current_profile_id();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được mở đề thi thử.' using errcode = '42501';
  end if;
  perform public.cloud_finish_mock_exam(e.id) from public.mock_exams e where e.student_id = actor
    and (e.id like 'exam.cloud.%' or e.id like 'mock.cloud.%') and e.status = 'open' and e.expires_at <= clock_timestamp();
  return jsonb_build_object('systems', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'nameVi', s.name_vi, 'count', totals.count) order by s.display_order, s.id)
    from public.body_systems s join lateral (
      select sum(jsonb_array_length(v.questions)) as count from private.quiz_bank_published() v
      where v.visibility in ('public', 'students') and v.system_id = s.id
    ) totals on totals.count > 0 and s.archived_at is null
  ), '[]'::jsonb), 'history', coalesce((
    select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'submitted', e.status = 'submitted',
      'expiresAt', e.expires_at, 'score', e.result->'score') order by e.started_at desc, e.id)
    from (select * from public.mock_exams where student_id = actor and (id like 'exam.cloud.%' or id like 'mock.cloud.%')
      order by started_at desc, id limit 30) e
  ), '[]'::jsonb));
end;
$$;

create function public.cloud_start_mock_exam(p_request uuid, p_systems text[], p_count int, p_minutes int)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  exam_id text := 'exam.cloud.' || p_request::text;
  exam public.mock_exams%rowtype;
  exam_questions jsonb;
  systems text[];
  names text[];
  start_time timestamptz := clock_timestamp();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được tạo đề thi thử.' using errcode = '42501';
  end if;
  if p_request is null or cardinality(coalesce(p_systems, '{}'::text[])) not between 1 and 20
    or not coalesce(p_count in (5,10,15,20) and p_minutes in (5,10,15,20,30), false) then
    raise exception 'Hãy chọn hệ cơ quan, số câu và thời gian hợp lệ.' using errcode = 'PT422';
  end if;
  select array_agg(s.id order by s.display_order, s.id), array_agg(s.name_vi order by s.display_order, s.id)
    into systems, names from public.body_systems s where s.id = any(p_systems) and s.archived_at is null;
  if systems is null or cardinality(systems) <> cardinality(p_systems) then
    raise exception 'Danh sách hệ cơ quan chưa hợp lệ.' using errcode = 'PT422';
  end if;
  perform pg_advisory_xact_lock(71171, hashtext(actor));
  if not exists (select 1 from public.mock_exams where id = exam_id) then
    select * into exam from public.mock_exams e where e.student_id = actor and e.status = 'open'
      and e.expires_at > clock_timestamp() and (e.id like 'exam.cloud.%' or e.id like 'mock.cloud.%')
      order by e.started_at desc, e.id limit 1;
    if found then return public.cloud_open_mock_exam(exam.id); end if;
    select jsonb_agg(chosen.item order by chosen.shuffle_order) into exam_questions from (
      select jsonb_set(q.item || jsonb_build_object('id', v.id || '/' || (q.item->>'id')), '{options}', (
        select jsonb_agg(o.item order by random()) from jsonb_array_elements(q.item->'options') o(item)
      )) as item, random() as shuffle_order
      from private.quiz_bank_published() v cross join lateral jsonb_array_elements(v.questions) q(item)
      where v.visibility in ('public','students') and v.system_id = any(systems) and q.item->>'id' is not null
        and exists (select 1 from jsonb_array_elements(q.item->'options') o(item) where o.item->>'id' = q.item->>'correctOptionId')
      order by shuffle_order limit p_count
    ) chosen;
    if exam_questions is null then raise exception 'Chưa có câu hỏi đã duyệt trong các hệ đã chọn.' using errcode = 'PT422'; end if;
    insert into public.mock_exams (id, student_id, title, system_ids, system_names, requested_count, duration_minutes,
      started_at, expires_at, questions)
    values (exam_id, actor, 'Thi thử tổng hợp · ' || array_to_string(names[1:2], ', ') ||
      case when cardinality(names) > 2 then ' +' || (cardinality(names) - 2) else '' end,
      systems, names, p_count, p_minutes, start_time, start_time + make_interval(mins => p_minutes), exam_questions)
    on conflict (id) do nothing;
  end if;
  select * into exam from public.mock_exams e where e.id = exam_id and e.student_id = actor and e.system_ids = systems
    and e.requested_count = p_count and e.duration_minutes = p_minutes;
  if not found then raise exception 'Yêu cầu tạo đề đã thay đổi. Vui lòng gửi lại.' using errcode = 'PT409'; end if;
  return public.cloud_open_mock_exam(exam.id);
end;
$$;

create function public.cloud_save_mock_progress(p_exam text, p_index int, p_choice text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  exam public.mock_exams%rowtype;
  question jsonb;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được làm bài thi thử.' using errcode = '42501';
  end if;
  select * into exam from public.mock_exams where id = p_exam and student_id = private.current_profile_id()
    and (id like 'exam.cloud.%' or id like 'mock.cloud.%') for update;
  if not found then raise exception 'Không tìm thấy bài thi thử của bạn.' using errcode = 'PT404'; end if;
  if exam.status = 'submitted' or exam.expires_at <= clock_timestamp() then return public.cloud_finish_mock_exam(exam.id); end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(exam.questions) then
    raise exception 'Vị trí câu hỏi không hợp lệ.' using errcode = 'PT422';
  end if;
  question := exam.questions->p_index;
  if p_choice is not null and not exists (select 1 from jsonb_array_elements(question->'options') o where o->>'id' = p_choice) then
    raise exception 'Lựa chọn không thuộc câu hỏi.' using errcode = 'PT422';
  end if;
  update public.mock_exams e set current_index = p_index, answers = case when p_choice is null then e.answers
    else e.answers || jsonb_build_object(question->>'id', p_choice) end where id = p_exam returning * into exam;
  return jsonb_build_object('index', p_index, 'answers', exam.answers);
end;
$$;

revoke all on function private.cloud_mock_exam_view(public.mock_exams) from public, anon, authenticated;
revoke all on function public.cloud_mock_exam_menu(), public.cloud_start_mock_exam(uuid,text[],int,int),
  public.cloud_open_mock_exam(text), public.cloud_save_mock_progress(text,int,text), public.cloud_finish_mock_exam(text)
  from public, anon, authenticated;
grant execute on function public.cloud_mock_exam_menu(), public.cloud_start_mock_exam(uuid,text[],int,int),
  public.cloud_open_mock_exam(text), public.cloud_save_mock_progress(text,int,text), public.cloud_finish_mock_exam(text) to authenticated;

commit;
