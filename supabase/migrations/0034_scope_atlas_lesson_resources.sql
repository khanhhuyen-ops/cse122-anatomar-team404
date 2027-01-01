begin;

create or replace function public.cloud_published_atlas_lessons(p_kind text, p_system text, p_organ text default null)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'versionId', v.id, 'title', v.title, 'location', v.location,
    'function', v.function_text, 'anatomy', v.anatomy, 'sourceUrl', v.source_url,
    'visibility', v.visibility, 'classIds', v.class_ids, 'resources',
    coalesce((select jsonb_agg(r.resource order by r.position)
      from jsonb_array_elements(v.resources) with ordinality r(resource, position)
      where private.can_view_scoped_content(coalesce(r.resource->>'visibility', v.visibility),
        case when jsonb_typeof(r.resource->'classIds') = 'array'
          then array(select jsonb_array_elements_text(r.resource->'classIds'))
          else v.class_ids end)), '[]'::jsonb),
    'annotations', v.annotations, 'organId', v.organ_id, 'systemId', v.system_id)
  from private.teacher_materials m join public.content_versions v on v.id = m.published_version_id
    and v.content_id = m.id and v.content_type = m.kind
  where p_kind in ('organ','visual') and m.kind = p_kind and m.archived_at is null and v.state = 'published'
    and (p_system is null or v.system_id = p_system) and (p_organ is null or v.organ_id = p_organ)
    and private.can_view_scoped_content(v.visibility, v.class_ids)
  order by v.updated_at desc, v.id;
$$;

commit;
