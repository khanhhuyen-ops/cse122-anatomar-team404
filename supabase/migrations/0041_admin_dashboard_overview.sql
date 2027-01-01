begin;

create function private.admin_published_catalog()
returns table (id text, version_id text, version_number int, kind text, system_id text, title text, has_model boolean)
language sql stable set search_path = '' as $$
  select m.id, v.id, v.version_number, m.kind, v.system_id, v.title, exists (
    select 1 from jsonb_array_elements(v.resources) r
    where r->>'kind' = 'model' or r ? 'partFiles'
  )
  from private.teacher_materials m join public.content_versions v
    on v.id = m.published_version_id and v.content_id = m.id and v.content_type = m.kind
  where v.state = 'published' and m.archived_at is null and not private.is_managed_classroom_id(m.id);
$$;

create function public.cloud_admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  base jsonb;
  payload jsonb;
begin
  -- The existing overview checks the active administrator profile.
  base := public.cloud_admin_overview();
  with work as (
    select 'content'::text as kind, r.id, coalesce(v.title,r.content_id) as title,
      r.status, p.name as sender, coalesce(r.decided_at,r.updated_at,r.created_at) as touched,
      r.created_at, r.review_reason as response
    from public.moderation_requests r join public.content_versions v on v.id=r.version_id
    left join public.profiles p on p.id=r.submitted_by
    union all
    select 'suggestion', s.id, s.requested_name, s.status,
      case when s.source='visitor' then 'Khách truy cập (ẩn danh)' else p.name end,
      coalesce(s.decided_at,s.updated_at,s.created_at), s.created_at, s.response_vi
    from public.topic_suggestions s left join public.profiles p on p.id=s.requester_id
    where s.status <> 'pending' or s.assignee_id is null
  ), inventory as (
    select r.id::text as id, r.title, r.resource_type as kind, true as editable,
      coalesce(nullif(r.source_url,''), nullif(m.source_url,'')) as source,
      coalesce(nullif(r.author,''),nullif(m.author,'')) as author,
      coalesce(nullif(r.license,''),nullif(m.license,'')) as license,
      coalesce(nullif(m.alt_text,''),nullif(r.description,'')) as description,
      case when nullif(r.file_url,'') is not null then true else false end as available,
      m.rights_status as rights
    from public.resources r left join public.organ_models m on m.id=r.legacy_model_id where r.status <> 'archived'
    union all
    select m.id, m.title, m.kind, false, nullif(m.source_url,''), nullif(m.author,''), nullif(m.license,''),
      nullif(m.alt_text,''), coalesce(nullif(m.path,''),nullif(m.r2_key,'')) is not null, m.rights_status
    from public.organ_models m where m.status <> 'archived'
      and not exists (select 1 from public.resources r where r.legacy_model_id=m.id and r.status <> 'archived')
  ), flagged as (
    select i.*, array_remove(array[
      case when not i.available then 'Tệp' end,
      case when nullif(btrim(i.source),'') is null then 'Nguồn' end,
      case when nullif(btrim(i.author),'') is null then 'Tác giả' end,
      case when nullif(btrim(i.license),'') is null then 'Giấy phép' end,
      case when nullif(btrim(i.description),'') is null then 'Mô tả' end
    ],null) as missing
    from inventory i
  ), coverage as (
    select s.id, s.name_vi as name, count(c.*) filter (where c.kind='organ') as organ,
      count(c.*) filter (where c.kind='visual') as visual, count(c.*) filter (where c.kind='quiz') as quiz,
      count(c.*) filter (where c.kind='flash') as flash, count(c.*) filter (where c.has_model) as model
    from public.body_systems s left join private.admin_published_catalog() c on c.system_id=s.id
    where s.archived_at is null
    group by s.id, s.name_vi, s.display_order order by s.display_order, s.id
  )
  select jsonb_build_object('totalAccounts', (select count(*) from public.profiles),
    'totalSystems', (select count(*) from public.body_systems where archived_at is null),
    'totalAssets', (select count(*) from inventory),
    'missingCount', (select count(*) from flagged where cardinality(missing)>0),
    'queue', coalesce((select jsonb_agg(to_jsonb(w) order by w.created_at desc,w.id)
      from (select * from work where status='pending') w),'[]'::jsonb),
    'recent', coalesce((select jsonb_agg(to_jsonb(w) order by w.touched desc,w.id)
      from (select * from work where status<>'pending' order by touched desc,id limit 5) w),'[]'::jsonb),
    'metadata', coalesce((select jsonb_agg(to_jsonb(f) order by cardinality(f.missing) desc,f.title,f.id)
      from (select * from flagged where cardinality(missing)>0) f),'[]'::jsonb),
    'coverage', coalesce((select jsonb_agg(to_jsonb(c)) from coverage c),'[]'::jsonb))
  into payload;
  return base || payload;
end;
$$;

create function public.cloud_admin_published_coverage(p_system text, p_kind text)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị viên được xem độ phủ học liệu.' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('organ','visual','quiz','flash','model') or not exists (
    select 1 from public.body_systems where id=p_system and archived_at is null
  ) then
    raise exception 'Không tìm thấy hệ hoặc loại học liệu.' using errcode = 'PT404';
  end if;
  return query select to_jsonb(v) from private.admin_published_catalog() c
    join public.content_versions v on v.id=c.version_id
    where c.system_id=p_system and (c.kind=p_kind or p_kind='model' and c.has_model)
    order by v.title,v.id;
end;
$$;

revoke all on function private.admin_published_catalog(), public.cloud_admin_dashboard(),
  public.cloud_admin_published_coverage(text,text) from public, anon, authenticated;
grant execute on function public.cloud_admin_dashboard(), public.cloud_admin_published_coverage(text,text) to authenticated;

commit;
