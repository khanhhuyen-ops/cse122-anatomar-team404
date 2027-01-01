begin;

create function private.review_has_model(p_resources jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements(
      case when jsonb_typeof(p_resources)='array' then p_resources else '[]'::jsonb end
    ) r
    where r->>'kind' = 'model' or r ? 'partFiles'
      or r->>'kind' = 'animation' and r->>'url' ~* '\.glb([?#]|$)'
  );
$$;

create or replace function private.admin_published_catalog()
returns table (id text, version_id text, version_number int, kind text, system_id text, title text, has_model boolean)
language sql stable set search_path = '' as $$
  select m.id, v.id, v.version_number, m.kind, v.system_id, v.title, private.review_has_model(v.resources)
  from private.teacher_materials m join public.content_versions v
    on v.id=m.published_version_id and v.content_id=m.id and v.content_type=m.kind
  where v.state='published' and m.archived_at is null and not private.is_managed_classroom_id(m.id);
$$;

create function public.cloud_admin_review_history(p_system text, p_kind text, p_decision text, p_offset integer)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xem lịch sử duyệt học liệu.' using errcode = '42501';
  end if;
  if p_kind not in ('organ','visual','quiz','flash','model') or
    p_decision not in ('published','rejected','withdrawn') or p_offset is null or p_offset < 0 then
    raise exception 'Bộ lọc lịch sử duyệt không hợp lệ.' using errcode = 'PT422';
  end if;
  return query
    select jsonb_build_object('id', r.id, 'title', v.title, 'version_number', v.version_number,
      'content_type', r.content_type, 'status', r.status, 'review_reason', r.review_reason,
      'actor', p.name, 'decided_at', coalesce(r.decided_at,r.updated_at))
    from public.moderation_requests r
    join public.content_versions v on v.id=r.version_id
    left join public.profiles p on p.id=coalesce(r.reviewed_by,r.submitted_by)
    where r.status <> 'pending' and (p_decision is null or r.status=p_decision)
      and (p_system is null or v.system_id=p_system)
      and (p_kind is null or v.content_type=p_kind or p_kind='model' and private.review_has_model(v.resources))
    order by coalesce(r.decided_at,r.updated_at) desc, r.id
    limit 31 offset p_offset;
end;
$$;

create function public.cloud_admin_review_context(p_request text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  review public.moderation_requests%rowtype;
  versions jsonb;
  pinned jsonb;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xem đối chiếu phiên bản.' using errcode = '42501';
  end if;
  select * into review from public.moderation_requests where id=p_request;
  if not found then
    raise exception 'Không tìm thấy yêu cầu duyệt.' using errcode = 'PT404';
  end if;
  select jsonb_agg(to_jsonb(v) || jsonb_build_object('system_name', s.name_vi, 'organ_name', o.name_vi,
    'class_names', array(select coalesce(c.name, ref.id) from unnest(v.class_ids) with ordinality ref(id, pos)
      left join public.classes c on c.id=ref.id order by ref.pos)))
    into versions
    from public.content_versions v
    left join public.body_systems s on s.id=v.system_id
    left join public.organs o on o.id=v.organ_id
    where v.id in (review.version_id,review.compared_version_id)
      and v.content_type=review.content_type and v.content_id=review.content_id;
  select jsonb_agg(jsonb_build_object('title', a.title, 'class_name', c.name) order by a.title,c.name,a.id)
    into pinned
    from public.assignments a join public.classes c on a.class_id=c.id
    where a.status='assigned' and c.status='open' and exists (
      select 1 from public.assignment_items i
      join public.content_versions v on v.id=i.version_id
      where i.assignment_id=a.id and v.id=review.compared_version_id
        and v.content_type=review.content_type and v.content_id=review.content_id
    );
  return jsonb_build_object('review', jsonb_build_object('id',review.id,'version_id',review.version_id,
    'compared_version_id',review.compared_version_id,'status',review.status,'review_reason',review.review_reason),
    'versions',coalesce(versions,'[]'::jsonb),'pinned',coalesce(pinned,'[]'::jsonb));
end;
$$;

create or replace function public.cloud_admin_published_coverage(p_system text, p_kind text)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xem độ phủ học liệu.' using errcode = '42501';
  end if;
  if p_kind not in ('organ','visual','quiz','flash','model') or (p_system is not null and not exists (
    select 1 from public.body_systems where id=p_system
  )) then
    raise exception 'Không tìm thấy hệ hoặc loại học liệu.' using errcode = 'PT404';
  end if;
  return query select to_jsonb(v) from private.admin_published_catalog() c
    join public.content_versions v on v.id=c.version_id
    where (p_system is null or c.system_id=p_system)
      and (p_kind is null or c.kind=p_kind or p_kind='model' and c.has_model)
    order by v.title,v.id;
end;
$$;

revoke all on function private.review_has_model(jsonb), public.cloud_admin_review_history(text,text,text,integer),
  public.cloud_admin_review_context(text) from public, anon, authenticated;
grant execute on function public.cloud_admin_review_history(text,text,text,integer),
  public.cloud_admin_review_context(text) to authenticated;

notify pgrst, 'reload schema';
commit;
