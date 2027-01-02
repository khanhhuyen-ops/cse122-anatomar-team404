begin;

create or replace function public.cloud_teacher_materials()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor text := private.current_profile_id();
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được mở kho học liệu.' using errcode = '42501';
  end if;
  return (with assignable as materialized (
    select choices.item->>'contentId' as material_id, choices.item->>'type' as kind,
      jsonb_agg(distinct choices.item->>'resourceId') as resource_ids
    from public.classes c cross join lateral private.cloud_assignment_choices(actor, c.id) choices(item)
    where c.teacher_id = actor and c.status = 'open' and choices.item->>'kind' in ('model','resource')
    group by choices.item->>'contentId', choices.item->>'type'
  )
  select jsonb_build_object('entries', coalesce((select jsonb_agg(jsonb_build_object(
    'id', m.id, 'kind', m.kind, 'archivedAt', m.archived_at,
    'publishedVersionId', m.published_version_id, 'version', to_jsonb(v),
    'assignableResources', coalesce(a.resource_ids, '[]'::jsonb),
    'reviewReason', (select review_reason from public.moderation_requests where version_id = v.id
      and status = 'rejected' order by created_at desc limit 1)) order by v.updated_at desc)
    from private.teacher_materials m cross join lateral private.teacher_material_version(m.kind, m.id, m.published_version_id) v
    left join assignable a on a.material_id = m.id and a.kind = m.kind
    where m.owner_id = actor and not private.is_managed_classroom_id(m.id) and v.id is not null), '[]'::jsonb),
    'unavailableOrganIds', coalesce((select jsonb_agg(l.organ_id order by l.organ_id)
      from public.organ_lessons l where l.archived_at is null and l.organ_id is not null
        and l.owner_id is distinct from actor), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.classes c where c.teacher_id = actor and c.status = 'open'), '[]'::jsonb)));
end;
$$;

commit;
