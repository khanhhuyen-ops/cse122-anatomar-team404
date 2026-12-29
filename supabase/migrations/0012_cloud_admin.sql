begin;

alter table public.body_systems add column is_public boolean not null default true;
alter table public.body_systems add column archived_at timestamptz;
alter table public.system_subdivisions add column archived_at timestamptz;

-- Keep member identity, role and activation outside browser table writes.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name) on public.profiles to authenticated;
grant select (id, email) on public.profiles to service_role;
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = private.current_profile_id()) with check (id = private.current_profile_id());


create function public.cloud_admin_update_profile(
  p_id text, p_name text, p_role text, p_active boolean, p_previous_update timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.profiles%rowtype;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được quản lý tài khoản.' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 100
    or p_role is null or p_role not in ('teacher', 'student') or p_active is null then
    raise exception 'Thông tin tài khoản không hợp lệ.' using errcode = 'PT422';
  end if;
  select * into target from public.profiles where id = p_id for update;
  if not found or target.role = 'admin' or target.auth_user_id is null then
    raise exception 'Tài khoản quản trị hoặc hồ sơ mẫu chỉ được xem.' using errcode = 'PT409';
  end if;
  if target.updated_at is distinct from p_previous_update then
    raise exception 'Hồ sơ vừa thay đổi. Hãy tải lại danh sách.' using errcode = 'PT409';
  end if;
  if target.role = 'teacher' and (p_role <> 'teacher' or not p_active)
    and exists (select 1 from public.classes where teacher_id = p_id and status = 'open') then
    raise exception 'Hãy bàn giao các lớp đang mở trước khi đổi quyền.' using errcode = 'PT409';
  end if;
  update public.profiles set name = btrim(p_name), role = p_role, is_active = p_active where id = p_id;
end;
$$;

create function public.cloud_admin_site_settings(
  p_systems text[], p_organs text[], p_assets text[], p_previous_update timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được lưu cấu hình công khai.' using errcode = '42501';
  end if;
  if p_systems is null or cardinality(p_systems) not between 1 and 50 or
     p_organs is null or cardinality(p_organs) > 50 or p_assets is null or cardinality(p_assets) > 50
     or exists (select 1 from unnest(p_systems) ids(id) where not exists
       (select 1 from public.body_systems where id = ids.id and is_public and archived_at is null))
     or exists (select 1 from unnest(p_organs) ids(id) where not exists
       (select 1 from public.organs where id = ids.id))
     or exists (select 1 from unnest(p_assets) ids(id) where not exists
       (select 1 from public.organ_models where id = ids.id and public_use_allowed and status = 'ready')) then
    raise exception 'Cấu hình chứa mục không sẵn sàng để công khai.' using errcode = 'PT422';
  end if;
  update public.public_settings
  set featured_system_ids = p_systems, featured_organ_ids = p_organs, featured_asset_ids = p_assets
  where id = 'default' and updated_at = p_previous_update;
  if not found then
    raise exception 'Cấu hình vừa thay đổi. Hãy tải lại trang.' using errcode = 'PT409';
  end if;
end;
$$;

create function public.cloud_admin_decide_review(p_kind text, p_id text, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  review public.moderation_requests%rowtype;
  version_row public.content_versions%rowtype;
  previous_version text;
  reason text := btrim(coalesce(p_note, ''));
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xét duyệt.' using errcode = '42501';
  end if;
  if p_approve is null or char_length(reason) > 1000 or (not p_approve and char_length(reason) < 5) then
    raise exception 'Ghi lý do từ chối từ 5 đến 1000 ký tự.' using errcode = 'PT422';
  end if;

  if p_kind = 'suggestion' then
    update public.topic_suggestions
      set status = case when p_approve then 'accepted' else 'rejected' end,
          response_vi = reason, reviewed_by = actor, decided_at = now()
      where id = p_id and status = 'pending' and assignee_id is null;
    if not found then raise exception 'Đề xuất đã thay đổi trạng thái.' using errcode = 'PT409'; end if;
    return;
  end if;
  if p_kind is distinct from 'content' then
    raise exception 'Loại yêu cầu không hợp lệ.' using errcode = 'PT422';
  end if;

  select * into review from public.moderation_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'Yêu cầu đã thay đổi trạng thái.' using errcode = 'PT409'; end if;
  perform pg_advisory_xact_lock(hashtextextended(review.content_type || ':' || review.content_id, 233));
  select * into version_row from public.content_versions
    where id = review.version_id and content_id = review.content_id
      and content_type = review.content_type and state = 'pending' for update;
  if not found then raise exception 'Phiên bản đã thay đổi trạng thái.' using errcode = 'PT409'; end if;

  if p_approve then
    case review.content_type
      when 'organ' then
        select published_version_id into previous_version from public.organ_lessons
          where id = review.content_id and archived_at is null for update;
        update public.organ_lessons set published_version_id = version_row.id
          where id = review.content_id and archived_at is null;
      when 'visual' then
        select published_version_id into previous_version from public.visual_lessons
          where id = review.content_id and archived_at is null for update;
        update public.visual_lessons set published_version_id = version_row.id
          where id = review.content_id and archived_at is null;
      when 'quiz' then
        select published_version_id into previous_version from public.quizzes
          where id = review.content_id and archived_at is null for update;
        update public.quizzes set published_version_id = version_row.id
          where id = review.content_id and archived_at is null;
      when 'flash' then
        select published_version_id into previous_version from public.flashcard_groups
          where id = review.content_id and archived_at is null for update;
        update public.flashcard_groups set published_version_id = version_row.id
          where id = review.content_id and archived_at is null;
    end case;
    if not found then raise exception 'Học liệu đã được lưu trữ.' using errcode = 'PT409'; end if;
    update public.content_versions set state = 'superseded'
      where id = previous_version and content_id = review.content_id and content_type = review.content_type
        and id <> version_row.id;
  end if;
  update public.content_versions set state = case when p_approve then 'published' else 'rejected' end
    where id = version_row.id;
  update public.moderation_requests set status = case when p_approve then 'published' else 'rejected' end,
    reviewed_by = actor, review_reason = reason, decided_at = now() where id = review.id;
end;
$$;

create function public.cloud_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xem số liệu hệ thống.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'accounts', (select count(*) from public.profiles where auth_user_id is not null and is_active),
    'systems', (select count(*) from public.body_systems where is_public and archived_at is null),
    'resources', (select count(*) from public.resources where storage_provider = 'r2' and status = 'published'),
    'reviews', (select count(*) from public.moderation_requests where status = 'pending'),
    'suggestions', (select count(*) from public.topic_suggestions where status = 'pending' and assignee_id is null)
  );
end;
$$;

revoke all on function public.cloud_admin_overview(), public.cloud_admin_update_profile(text, text, text, boolean, timestamptz),
  public.cloud_admin_site_settings(text[], text[], text[], timestamptz),
  public.cloud_admin_decide_review(text, text, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.cloud_admin_overview(), public.cloud_admin_update_profile(text, text, text, boolean, timestamptz),
  public.cloud_admin_site_settings(text[], text[], text[], timestamptz),
  public.cloud_admin_decide_review(text, text, boolean, text) to authenticated;

commit;
