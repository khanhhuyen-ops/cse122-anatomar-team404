begin;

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
      lesson_resources := lesson_resources || jsonb_build_array(
        jsonb_build_object('id', model_bundle->>'id', 'kind', 'model', 'title', model_bundle->>'title',
          'author', model_bundle->>'author', 'license', model_bundle->>'license', 'sourceUrl', model_source,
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

commit;
