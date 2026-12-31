begin;

create policy cloud_assigned_quiz_rpc on public.quiz_attempts as restrictive for all to anon, authenticated
  using (id not like 'quiz.assigned.%') with check (id not like 'quiz.assigned.%');
create unique index cloud_assigned_quiz_open on public.quiz_attempts (student_id, assignment_id, item_id)
  where id like 'quiz.assigned.%' and status = 'open';

create policy cloud_assigned_flash_rpc on public.flashcard_reviews as restrictive for all to anon, authenticated
  using (id not like 'flash.assigned.%') with check (id not like 'flash.assigned.%');

create function private.cloud_assigned_questions(selected public.assignment_items)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_agg(case when jsonb_typeof(q.item->'options'->0) = 'string' then jsonb_build_object(
    'id', q.item->'id', 'kind', 'choice', 'promptVi', q.item->'prompt', 'correctOptionId', q.item->>'correctIndex',
    'options', (select jsonb_agg(jsonb_build_object('id', (o.position - 1)::text, 'label', o.item #>> '{}') order by o.position)
      from jsonb_array_elements(q.item->'options') with ordinality o(item,position))
  ) else q.item end order by q.position)
  from public.content_versions v cross join lateral jsonb_array_elements(v.questions) with ordinality q(item,position)
  where v.id = selected.version_id and v.content_type = 'quiz' and v.content_id = selected.content_id
    and v.state in ('published','superseded','archived');
$$;

create function public.cloud_open_assigned_quiz(p_attempt text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  a public.quiz_attempts%rowtype;
  material public.assignment_items%rowtype;
begin
  select * into a from public.quiz_attempts where id = p_attempt and id like 'quiz.assigned.%'
    and student_id = private.current_profile_id();
  if not found then raise exception 'Không tìm thấy lượt làm nhiệm vụ của bạn.' using errcode = 'PT404'; end if;
  if a.status = 'submitted' then return jsonb_build_object('id', a.id, 'assignmentId', a.assignment_id, 'submitted', true); end if;
  material := private.cloud_student_assignment_item(a.assignment_id, a.item_id, false);
  return jsonb_build_object('id', a.id, 'assignmentId', a.assignment_id, 'title', a.title, 'systemId', a.system_id,
    'index', a.current_index, 'answers', a.answers, 'questions', private.quiz_safe_questions(
      private.ordered_quiz_questions(private.cloud_assigned_questions(material), a.question_order, a.option_orders)));
end;
$$;

create function public.cloud_start_assigned_quiz(p_assignment text, p_item text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  material public.assignment_items%rowtype;
  questions jsonb;
  ordered jsonb;
  choices jsonb;
  attempt_id text;
begin
  material := private.cloud_student_assignment_item(p_assignment, p_item, false);
  perform pg_advisory_xact_lock(71172, hashtext(concat(private.current_profile_id(), '|', p_assignment, '|', p_item)));
  select r.id into attempt_id from public.quiz_attempts r where r.assignment_id = p_assignment and r.item_id = p_item
    and r.student_id = private.current_profile_id() and r.status = 'submitted'
    order by r.submitted_at desc, r.id limit 1;
  if found then return jsonb_build_object('id', attempt_id, 'assignmentId', p_assignment, 'submitted', true); end if;
  material := private.cloud_student_assignment_item(p_assignment, p_item, true);
  questions := private.cloud_assigned_questions(material);
  if material.item_type <> 'quiz' or coalesce(jsonb_array_length(questions), 0) = 0 then
    raise exception 'Không tìm thấy bộ trắc nghiệm được giao.' using errcode = 'PT404';
  end if;
  select jsonb_agg(q.item->'id' order by case when material.shuffle_questions then random() else q.position end),
    jsonb_object_agg(q.item->>'id', (select jsonb_agg(o.item->'id' order by case when material.shuffle_options
      then random() else o.position end) from jsonb_array_elements(q.item->'options') with ordinality o(item,position)))
    into ordered, choices from jsonb_array_elements(questions) with ordinality q(item,position);
  insert into public.quiz_attempts as a (id, student_id, quiz_id, version_id, assignment_id, item_id, title, system_id,
    question_order, option_orders)
  values ('quiz.assigned.' || gen_random_uuid()::text, private.current_profile_id(), material.content_id, material.version_id,
    p_assignment, p_item, material.title, material.system_id, ordered, choices)
  on conflict (student_id, assignment_id, item_id) where id like 'quiz.assigned.%' and status = 'open'
    do update set question_order = coalesce(a.question_order, excluded.question_order)
  returning a.id into attempt_id;
  perform private.record_cloud_assignment_progress(material, false);
  return public.cloud_open_assigned_quiz(attempt_id);
end;
$$;

create function public.cloud_save_assigned_quiz_progress(p_attempt text, p_index int, p_choice text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  a public.quiz_attempts%rowtype;
  material public.assignment_items%rowtype;
  questions jsonb;
  question jsonb;
begin
  select * into a from public.quiz_attempts where id = p_attempt and id like 'quiz.assigned.%'
    and student_id = private.current_profile_id() for update;
  if not found then raise exception 'Không tìm thấy lượt làm nhiệm vụ của bạn.' using errcode = 'PT404'; end if;
  if a.status = 'submitted' then raise exception 'Bài đã được nộp.' using errcode = 'PT409'; end if;
  material := private.cloud_student_assignment_item(a.assignment_id, a.item_id, true);
  questions := private.ordered_quiz_questions(private.cloud_assigned_questions(material), a.question_order, a.option_orders);
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(questions) then
    raise exception 'Vị trí câu hỏi không hợp lệ.' using errcode = 'PT422';
  end if;
  question := questions->p_index;
  if p_choice is not null and not exists (select 1 from jsonb_array_elements(question->'options') o where o->>'id' = p_choice) then
    raise exception 'Lựa chọn không thuộc câu hỏi.' using errcode = 'PT422';
  end if;
  update public.quiz_attempts r set current_index = p_index, answers = case when p_choice is null then r.answers
    else r.answers || jsonb_build_object(question->>'id', p_choice) end where r.id = a.id returning * into a;
  return jsonb_build_object('index', a.current_index, 'answers', a.answers);
end;
$$;

create function public.cloud_assigned_quiz_result(p_attempt text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare a public.quiz_attempts%rowtype;
begin
  select * into a from public.quiz_attempts where id = p_attempt and assignment_id is not null and item_id is not null and status = 'submitted'
    and student_id = private.current_profile_id();
  if not found then raise exception 'Không tìm thấy kết quả của bạn.' using errcode = 'PT404'; end if;
  return a.result || jsonb_build_object('id', a.id, 'assignmentId', a.assignment_id, 'title', a.title, 'systemId', a.system_id);
end;
$$;

create function public.cloud_finish_assigned_quiz(p_attempt text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  a public.quiz_attempts%rowtype;
  material public.assignment_items%rowtype;
  questions jsonb;
  grade jsonb;
begin
  select * into a from public.quiz_attempts where id = p_attempt and id like 'quiz.assigned.%'
    and student_id = private.current_profile_id() for update;
  if not found then raise exception 'Không tìm thấy lượt làm nhiệm vụ của bạn.' using errcode = 'PT404'; end if;
  if a.status = 'submitted' then return public.cloud_assigned_quiz_result(a.id); end if;
  material := private.cloud_student_assignment_item(a.assignment_id, a.item_id, true);
  questions := private.ordered_quiz_questions(private.cloud_assigned_questions(material), a.question_order, a.option_orders);
  if not coalesce(jsonb_array_length(questions) > 0, false) or exists (
    select 1 from jsonb_array_elements(questions) q where a.answers->>(q->>'id') is null
  ) then raise exception 'Trả lời đủ câu hỏi trước khi nộp.' using errcode = 'PT422'; end if;
  select jsonb_build_object('total', count(*), 'correct', count(*) filter (where a.answers->>(q.item->>'id') = q.item->>'correctOptionId'),
    'score', round(100.0 * count(*) filter (where a.answers->>(q.item->>'id') = q.item->>'correctOptionId') / count(*))::int,
    'details', jsonb_agg(jsonb_build_object('question', private.quiz_safe_questions(jsonb_build_array(q.item))->0,
      'selected', a.answers->(q.item->>'id'), 'correct', q.item->'correctOptionId', 'explanation', q.item->'explanationVi') order by q.position))
    into grade from jsonb_array_elements(questions) with ordinality q(item,position);
  update public.quiz_attempts set status = 'submitted', submitted_at = clock_timestamp(), result = grade where id = a.id;
  perform private.record_cloud_assignment_progress(material, (grade->>'score')::int >= coalesce(material.minimum_score, 0));
  return public.cloud_assigned_quiz_result(a.id);
end;
$$;

create function private.cloud_assigned_deck(i public.assignment_items)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', i.content_id, 'itemId', i.id, 'assignmentId', i.assignment_id, 'version', i.version_id,
    'title', i.title, 'cards', v.cards, 'ratings', coalesce(r.ratings, '{}'::jsonb), 'ratedAt', coalesce(r.rated_at, '{}'::jsonb))
  from public.content_versions v left join public.flashcard_reviews r on r.id = 'flash.assigned.' || i.id || '.' || private.current_profile_id()
  where v.id = i.version_id and v.content_id = i.content_id and v.content_type = 'flash'
    and v.state in ('published','superseded','archived');
$$;

create function public.cloud_open_assigned_deck(p_assignment text, p_item text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  material public.assignment_items%rowtype := private.cloud_student_assignment_item(p_assignment, p_item, false);
  deck jsonb := private.cloud_assigned_deck(material);
begin
  if material.item_type <> 'flash' or deck is null then raise exception 'Không tìm thấy bộ thẻ được giao.' using errcode = 'PT404'; end if;
  return deck;
end;
$$;

create function public.cloud_rate_assigned_card(p_assignment text, p_item text, p_card text, p_known boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  material public.assignment_items%rowtype := private.cloud_student_assignment_item(p_assignment, p_item, true);
  deck jsonb := private.cloud_assigned_deck(material);
  ids text[];
  stored public.flashcard_reviews%rowtype;
begin
  if material.item_type <> 'flash' or deck is null then raise exception 'Không tìm thấy bộ thẻ được giao.' using errcode = 'PT404'; end if;
  select array_agg(item->>'id') into ids from jsonb_array_elements(deck->'cards') item;
  if p_known is null or not coalesce(p_card = any(ids), false) then raise exception 'Thẻ không thuộc bộ đã giao.' using errcode = 'PT422'; end if;
  insert into public.flashcard_reviews as r (id, student_id, group_id, version_id, assignment_id, item_id, title, system_id,
    status, card_ids, ratings, rated_at)
  values ('flash.assigned.' || p_item || '.' || actor, actor, material.content_id, material.version_id, p_assignment, p_item,
    material.title, material.system_id, case when cardinality(ids) = 1 then 'completed' else 'open' end,
    ids, jsonb_build_object(p_card, p_known), jsonb_build_object(p_card, clock_timestamp()))
  on conflict (id) do update set ratings = r.ratings || excluded.ratings, rated_at = r.rated_at || excluded.rated_at,
    status = case when r.card_ids <@ array(select jsonb_object_keys(r.ratings || excluded.ratings)) then 'completed' else 'open' end
  returning * into stored;
  perform private.record_cloud_assignment_progress(material, stored.status = 'completed');
  return jsonb_build_object('ratings', stored.ratings, 'ratedAt', stored.rated_at);
end;
$$;

create or replace function private.cloud_assignment_progress(p_assignment public.assignments, p_student text)
returns jsonb language sql stable set search_path = ''
as $$
  with stats as (
    select count(*) filter (where progress.completed_at is not null) done, count(*) total, max(progress.completed_at) last_done,
      coalesce(jsonb_agg(jsonb_build_object('itemId', i.id, 'openedAt', progress.opened_at, 'completedAt', progress.completed_at,
        'attemptId', grade.id, 'score', grade.result->'correct', 'total', grade.result->'total'))
        filter (where progress.id is not null or grade.id is not null), '[]'::jsonb) as rows
    from public.assignment_items i left join public.assignment_progress progress on progress.item_id = i.id
      and progress.assignment_id = i.assignment_id and progress.student_id = p_student
    left join lateral (select r.id, r.result from public.quiz_attempts r where r.assignment_id = i.assignment_id
      and r.item_id = i.id and r.student_id = p_student and r.status = 'submitted'
      order by r.submitted_at desc, r.id limit 1) grade on true
    where i.assignment_id = p_assignment.id
  ) select jsonb_build_object('rows', rows, 'completed', done, 'total', total,
      'status', case when total > 0 and done = total then 'complete' when rows <> '[]'::jsonb then 'started' else 'new' end,
      'late', case when total > 0 and done = total then last_done > p_assignment.due_at else now() > p_assignment.due_at end)
    from stats;
$$;

revoke all on function private.cloud_assigned_questions(public.assignment_items), private.cloud_assigned_deck(public.assignment_items)
  from public, anon, authenticated;
revoke all on function public.cloud_open_assigned_quiz(text), public.cloud_start_assigned_quiz(text,text),
  public.cloud_save_assigned_quiz_progress(text,int,text), public.cloud_assigned_quiz_result(text), public.cloud_finish_assigned_quiz(text),
  public.cloud_open_assigned_deck(text,text), public.cloud_rate_assigned_card(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.cloud_open_assigned_quiz(text), public.cloud_start_assigned_quiz(text,text),
  public.cloud_save_assigned_quiz_progress(text,int,text), public.cloud_assigned_quiz_result(text), public.cloud_finish_assigned_quiz(text),
  public.cloud_open_assigned_deck(text,text), public.cloud_rate_assigned_card(text,text,text,boolean) to authenticated;

commit;
