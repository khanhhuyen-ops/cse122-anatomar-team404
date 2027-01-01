begin;

create function private.validate_atlas_bundle_scope(bundle jsonb, retained jsonb, teacher text, lesson_scope text, lesson_classes text[])
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  visibility text;
  class_ids jsonb;
  selected text[];
begin
  -- A cached editor can omit the new scope controls while it updates the same bundle.
  if bundle ? 'visibility' then
    if jsonb_typeof(bundle->'visibility') <> 'string' then
      raise exception 'Chọn phạm vi hiển thị của mô hình.' using errcode = 'PT422';
    end if;
    visibility := bundle->>'visibility';
    class_ids := nullif(bundle->'classIds', 'null'::jsonb);
  else
    visibility := coalesce(retained->>'visibility', 'inherit');
    class_ids := nullif(retained->'classIds', 'null'::jsonb);
  end if;
  if (bundle ? 'visibility' and visibility not in ('inherit', 'students', 'class'))
    or visibility not in ('inherit', 'public', 'students', 'class')
    or (class_ids is not null and jsonb_typeof(class_ids) <> 'array') then
    raise exception 'Chọn phạm vi hiển thị của mô hình.' using errcode = 'PT422';
  end if;
  if visibility <> 'class' then
    if coalesce(jsonb_array_length(class_ids), 0) <> 0 then
      raise exception 'Chỉ chọn lớp khi mô hình hiển thị theo lớp.' using errcode = 'PT422';
    end if;
    -- The enclosing lesson sets the effective audience when its own scope is class-only.
    return case when visibility = 'inherit' or lesson_scope = 'class' then '{}'::jsonb
      else jsonb_build_object('visibility', visibility) end;
  end if;
  if coalesce(jsonb_array_length(class_ids), 0) not between 1 and 50 or exists (
    select 1 from jsonb_array_elements(class_ids) value where jsonb_typeof(value) <> 'string') then
    raise exception 'Chọn lớp được xem mô hình trong phạm vi của bài học.' using errcode = 'PT422';
  end if;
  select array(select distinct value from jsonb_array_elements_text(class_ids)) into selected;
  if cardinality(selected) not between 1 and 50 or exists (select 1 from unnest(selected) as requested(id)
    where (lesson_scope = 'class' and not coalesce(requested.id = any(lesson_classes), false))
      or not exists (select 1 from public.classes c where c.id = requested.id and c.teacher_id = teacher and c.status = 'open')) then
    raise exception 'Chọn lớp được xem mô hình trong phạm vi của bài học.' using errcode = 'PT422';
  end if;
  return jsonb_build_object('visibility', 'class', 'classIds', selected);
end;
$$;

create function private.has_unreadable_atlas_bundle(resources jsonb, lesson_classes text[])
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(resources) = 'array' then resources else '[]'::jsonb end) bundle
    where bundle ? 'partFiles' and bundle->>'visibility' is not null
      and not private.can_view_scoped_content(bundle->>'visibility',
        case when jsonb_typeof(bundle->'classIds') = 'array' then array(select jsonb_array_elements_text(bundle->'classIds'))
          else lesson_classes end)
  );
$$;

-- Catalog and assignment RPCs return filtered JSON. Direct reads cannot redact resources within a row.
create policy content_versions_atlas_bundles_scope on public.content_versions as restrictive for select to anon, authenticated
  using (content_type <> 'organ' or private.is_admin() or private.is_content_owner(content_type, content_id)
    or not private.has_unreadable_atlas_bundle(resources, class_ids));

create index content_versions_atlas_bundle_resources_idx on public.content_versions using gin (resources jsonb_path_ops)
  where content_type = 'organ';

create function private.is_class_bundle_file(file_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.content_versions v where v.content_type = 'organ' and (
      v.resources @> jsonb_build_array(jsonb_build_object('visibility', 'class', 'wholeId', file_id))
      or v.resources @> jsonb_build_array(jsonb_build_object('visibility', 'class', 'partFiles',
        jsonb_build_array(jsonb_build_object('id', file_id))))
      or (v.visibility = 'class' and (
        v.resources @> jsonb_build_array(jsonb_build_object('wholeId', file_id))
        or v.resources @> jsonb_build_array(jsonb_build_object('partFiles',
          jsonb_build_array(jsonb_build_object('id', file_id))))
      ))
    )
  );
$$;

-- Generic file reads use this policy. Other readers use the version-aware bundle signer.
create policy resources_atlas_bundles_scope on public.resources as restrictive for select to authenticated
  using (resource_type <> 'glb' or created_by = (select auth.uid()) or private.is_admin()
    or not private.is_class_bundle_file(id));

create or replace function public.cloud_can_read_model_bundle_file(
  p_version text, p_bundle text, p_file uuid, p_assignment text default null, p_item text default null
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  version_row public.content_versions%rowtype;
  assigned public.assignment_items%rowtype;
  bundle jsonb;
  bundle_scope text;
  bundle_classes text[];
  assignment_class text;
begin
  if private.current_profile_id() is null or (p_assignment is null) <> (p_item is null) then return false; end if;
  select * into version_row from public.content_versions where id = p_version and content_type = 'organ';
  if not found then return false; end if;
  select entry into bundle from jsonb_array_elements(version_row.resources) entry
  where entry->>'id' = p_bundle and jsonb_typeof(entry->'partFiles') = 'array' and (
    entry->>'wholeId' = p_file::text or exists (
      select 1 from jsonb_array_elements(entry->'partFiles') part where part->>'id' = p_file::text
    )
  );
  if not found then return false; end if;
  bundle_scope := coalesce(bundle->>'visibility', version_row.visibility);
  bundle_classes := case when jsonb_typeof(bundle->'classIds') = 'array'
    then array(select jsonb_array_elements_text(bundle->'classIds')) else version_row.class_ids end;

  if p_assignment is not null then
    begin
      assigned := private.cloud_student_assignment_item(p_assignment, p_item, false);
    exception when sqlstate 'PT404' then
      return false;
    end;
    if assigned.version_id is distinct from p_version or assigned.content_id is distinct from version_row.content_id
      or assigned.item_type <> 'organ' or (assigned.resource_id is not null and assigned.resource_id is distinct from p_bundle)
      or version_row.state not in ('published', 'superseded', 'archived') then return false; end if;
    select a.class_id into assignment_class from public.assignments a where a.id = p_assignment;
    return coalesce((version_row.visibility <> 'class' or assignment_class = any(version_row.class_ids))
      and (bundle_scope in ('public', 'students') or (bundle_scope = 'class' and assignment_class = any(bundle_classes))), false);
  end if;
  return private.is_admin() or private.is_content_owner('organ', version_row.content_id)
    or (version_row.state = 'published' and exists (select 1 from public.organ_lessons l
      where l.id = version_row.content_id and l.published_version_id = version_row.id and l.archived_at is null)
      and private.can_view_scoped_content(version_row.visibility, version_row.class_ids)
      and private.can_view_scoped_content(bundle_scope, bundle_classes));
end;
$$;

revoke all on function private.validate_atlas_bundle_scope(jsonb,jsonb,text,text,text[]),
  private.has_unreadable_atlas_bundle(jsonb,text[]), private.is_class_bundle_file(uuid)
  from public, anon, authenticated;
grant execute on function private.has_unreadable_atlas_bundle(jsonb,text[]) to anon, authenticated;
grant execute on function private.is_class_bundle_file(uuid) to authenticated;

create or replace function public.cloud_save_atlas_lesson(p_kind text, p_id text, p_previous timestamptz, p_fields jsonb, p_send boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  material private.teacher_materials%rowtype;
  base public.content_versions%rowtype;
  next_version text := 'lesson.version.' || gen_random_uuid()::text;
  seq int;
  title_text text := btrim(coalesce(p_fields->>'title', ''));
  sys text := p_fields->>'systemId';
  organ text := nullif(p_fields->>'organId', '');
  scope text := p_fields->>'visibility';
  lesson_classes text[];
  source text := nullif(btrim(p_fields->>'sourceUrl'), '');
  lesson_resources jsonb;
  retained_bundle jsonb;
  model_source text;
  model_host text;
  bundle_scope jsonb;
  model_bundle jsonb := nullif(p_fields->'modelBundle', 'null'::jsonb);
  lesson_annotations jsonb := coalesce(p_fields->'annotations', '[]'::jsonb);
  resource_ids jsonb := coalesce(p_fields->'resourceIds', '[]'::jsonb);
  existing_ids jsonb := p_fields->'existingResourceIds';
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được soạn học liệu.' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('organ','visual') or p_id is null or length(p_id) not between 1 and 140
    or p_send is null or scope is null or scope not in ('public','students','class') or length(title_text) not between 2 and 160
    or coalesce(jsonb_typeof(p_fields->'classIds'), '') <> 'array' or jsonb_typeof(resource_ids) <> 'array'
    or (existing_ids is not null and jsonb_typeof(existing_ids) <> 'array')
    or jsonb_typeof(lesson_annotations) <> 'array' or length(coalesce(source,'')) > 500
    or (source is not null and source !~ '^https://[[:alnum:]][^@[:space:]]+$')
    or length(coalesce(p_fields->>'location','')) > 3000 or length(coalesce(p_fields->>'function','')) > 3000
    or length(coalesce(p_fields->>'anatomy','')) > 12000 then
    raise exception 'Kiểm tra tên, phạm vi, liên kết HTTPS và độ dài nội dung.' using errcode = 'PT422';
  end if;
  select array(select distinct value from jsonb_array_elements_text(p_fields->'classIds')) into lesson_classes;
  if (scope = 'class' and (cardinality(lesson_classes) = 0 or cardinality(lesson_classes) > 50 or exists (
    select 1 from unnest(lesson_classes) cid where not exists (
      select 1 from public.classes c where c.id = cid and c.teacher_id = actor and c.status = 'open'
    )))) or (scope <> 'class' and cardinality(lesson_classes) <> 0) then
    raise exception 'Chọn các lớp đang mở do bạn phụ trách.' using errcode = 'PT422';
  end if;
  if not exists (select 1 from public.body_systems s where s.id = sys and s.archived_at is null)
    or (p_kind = 'organ' and not exists (select 1 from public.organs o where o.id = organ
      and (o.system_id = sys or sys = any(o.system_ids))))
    or (p_kind = 'visual' and organ is not null) then
    raise exception 'Chọn cơ quan thuộc hệ đã chọn.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(lesson_annotations) > 80 or (p_kind = 'visual' and p_send and lesson_annotations = '[]'::jsonb)
    or exists (select 1 from jsonb_array_elements(lesson_annotations) a where length(btrim(coalesce(a->>'labelVi', ''))) not between 1 and 180
      or not exists (select 1 from public.organs o where o.id = a->>'organId'
        and (o.system_id = sys or sys = any(o.system_ids)))) then
    raise exception 'Mỗi chú thích cần tên và cơ quan thuộc hệ đã chọn.' using errcode = 'PT422';
  end if;
  if p_kind = 'organ' and p_send and length(btrim(coalesce(p_fields->>'anatomy', ''))) < 2 then
    raise exception 'Nhập nội dung giải phẫu trước khi gửi duyệt.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(resource_ids) > 40 or exists (select 1 from jsonb_array_elements_text(resource_ids) i
    where not exists (select 1 from public.resources r where r.id::text = i and r.status = 'published'
      and (r.system_id is null or r.system_id = sys) and (organ is null or r.organ_id is null or r.organ_id = organ))) then
    raise exception 'Chỉ dùng tài nguyên đã xuất bản phù hợp với hệ và cơ quan.' using errcode = 'PT422';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'kind',
    case when r.resource_type in ('glb','usdz') then 'model' else r.resource_type end) order by r.title), '[]'::jsonb)
  into lesson_resources from public.resources r where resource_ids ? r.id::text;

  perform pg_advisory_xact_lock(hashtextextended(p_kind || ':' || p_id, 233));
  select * into material from private.teacher_materials m where m.kind = p_kind and m.id = p_id;
  if found then
    if material.owner_id <> actor or material.archived_at is not null then
      raise exception 'Không tìm thấy học liệu bạn phụ trách.' using errcode = 'PT404';
    end if;
    base := private.teacher_material_version(p_kind, p_id, material.published_version_id);
    if p_previous is distinct from base.updated_at or base.state = 'pending' then
      raise exception 'Học liệu đã thay đổi. Hãy tải lại để tiếp tục.' using errcode = 'PT409';
    end if;
    -- Published lesson metadata remains stable when an editable revision is created.
    if p_kind = 'organ' and exists (select 1 from public.organ_lessons where id = p_id and organ_id is distinct from organ) then
      raise exception 'Tạo bài mới khi muốn soạn cho cơ quan khác.' using errcode = 'PT422';
    end if;
  else
    if p_previous is not null or p_id !~ '^lesson[.][0-9a-f-]{36}$' then
      raise exception 'Không tìm thấy học liệu bạn phụ trách.' using errcode = 'PT404';
    end if;
    if p_kind = 'organ' then
      insert into public.organ_lessons (id, owner_id, organ_id) values (p_id, actor, organ)
        on conflict (organ_id) where archived_at is null do nothing;
      if not found then
        raise exception 'Cơ quan này đã có bài học.' using errcode = 'PT409';
      end if;
    else
      insert into public.visual_lessons (id, owner_id) values (p_id, actor);
    end if;
  end if;

  if p_kind = 'organ' then
    -- Retain seed links and copied attachments only from the persisted version owned by the teacher.
    lesson_resources := lesson_resources || coalesce((select jsonb_agg(r.value)
      from jsonb_array_elements(coalesce(base.resources, '[]'::jsonb)) r
      where (existing_ids is null or existing_ids ? (r.value->>'id'))
        and not (resource_ids ? (r.value->>'id'))
        and (
          (r.value ? 'assetId' and not exists (select 1 from public.resources existing
            where existing.legacy_model_id = r.value->>'assetId' and resource_ids ? existing.id::text))
          or (base.metadata ? 'copyOfVersion' and exists (select 1 from public.resources existing
            where existing.id::text = r.value->>'id' and existing.status = 'published'
              and (existing.system_id is null or existing.system_id = sys)
              and existing.organ_id is not null and existing.organ_id <> organ))
        )), '[]'::jsonb);
    if not p_fields ? 'modelBundle' then
      select r.value into model_bundle from jsonb_array_elements(coalesce(base.resources, '[]'::jsonb)) r
        where r.value ? 'partFiles' limit 1;
    end if;
    if model_bundle is not null then
      select r.value into retained_bundle from jsonb_array_elements(base.resources) r
        where r.value->>'id' = model_bundle->>'id' and r.value ? 'partFiles';
      perform private.check_atlas_model_bundle(model_bundle, organ, sys, case
        when base.metadata ? 'copyOfVersion' then private.atlas_bundle_file_ids(retained_bundle) else '{}'::text[] end);
      -- An older editor may omit the source. An explicit blank clears it in this revision.
      if not model_bundle ? 'sourceUrl' and retained_bundle ? 'sourceUrl' then
        model_bundle := model_bundle || jsonb_build_object('sourceUrl', retained_bundle->'sourceUrl');
      end if;
      if model_bundle ? 'sourceUrl' and jsonb_typeof(model_bundle->'sourceUrl') not in ('null', 'string') then
        raise exception 'Nhập URL nguồn mô hình HTTPS hợp lệ.' using errcode = 'PT422';
      end if;
      model_source := nullif(btrim(model_bundle->>'sourceUrl'), '');
      model_host := substring(model_source from '(?i)^https://(\[[0-9a-f:.]+\]|[[:alnum:]][[:alnum:].-]*)(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$');
      if model_source is not null and (length(model_source) > 500
        or position(chr(92) in model_source) > 0 or model_host is null
        or (left(model_host, 1) = '['
          and (position(':' in model_host) = 0 or not pg_input_is_valid(trim(both '[]' from model_host), 'inet')))
        or substring(model_source from '(?i)^https://(?:\[[0-9a-f:.]+\]|[[:alnum:].-]+):([0-9]{1,5})(?:[/?#]|$)')::int > 65535) then
        raise exception 'Nhập URL nguồn mô hình HTTPS hợp lệ, tối đa 500 ký tự.' using errcode = 'PT422';
      end if;
      bundle_scope := private.validate_atlas_bundle_scope(model_bundle, retained_bundle, actor, scope, lesson_classes);
      lesson_resources := lesson_resources || jsonb_build_array(
        jsonb_build_object('id', model_bundle->>'id', 'kind', 'model', 'title', model_bundle->>'title',
          'author', model_bundle->>'author', 'license', model_bundle->>'license', 'sourceUrl', model_source,
          'partFiles', model_bundle->'partFiles', 'wholeId', model_bundle->>'wholeId') || bundle_scope);
    end if;
  end if;

  if base.state = 'draft' then
    next_version := base.id;
    update public.content_versions set state = case when p_send then 'pending' else 'draft' end, title = title_text,
      system_id = sys, organ_id = organ, visibility = scope, class_ids = lesson_classes,
      location = p_fields->>'location', function_text = p_fields->>'function', anatomy = p_fields->>'anatomy',
      source_url = source, resources = lesson_resources, annotations = lesson_annotations
    where id = base.id;
  else
    select coalesce(max(v.version_number), 0) + 1 into seq from public.content_versions v
      where v.content_type = p_kind and v.content_id = p_id;
    insert into public.content_versions (id,content_type,content_id,version_number,state,visibility,class_ids,title,system_id,
      organ_id,location,function_text,anatomy,source_url,resources,annotations,metadata)
    values (next_version,p_kind,p_id,seq,case when p_send then 'pending' else 'draft' end,scope,lesson_classes,title_text,sys,
      organ,p_fields->>'location',p_fields->>'function',p_fields->>'anatomy',source,lesson_resources,lesson_annotations,coalesce(base.metadata,'{}'::jsonb));
  end if;
  if p_send then
    insert into public.moderation_requests (id, content_id, content_type, version_id, compared_version_id, submitted_by)
      values ('review.' || gen_random_uuid()::text, p_id, p_kind, next_version, material.published_version_id, actor);
  end if;
  return p_id;
end;
$$;

commit;
