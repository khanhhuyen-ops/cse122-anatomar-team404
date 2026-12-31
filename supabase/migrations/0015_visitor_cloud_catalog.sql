begin;

-- The textbook is retained locally. Remove the old Cloud entry from browser roles.
update public.resources set status = 'archived', revision = revision + 1
where id = '0e26a8c9-51f0-4656-af33-2aea59d05032' and status <> 'archived';
create policy resources_exclude_local_textbook on public.resources as restrictive
  for select to anon, authenticated using (id <> '0e26a8c9-51f0-4656-af33-2aea59d05032');
grant select (id, public_use_allowed, status) on public.organ_models to service_role;

alter table public.topic_suggestions add column public_tracking_code text unique;
revoke insert on public.topic_suggestions from anon;
drop policy if exists topic_suggestions_insert on public.topic_suggestions;
create policy topic_suggestions_insert on public.topic_suggestions for insert to authenticated
  with check (requester_id = private.current_profile_id() and source = 'student'
    and status = 'pending' and public_tracking_code is null);

create function public.submit_visitor_suggestion(
  p_topic text, p_system text, p_organ text, p_kind text, p_name text, p_note text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  name text := btrim(coalesce(p_name, ''));
  note_text text := btrim(coalesce(p_note, ''));
  suggestion_id text := 'visitor.' || gen_random_uuid()::text;
  code text := upper(replace(gen_random_uuid()::text, '-', ''));
begin
  if p_topic is null or p_topic not in ('system', 'organ')
     or p_kind is null or p_kind not in ('theory','model','animation','svg','image','pdf','video')
     or char_length(name) not between 2 and 120 or char_length(note_text) not between 10 and 1200 then
    raise exception 'Kiểm tra chủ đề, loại học liệu và lý do đề xuất.' using errcode = 'PT422';
  end if;
  if not exists (select 1 from public.body_systems s join public.public_settings prefs
    on prefs.id = 'default' and s.id = any(prefs.featured_system_ids)
    where s.id = p_system and s.is_public and s.archived_at is null) then
    raise exception 'Chọn một hệ cơ quan đang được công khai.' using errcode = 'PT422';
  end if;
  if p_topic = 'organ' and not exists (select 1 from public.organs
    where id = p_organ and (p_system = system_id or p_system = any(system_ids))) then
    raise exception 'Chọn cơ quan thuộc hệ đã chọn.' using errcode = 'PT422';
  end if;

  perform pg_advisory_xact_lock(1501515);
  if (select count(*) from public.topic_suggestions
      where public_tracking_code is not null and created_at > now() - interval '1 hour') >= 80 then
    raise exception 'Đã nhận nhiều đề xuất. Hãy thử lại sau.' using errcode = 'PT429';
  end if;
  insert into public.topic_suggestions
    (id, source, topic_type, kind, system_id, organ_id, requested_name, note, public_tracking_code)
  values (suggestion_id, 'visitor', p_topic, p_kind, p_system,
    case when p_topic = 'organ' then p_organ end, name, note_text, code);
  return jsonb_build_object('id', suggestion_id, 'trackingCode', code, 'status', 'pending');
end;
$$;

create function public.lookup_visitor_suggestion(p_code text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
  code text := upper(btrim(coalesce(p_code, '')));
begin
  if code !~ '^[0-9A-F]{32}$' then
    raise exception 'Nhập đúng mã tra cứu 32 ký tự.' using errcode = 'PT422';
  end if;
  select jsonb_build_object(
     'requestedName', requested_name, 'status', status,
     'responseVi', coalesce(response_vi, ''), 'createdAt', created_at
  ) into result from public.topic_suggestions where public_tracking_code = code and source = 'visitor';
  if result is null then raise exception 'Không tìm thấy đề xuất.' using errcode = 'PT404'; end if;
  return result;
end;
$$;

revoke all on function public.submit_visitor_suggestion(text,text,text,text,text,text),
  public.lookup_visitor_suggestion(text) from public, anon, authenticated, service_role;
grant execute on function public.submit_visitor_suggestion(text,text,text,text,text,text),
  public.lookup_visitor_suggestion(text) to anon, authenticated;

commit;
