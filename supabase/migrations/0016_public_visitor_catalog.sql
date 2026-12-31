begin;

create function public.get_visitor_catalog()
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with settings as (
    select * from public.public_settings where id = 'default'
  ),
  systems as (
    select s.* from public.body_systems s join settings p on s.id = any(p.featured_system_ids)
    where s.is_public and s.archived_at is null
  ),
  organs as (
    select o.* from public.organs o
    where exists (select 1 from systems s where s.id = o.system_id or s.id = any(o.system_ids))
  ),
  lessons as (
    select l.* from public.organ_lessons l
    join organs o on o.id = l.organ_id
    join public.content_versions v on v.id = l.published_version_id
    where l.archived_at is null and v.state = 'published' and v.visibility = 'public'
  )
  select jsonb_build_object(
    'settings', (select to_jsonb(p) from settings p),
    'systems', (select jsonb_agg(s order by s.display_order, s.id) from systems s),
    'subdivisions', (select jsonb_agg(d order by d.id) from public.system_subdivisions d
      join systems s on s.id = d.system_id where d.archived_at is null),
    'organs', (select jsonb_agg(o order by o.id) from organs o),
    'assets', (select jsonb_agg(a order by a.id) from public.organ_models a
      join organs o on o.id = a.organ_id where a.status = 'ready' and a.public_use_allowed),
    'lessons', (select jsonb_agg(l order by l.id) from lessons l),
    'versions', (select jsonb_agg(v order by v.id) from public.content_versions v
      join lessons l on l.published_version_id = v.id)
  )
$$;

revoke all on function public.get_visitor_catalog() from public, anon, authenticated;
grant execute on function public.get_visitor_catalog() to anon, authenticated;

commit;
