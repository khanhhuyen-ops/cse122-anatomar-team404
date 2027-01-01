begin;

create function private.check_atlas_model_bundle(bundle jsonb, organ text, system_id text)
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
        and r.organ_id = organ and r.system_id = check_atlas_model_bundle.system_id
    )
  ) then
    raise exception 'Tệp GLB không thuộc bài hoặc tài khoản này.' using errcode = 'PT422';
  end if;
end;
$$;

create function public.cloud_can_read_model_bundle_file(
  p_version text, p_bundle text, p_file uuid, p_assignment text default null, p_item text default null
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  version_row public.content_versions%rowtype;
  assigned public.assignment_items%rowtype;
begin
  if private.current_profile_id() is null then return false; end if;
  select * into version_row from public.content_versions where id = p_version and content_type = 'organ';
  if not found then return false; end if;
  if p_assignment is not null and p_item is not null then
    assigned := private.cloud_student_assignment_item(p_assignment, p_item, false);
    if assigned.version_id is distinct from p_version or
       (assigned.resource_id is not null and assigned.resource_id is distinct from p_bundle) or
       version_row.state not in ('published', 'superseded', 'archived') then return false; end if;
  elsif not (private.is_admin() or private.is_content_owner('organ', version_row.content_id)
      or (version_row.state = 'published' and private.can_view_scoped_content(version_row.visibility, version_row.class_ids))) then
    return false;
  end if;
  return exists (select 1 from jsonb_array_elements(version_row.resources) bundle
    where bundle->>'id' = p_bundle and jsonb_typeof(bundle->'partFiles') = 'array' and (
      bundle->>'wholeId' = p_file::text or exists (
        select 1 from jsonb_array_elements(bundle->'partFiles') part where part->>'id' = p_file::text
      )
    ));
end;
$$;

create function private.keep_attached_model_bundle_file()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if (new.object_key, new.resource_type, new.storage_provider) is not distinct from
       (old.object_key, old.resource_type, old.storage_provider) and new.status <> 'archived' then return new; end if;
  end if;
  if exists (
    select 1 from public.content_versions v cross join lateral jsonb_array_elements(v.resources) bundle
    where v.content_type = 'organ' and (v.state in ('draft', 'pending', 'published') or
      exists (select 1 from public.assignment_items item where item.version_id = v.id))
      and (bundle->>'wholeId' = old.id::text or exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(bundle->'partFiles') = 'array'
          then bundle->'partFiles' else '[]'::jsonb end) part where part->>'id' = old.id::text
      ))
  ) then raise exception 'Tệp GLB đang được học liệu sử dụng.' using errcode = 'PT409'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger resources_keep_model_bundle_file
  before update or delete on public.resources for each row execute function private.keep_attached_model_bundle_file();

revoke all on function private.check_atlas_model_bundle(jsonb,text,text),
  private.keep_attached_model_bundle_file(),
  public.cloud_can_read_model_bundle_file(text,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.cloud_can_read_model_bundle_file(text,text,uuid,text,text) to authenticated;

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
  model_bundle jsonb := nullif(p_fields->'modelBundle', 'null'::jsonb);
  lesson_annotations jsonb := coalesce(p_fields->'annotations', '[]'::jsonb);
  resource_ids jsonb := coalesce(p_fields->'resourceIds', '[]'::jsonb);
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được soạn học liệu.' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('organ','visual') or p_id is null or length(p_id) not between 1 and 140
    or p_send is null or scope is null or scope not in ('public','students','class') or length(title_text) not between 2 and 160
    or coalesce(jsonb_typeof(p_fields->'classIds'), '') <> 'array' or jsonb_typeof(resource_ids) <> 'array'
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
      insert into public.organ_lessons (id, owner_id, organ_id) values (p_id, actor, organ);
    else
      insert into public.visual_lessons (id, owner_id) values (p_id, actor);
    end if;
  end if;

  if p_kind = 'organ' then
    -- Keep the approved seed references when the teacher edits another field.
    lesson_resources := lesson_resources || coalesce((select jsonb_agg(r.value)
      from jsonb_array_elements(coalesce(base.resources, '[]'::jsonb)) r where r.value ? 'assetId'
        and (not p_fields ? 'existingResourceIds' or (p_fields->'existingResourceIds') ? (r.value->>'id'))
        and not exists (select 1 from public.resources existing
          where existing.legacy_model_id = r.value->>'assetId' and resource_ids ? existing.id::text)), '[]'::jsonb);
    if not p_fields ? 'modelBundle' then
      select r.value into model_bundle from jsonb_array_elements(coalesce(base.resources, '[]'::jsonb)) r
        where r.value ? 'partFiles' limit 1;
    end if;
    if model_bundle is not null then
      perform private.check_atlas_model_bundle(model_bundle, organ, sys);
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
      organ_id,location,function_text,anatomy,source_url,resources,annotations)
    values (next_version,p_kind,p_id,seq,case when p_send then 'pending' else 'draft' end,scope,lesson_classes,title_text,sys,
      organ,p_fields->>'location',p_fields->>'function',p_fields->>'anatomy',source,lesson_resources,lesson_annotations);
  end if;
  if p_send then
    insert into public.moderation_requests (id, content_id, content_type, version_id, compared_version_id, submitted_by)
      values ('review.' || gen_random_uuid()::text, p_id, p_kind, next_version, material.published_version_id, actor);
  end if;
  return p_id;
end;
$$;

commit;
