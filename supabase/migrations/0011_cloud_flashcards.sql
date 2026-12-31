begin;

create unique index cloud_flashcard_review_version on public.flashcard_reviews (student_id, group_id, version_id)
  where id like 'cloudflash.%';

create policy cloud_flashcard_review_rpc on public.flashcard_reviews as restrictive for all to anon, authenticated
  using (id not like 'cloudflash.%');

create function public.cloud_flashcards()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  actor_role text := private.current_user_role();
begin
  if actor_role = 'student' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'version', v.id, 'title', v.title, 'system', s.name_vi,
        'cards', (
          select jsonb_agg(jsonb_build_object(
            'id', card->>'id', 'front', card->>'front', 'back', card->>'back', 'organId', card->>'organId',
            'source', card->'reference'->>'label'
          ) order by position)
          from jsonb_array_elements(v.cards) with ordinality as items(card, position)
        ),
        'ratings', coalesce(r.ratings, '{}'::jsonb),
        'ratedAt', coalesce(r.rated_at, '{}'::jsonb)
      ) order by v.title, g.id)
      from public.flashcard_groups g
      join public.content_versions v on v.id = g.published_version_id and v.content_id = g.id
      left join public.body_systems s on s.id = v.system_id
      left join public.flashcard_reviews r on r.student_id = actor and r.group_id = g.id and r.version_id = v.id
        and r.id like 'cloudflash.%'
      where g.archived_at is null and v.state = 'published' and v.content_type = 'flash'
        and jsonb_typeof(v.cards) = 'array' and private.can_view_scoped_content(v.visibility, v.class_ids)
    ), '[]'::jsonb);
  elsif actor_role = 'teacher' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'version', v.id, 'title', v.title, 'systemId', v.system_id,
        'state', v.state, 'cards', v.cards, 'reviewReason', review.review_reason
      ) order by v.updated_at desc, g.id)
      from public.flashcard_groups g
      join lateral (
        select * from public.content_versions v where v.content_id = g.id and v.content_type = 'flash'
        order by v.version_number desc limit 1
      ) v on true
      left join lateral (
        select review_reason from public.moderation_requests
        where version_id = v.id and status = 'rejected' order by decided_at desc limit 1
      ) review on true
      where g.owner_id = actor and g.archived_at is null
    ), '[]'::jsonb);
  end if;
  raise exception 'Trang thẻ cần tài khoản sinh viên hoặc giảng viên.' using errcode = '42501';
end;
$$;

create function public.cloud_rate_flashcard(p_group text, p_version text, p_card text, p_known boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  entry public.content_versions%rowtype;
  card_list text[];
  saved public.flashcard_reviews%rowtype;
  stamp timestamptz := clock_timestamp();
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được đánh giá thẻ.' using errcode = '42501';
  end if;
  if p_known is null or p_card is null then
    raise exception 'Đánh giá thẻ không hợp lệ.' using errcode = 'PT422';
  end if;
  perform 1 from public.flashcard_groups where id = p_group and published_version_id = p_version
    and archived_at is null for share;
  if not found then
    raise exception 'Bộ thẻ đã thay đổi hoặc bạn không có quyền xem.' using errcode = 'PT404';
  end if;
  select v.* into entry from public.content_versions v join public.flashcard_groups g
    on g.id = v.content_id and g.published_version_id = v.id and g.archived_at is null
    where g.id = p_group and v.id = p_version and v.content_type = 'flash' and v.state = 'published'
      and jsonb_typeof(v.cards) = 'array' and private.can_view_scoped_content(v.visibility, v.class_ids)
    for share of v;
  if not found then
    raise exception 'Bộ thẻ đã thay đổi hoặc bạn không có quyền xem.' using errcode = 'PT404';
  end if;
  select array_agg(card->>'id' order by position) into card_list
    from jsonb_array_elements(entry.cards) with ordinality as items(card, position);
  if not coalesce(p_card = any(card_list), false) then
    raise exception 'Thẻ không thuộc phiên bản này.' using errcode = 'PT422';
  end if;
  insert into public.flashcard_reviews as review (
    id, student_id, group_id, version_id, title, system_id, status, card_ids, ratings, rated_at
  ) values (
    'cloudflash.' || gen_random_uuid()::text, actor, p_group, p_version, entry.title, entry.system_id,
    case when cardinality(card_list) = 1 then 'completed' else 'open' end,
    card_list, jsonb_build_object(p_card, p_known), jsonb_build_object(p_card, stamp)
  )
  on conflict (student_id, group_id, version_id) where id like 'cloudflash.%' do update set
    ratings = review.ratings || excluded.ratings,
    rated_at = review.rated_at || excluded.rated_at,
    status = case when review.card_ids <@ array(select jsonb_object_keys(review.ratings || excluded.ratings))
      then 'completed' else 'open' end
  returning * into saved;
  return jsonb_build_object('ratings', saved.ratings, 'ratedAt', saved.rated_at);
end;
$$;

create function public.cloud_save_flashcards(
  p_group text, p_latest_version text, p_title text, p_system text, p_cards jsonb, p_submit boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  group_id text := coalesce(p_group, 'flash.cloud.' || gen_random_uuid()::text);
  latest public.content_versions%rowtype;
  version_id text;
  entry jsonb;
  normalized jsonb := '[]'::jsonb;
  front text;
  back text;
  title text := btrim(coalesce(p_title, ''));
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên được soạn thẻ.' using errcode = '42501';
  end if;
  if char_length(title) not between 2 and 160 or p_submit is null or
    (p_system is not null and not exists (select 1 from public.body_systems where id = p_system))
    or jsonb_typeof(p_cards) is distinct from 'array' then
    raise exception 'Tên bộ thẻ, hệ hoặc danh sách thẻ không hợp lệ.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(p_cards) not between 1 and 100 then
    raise exception 'Cần từ 1 đến 100 thẻ.' using errcode = 'PT422';
  end if;
  for entry in select value from jsonb_array_elements(p_cards) loop
    front := btrim(coalesce(entry->>'front', ''));
    back := btrim(coalesce(entry->>'back', ''));
    if char_length(front) not between 1 and 400 or char_length(back) not between 1 and 1000 then
      raise exception 'Mặt trước từ 1–400 ký tự, mặt sau từ 1–1000 ký tự.' using errcode = 'PT422';
    end if;
    normalized := normalized || jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text, 'front', front, 'back', back
    ));
  end loop;

  if p_group is null then
    insert into public.flashcard_groups (id, owner_id) values (group_id, actor);
  else
    -- Use the same lock order as the admin review transaction.
    perform pg_advisory_xact_lock(hashtextextended('flash:' || group_id, 233));
    perform 1 from public.flashcard_groups
      where id = group_id and owner_id = actor and archived_at is null for update;
    if not found then raise exception 'Không tìm thấy bộ thẻ của bạn.' using errcode = 'PT404'; end if;
    select * into latest from public.content_versions where content_id = group_id and content_type = 'flash'
      order by version_number desc limit 1 for update;
    if latest.id is distinct from p_latest_version or latest.state = 'pending' then
      raise exception 'Phiên bản đã thay đổi hoặc đang chờ duyệt.' using errcode = 'PT409';
    end if;
  end if;
  if latest.state = 'draft' then
    update public.content_versions set title = btrim(p_title), system_id = p_system, cards = normalized,
      state = case when p_submit then 'pending' else 'draft' end where id = latest.id
    returning id into version_id;
  else
    insert into public.content_versions (id, content_id, content_type, version_number, state, visibility, system_id, title, cards)
    values ('flash.version.' || gen_random_uuid()::text, group_id, 'flash', coalesce(latest.version_number, 0) + 1,
      case when p_submit then 'pending' else 'draft' end, 'students', p_system, btrim(p_title), normalized)
    returning id into version_id;
  end if;
  if p_submit then
    insert into public.moderation_requests (id, content_id, content_type, version_id, compared_version_id, submitted_by)
    select 'flash.review.' || gen_random_uuid()::text, group_id, 'flash', version_id, g.published_version_id, actor
      from public.flashcard_groups g where g.id = group_id;
  end if;
  return group_id;
end;
$$;

revoke all on function public.cloud_flashcards(), public.cloud_rate_flashcard(text, text, text, boolean),
  public.cloud_save_flashcards(text, text, text, text, jsonb, boolean) from public, anon, authenticated, service_role;
grant execute on function public.cloud_flashcards(), public.cloud_rate_flashcard(text, text, text, boolean),
  public.cloud_save_flashcards(text, text, text, text, jsonb, boolean) to authenticated;

commit;
