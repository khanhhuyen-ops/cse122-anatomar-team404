begin;

create unique index organ_lessons_one_active_per_organ
  on public.organ_lessons (organ_id) where archived_at is null;

create function private.organ_copy_candidates(p_system text, p_source text)
returns setof public.organs language sql stable set search_path = '' as $$
  select o.* from public.organs o
  join public.body_systems s on s.id = p_system and s.archived_at is null
  where o.id is distinct from p_source and (o.system_id = s.id or s.id = any(o.system_ids))
    and not exists (select 1 from public.organ_lessons l where l.organ_id = o.id and l.archived_at is null);
$$;

create function private.owned_organ_copy_source(p_id text)
returns public.content_versions language plpgsql stable set search_path = '' as $$
declare
  original public.organ_lessons%rowtype;
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được nhân bản học liệu.' using errcode = '42501';
  end if;
  select * into original from public.organ_lessons where id = p_id and owner_id = private.current_profile_id()
    and archived_at is null and not private.is_managed_classroom_id(id);
  if not found then
    raise exception 'Không tìm thấy học liệu bạn phụ trách.' using errcode = 'PT404';
  end if;
  return private.teacher_material_version('organ', p_id, original.published_version_id);
end;
$$;

create function public.cloud_organ_copy_targets(p_id text, p_version text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  base public.content_versions := private.owned_organ_copy_source(p_id);
begin
  if base.id is null or base.id is distinct from p_version then
    raise exception 'Học liệu vừa thay đổi. Hãy tải lại kho học liệu.' using errcode = 'PT409';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nameVi', o.name_vi) order by o.name_vi, o.id)
    from private.organ_copy_candidates(base.system_id, base.organ_id) o), '[]'::jsonb);
end;
$$;

create function private.atlas_bundle_file_ids(bundle jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select array(select part->>'id'
    from jsonb_array_elements(case when jsonb_typeof(bundle->'partFiles') = 'array'
      then bundle->'partFiles' else '[]'::jsonb end) part)
    || case when bundle->>'wholeId' is null then '{}'::text[] else array[bundle->>'wholeId'] end;
$$;

create function private.check_atlas_model_bundle(bundle jsonb, organ text, system_id text, retained_ids text[])
returns void language plpgsql set search_path = ''
as $$
declare
  part jsonb;
  mesh jsonb;
  ids text[] := '{}'::text[];
  nodes text[];
  mesh_count int := 0;
begin
  if jsonb_typeof(bundle) is distinct from 'object' or
      coalesce(bundle->>'id', '') !~ '^bundle[.][0-9a-f-]{36}$' or
      length(btrim(coalesce(bundle->>'title', ''))) not between 1 and 140 or
      length(btrim(coalesce(bundle->>'author', ''))) not between 1 and 150 or
      length(btrim(coalesce(bundle->>'license', ''))) not between 1 and 150 or
      jsonb_typeof(bundle->'partFiles') is distinct from 'array' then
    raise exception 'Bộ mô hình 3D chưa đầy đủ.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(bundle->'partFiles') not between 1 and 16 then
    raise exception 'Chọn từ 1 đến 16 tệp GLB bộ phận.' using errcode = 'PT422';
  end if;
  for part in select value from jsonb_array_elements(bundle->'partFiles') loop
    if jsonb_typeof(part) is distinct from 'object' or
        coalesce(part->>'id', '') !~ '^[0-9a-f-]{36}$' or part->>'id' = any(ids) or
        jsonb_typeof(part->'meshes') is distinct from 'array' then
      raise exception 'Kiểm tra các tệp GLB trong bộ mô hình.' using errcode = 'PT422';
    end if;
    ids := array_append(ids, part->>'id');
    if jsonb_array_length(part->'meshes') = 0 then
      raise exception 'Mỗi tệp GLB cần có bộ phận được mô tả.' using errcode = 'PT422';
    end if;
    nodes := '{}'::text[];
    for mesh in select value from jsonb_array_elements(part->'meshes') loop
      if jsonb_typeof(mesh) is distinct from 'object' or
          coalesce(mesh->>'nodeIndex', '') !~ '^[0-9]{1,6}$' or (mesh->>'nodeIndex') = any(nodes) or
          length(btrim(coalesce(mesh->>'name', ''))) not between 1 and 140 or
          length(coalesce(mesh->>'modelLocation', '')) > 600 or length(coalesce(mesh->>'modelFunction', '')) > 600 then
        raise exception 'Kiểm tra tên, vị trí và chức năng từng bộ phận.' using errcode = 'PT422';
      end if;
      if coalesce(mesh->>'structureId', '') <> '' and not exists (
        select 1 from public.organs o where o.id = mesh->>'structureId' and (o.id = organ or o.parent_id = organ)
      ) then
        raise exception 'Chọn cấu trúc thuộc cơ quan đang biên tập.' using errcode = 'PT422';
      end if;
      nodes := array_append(nodes, mesh->>'nodeIndex');
      mesh_count := mesh_count + 1;
      if mesh_count > 120 then
        raise exception 'Một bộ mô hình có tối đa 120 bộ phận.' using errcode = 'PT422';
      end if;
    end loop;
  end loop;
  if bundle->>'wholeId' is not null then
    if bundle->>'wholeId' = any(ids) then
      raise exception 'Chọn tệp riêng cho mô hình nguyên vẹn.' using errcode = 'PT422';
    end if;
    ids := array_append(ids, bundle->>'wholeId');
  end if;
  perform 1 from public.resources r where r.id::text = any(ids) order by r.id for share;
  if exists (
    select 1 from unnest(ids) file_id where not exists (
      select 1 from public.resources r where r.id::text = file_id and r.resource_type = 'glb'
        and r.storage_provider = 'r2' and r.status in ('draft', 'published') and r.created_by = auth.uid()
        and r.system_id = check_atlas_model_bundle.system_id and (r.organ_id = organ or file_id = any(retained_ids))
    )
  ) then
    raise exception 'Tệp GLB không thuộc bài hoặc tài khoản này.' using errcode = 'PT422';
  end if;
end;
$$;

create function public.cloud_copy_organ_lesson(p_id text, p_version text, p_previous timestamptz,
  p_target text, p_copy text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  base public.content_versions%rowtype;
  copied_resources jsonb;
  bundle jsonb;
begin
  if p_copy is null or p_copy !~ '^material[.][0-9a-f-]{36}$' or p_target is null then
    raise exception 'Chọn cơ quan cùng hệ chưa có bài học.' using errcode = 'PT422';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('organ:' || p_id, 233));
  base := private.owned_organ_copy_source(p_id);
  if exists (select 1 from public.organ_lessons l
    join public.content_versions v on v.content_id = l.id and v.content_type = 'organ' and v.version_number = 1
    where l.id = p_copy and l.owner_id = actor and l.organ_id = p_target
      and v.metadata->>'copyOf' = p_id and v.metadata->>'copyOfVersion' = p_version) then
    return p_copy;
  end if;
  if base.id is null or base.id is distinct from p_version or base.updated_at is distinct from p_previous then
    raise exception 'Học liệu vừa thay đổi. Hãy tải lại kho học liệu.' using errcode = 'PT409';
  end if;
  perform 1 from public.organs o where o.id = p_target for share;
  if not exists (select 1 from private.organ_copy_candidates(base.system_id, base.organ_id) c where c.id = p_target) then
    raise exception 'Chọn cơ quan cùng hệ chưa có bài học.' using errcode = 'PT422';
  end if;
  -- Keep the original file references and descriptions. Structure bindings belong to the source organ.
  select coalesce(jsonb_agg(case when jsonb_typeof(resource->'partFiles') = 'array' then
    jsonb_set(resource, '{partFiles}', (select coalesce(jsonb_agg(
      jsonb_set(part, '{meshes}', (select coalesce(jsonb_agg(mesh || '{"structureId":""}'::jsonb
        order by mesh_order), '[]'::jsonb) from jsonb_array_elements(part->'meshes') with ordinality m(mesh, mesh_order)))
      order by part_order), '[]'::jsonb)
      from jsonb_array_elements(resource->'partFiles') with ordinality f(part, part_order)))
    else resource end order by resource_order), '[]'::jsonb)
  into copied_resources from jsonb_array_elements(base.resources) with ordinality r(resource, resource_order)
  where not exists (select 1 from public.resources registered
    where registered.id::text = resource->>'id' and registered.status <> 'published');
  for bundle in select value from jsonb_array_elements(copied_resources) where jsonb_typeof(value->'partFiles') = 'array' loop
    perform private.check_atlas_model_bundle(bundle, p_target, base.system_id, private.atlas_bundle_file_ids(bundle));
  end loop;

  insert into public.organ_lessons (id, owner_id, organ_id) values (p_copy, actor, p_target);
  insert into public.content_versions (id,content_type,content_id,version_number,state,visibility,class_ids,title,
    system_id,organ_id,location,function_text,anatomy,source_url,resources,svg,annotations,questions,cards,metadata)
  values ('copy.version.' || gen_random_uuid()::text,'organ',p_copy,1,'draft',base.visibility,base.class_ids,
    left(base.title,149) || ' (bản sao)',base.system_id,p_target,base.location,base.function_text,base.anatomy,
    base.source_url,copied_resources,base.svg,base.annotations,base.questions,base.cards,
    (case when jsonb_typeof(base.metadata) = 'object' then base.metadata else '{}'::jsonb end)
      || jsonb_build_object('copyOf',p_id,'copyOfVersion',base.id));
  return p_copy;
exception when unique_violation then
  raise exception 'Cơ quan vừa có bài khác hoặc mã bản sao đã được dùng. Hãy tải lại kho học liệu.' using errcode = 'PT409';
end;
$$;

revoke all on function private.organ_copy_candidates(text,text), private.owned_organ_copy_source(text),
  private.atlas_bundle_file_ids(jsonb), private.check_atlas_model_bundle(jsonb,text,text,text[]),
  public.cloud_organ_copy_targets(text,text), public.cloud_copy_organ_lesson(text,text,timestamptz,text,text)
  from public, anon, authenticated;
grant execute on function public.cloud_organ_copy_targets(text,text),
  public.cloud_copy_organ_lesson(text,text,timestamptz,text,text) to authenticated;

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
      if base.metadata ? 'copyOfVersion' then
        select r.value into retained_bundle from jsonb_array_elements(base.resources) r
          where r.value->>'id' = model_bundle->>'id' and r.value ? 'partFiles';
      end if;
      perform private.check_atlas_model_bundle(model_bundle, organ, sys, private.atlas_bundle_file_ids(retained_bundle));
      lesson_resources := lesson_resources || jsonb_build_array(
        jsonb_build_object('id', model_bundle->>'id', 'kind', 'model', 'title', model_bundle->>'title',
          'author', model_bundle->>'author', 'license', model_bundle->>'license',
          'partFiles', model_bundle->'partFiles', 'wholeId', model_bundle->>'wholeId'));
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

create or replace function public.cloud_material_action(p_kind text, p_id text, p_version text, p_previous timestamptz,
  p_action text, p_copy text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.current_profile_id();
  material private.teacher_materials%rowtype;
  base public.content_versions%rowtype;
  review_id text;
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được quản lý học liệu.' using errcode = '42501';
  end if;
  if p_kind = 'organ' and p_action = 'copy' then
    raise exception 'Mở lại kho học liệu để chọn cơ quan cho bản sao.' using errcode = 'PT422';
  end if;
  -- The reviewer locks the moderation request before taking the content lock.
  if p_action = 'withdraw' then
    select id into review_id from public.moderation_requests where content_type = p_kind and content_id = p_id
      and version_id = p_version and submitted_by = actor and status = 'pending' for update;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_kind || ':' || p_id, 233));
  select * into material from private.teacher_materials where kind = p_kind and id = p_id and owner_id = actor
    and not private.is_managed_classroom_id(id);
  if not found or material.archived_at is not null then
    raise exception 'Không tìm thấy học liệu bạn phụ trách.' using errcode = 'PT404';
  end if;
  if p_action = 'copy' and p_copy ~ '^material[.][0-9a-f-]{36}$' and exists (select 1 from private.teacher_materials m
    join public.content_versions v on v.content_id = m.id and v.content_type = m.kind and v.version_number = 1
    where m.id = p_copy and m.kind = p_kind and m.owner_id = actor and v.metadata->>'copyOf' = p_id) then
    return p_copy;
  end if;
  base := private.teacher_material_version(p_kind, p_id, material.published_version_id);
  if base.id is distinct from p_version or base.updated_at is distinct from p_previous then
    raise exception 'Học liệu vừa thay đổi. Hãy tải lại kho học liệu.' using errcode = 'PT409';
  end if;
  if p_action = 'withdraw' then
    if review_id is null or base.state <> 'pending' then
      raise exception 'Học liệu đã được xử lý.' using errcode = 'PT409';
    end if;
    update public.moderation_requests set status = 'withdrawn', decided_at = now() where id = review_id;
    update public.content_versions set state = 'draft' where id = base.id;
  elsif p_action = 'archive' and base.state <> 'pending' then
    case p_kind
      when 'organ' then update public.organ_lessons set archived_at = now() where id = p_id;
      when 'visual' then update public.visual_lessons set archived_at = now() where id = p_id;
      when 'quiz' then update public.quizzes set archived_at = now() where id = p_id;
      when 'flash' then update public.flashcard_groups set archived_at = now() where id = p_id;
    end case;
    update public.content_versions set state = 'archived' where content_type = p_kind and content_id = p_id
      and (id = base.id or id = material.published_version_id);
  elsif p_action = 'copy' and p_copy ~ '^material[.][0-9a-f-]{36}$' then
    case p_kind
      when 'visual' then insert into public.visual_lessons (id, owner_id) values (p_copy, actor);
      when 'quiz' then insert into public.quizzes (id, owner_id) values (p_copy, actor);
      when 'flash' then insert into public.flashcard_groups (id, owner_id) values (p_copy, actor);
    end case;
    insert into public.content_versions (id,content_type,content_id,version_number,state,visibility,class_ids,title,
      system_id,organ_id,location,function_text,anatomy,source_url,resources,svg,annotations,questions,cards,metadata)
    values ('copy.version.' || gen_random_uuid()::text,p_kind,p_copy,1,'draft',base.visibility,base.class_ids,
      left(base.title,149) || ' (bản sao)',base.system_id,base.organ_id,base.location,base.function_text,base.anatomy,
      base.source_url,base.resources,base.svg,base.annotations,base.questions,base.cards,base.metadata || jsonb_build_object('copyOf', p_id));
    return p_copy;
  else
    raise exception 'Thao tác không phù hợp với trạng thái học liệu.' using errcode = 'PT409';
  end if;
  return p_id;
end;
$$;

commit;
