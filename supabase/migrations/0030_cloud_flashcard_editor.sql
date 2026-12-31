begin;

create or replace function public.cloud_save_flashcards(
  p_group text, p_latest_version text, p_title text, p_system text, p_cards jsonb, p_submit boolean
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  group_id text := coalesce(p_group, 'flash.cloud.' || gen_random_uuid()::text);
  latest public.content_versions%rowtype;
  version_id text;
  entry jsonb;
  previous_card jsonb;
  normalized jsonb := '[]'::jsonb;
  card_id text;
  organ_id text;
  front text;
  back text;
  title text := btrim(coalesce(p_title, ''));
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được soạn thẻ.' using errcode = '42501';
  end if;
  if length(title) not between 2 and 160 or p_submit is null or
    (p_system is not null and not exists (select 1 from public.body_systems s where s.id = p_system and s.archived_at is null))
    or jsonb_typeof(p_cards) is distinct from 'array' then
    raise exception 'Tên bộ thẻ, hệ hoặc danh sách thẻ không hợp lệ.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(p_cards) not between 1 and 100 then
    raise exception 'Cần từ 1 đến 100 thẻ.' using errcode = 'PT422';
  end if;

  if p_group is null then
    insert into public.flashcard_groups (id, owner_id) values (group_id, actor);
  else
    perform pg_advisory_xact_lock(hashtextextended('flash:' || group_id, 233));
    perform 1 from public.flashcard_groups where id = group_id and owner_id = actor and archived_at is null for update;
    if not found then raise exception 'Không tìm thấy bộ thẻ của bạn.' using errcode = 'PT404'; end if;
    select * into latest from public.content_versions where content_id = group_id and content_type = 'flash'
      order by version_number desc limit 1 for update;
    if latest.id is distinct from p_latest_version or latest.state = 'pending' then
      raise exception 'Phiên bản đã thay đổi hoặc đang chờ duyệt.' using errcode = 'PT409';
    end if;
  end if;

  for entry in select value from jsonb_array_elements(p_cards) loop
    front := btrim(coalesce(entry->>'front', ''));
    back := btrim(coalesce(entry->>'back', ''));
    card_id := coalesce(nullif(entry->>'id',''), gen_random_uuid()::text);
    organ_id := nullif(entry->>'organId','');
    if length(front) not between 1 and 400 or length(back) not between 1 and 1000 then
      raise exception 'Mặt trước từ 1–400 ký tự, mặt sau từ 1–1000 ký tự.' using errcode = 'PT422';
    end if;
    if card_id !~ '^[A-Za-z0-9_.:-]{1,120}$' or normalized @> jsonb_build_array(jsonb_build_object('id', card_id))
      or (organ_id is not null and not exists (select 1 from public.organs o where o.id = organ_id
        and (p_system is null or o.system_id = p_system or p_system = any(o.system_ids)))) then
      raise exception 'Mã thẻ bị trùng hoặc cơ quan không thuộc hệ của bộ thẻ.' using errcode = 'PT422';
    end if;
    select card into previous_card from jsonb_array_elements(latest.cards) card where card->>'id' = card_id;
    normalized := normalized || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'id', card_id, 'front', front, 'back', back, 'organId', organ_id, 'reference', previous_card->'reference'
    )));
  end loop;

  if latest.state = 'draft' then
    update public.content_versions set title = btrim(p_title), system_id = p_system, cards = normalized,
      state = case when p_submit then 'pending' else 'draft' end where id = latest.id
    returning id into version_id;
  else
    insert into public.content_versions (id,content_id,content_type,version_number,state,visibility,class_ids,system_id,title,cards)
    values ('flash.version.' || gen_random_uuid()::text,group_id,'flash',coalesce(latest.version_number,0)+1,
      case when p_submit then 'pending' else 'draft' end,coalesce(latest.visibility,'students'),coalesce(latest.class_ids,'{}'),
      p_system,btrim(p_title),normalized) returning id into version_id;
  end if;
  if p_submit then
    insert into public.moderation_requests (id,content_id,content_type,version_id,compared_version_id,submitted_by)
    select 'flash.review.' || gen_random_uuid()::text,group_id,'flash',version_id,g.published_version_id,actor
      from public.flashcard_groups g where g.id = group_id;
  end if;
  return group_id;
end;
$$;

commit;
