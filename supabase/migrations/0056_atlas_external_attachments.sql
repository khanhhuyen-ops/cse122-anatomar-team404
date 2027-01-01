begin;

create function private.valid_atlas_https_url(url text)
returns boolean language sql immutable set search_path = '' as $$
  select length(url) <= 500 and position(chr(92) in url) = 0 and host is not null
    and (left(host,1) <> '[' or (position(':' in host) > 0 and pg_input_is_valid(trim(both '[]' from host), 'inet')))
    and coalesce(substring(url from '(?i)^https://(?:\[[0-9a-f:.]+\]|[[:alnum:].-]+):([0-9]{1,5})(?:[/?#]|$)')::int <= 65535, true)
  from (select substring(url from '(?i)^https://(\[[0-9a-f:.]+\]|[[:alnum:]][[:alnum:].-]*)(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$') host) parsed;
$$;

create function private.validate_atlas_external_attachments(payload jsonb, previous jsonb, teacher text,
  lesson_scope text, lesson_classes text[])
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  item jsonb;
  item_id text;
  file_url text;
  source_url text;
  normalized jsonb := '[]'::jsonb;
  item_scope jsonb;
begin
  if payload is null then
    -- A cached editor does not send the new field and must retain the stored attachments.
    payload := coalesce((select jsonb_agg(entry order by position)
      from jsonb_array_elements(coalesce(previous, '[]'::jsonb)) with ordinality r(entry,position)
      where entry->>'id' ~ '^attachment[.][a-f0-9-]{36}$'), '[]'::jsonb);
  end if;
  if jsonb_typeof(payload) is distinct from 'array' then
    raise exception 'Danh sách tài liệu đính kèm không hợp lệ.' using errcode = 'PT422';
  end if;
  if jsonb_array_length(payload) > 20 then
    raise exception 'Mỗi bài có tối đa 20 tài liệu đính kèm qua HTTPS.' using errcode = 'PT422';
  end if;
  for item in select value from jsonb_array_elements(payload) loop
    item_id := item->>'id';
    file_url := btrim(item->>'url');
    source_url := btrim(item->>'sourceUrl');
    if item_id is null or item_id !~ '^attachment[.][a-f0-9-]{36}$'
      or normalized @> jsonb_build_array(jsonb_build_object('id', item_id))
      or coalesce(item->>'kind','') not in ('pdf','image','svg','animation')
      or exists (select 1 from unnest(array['title','author','license','altText','url','sourceUrl']) key
        where jsonb_typeof(item->key) is distinct from 'string')
      or length(btrim(item->>'title')) not between 1 and 140
      or length(btrim(item->>'author')) not between 1 and 150
      or length(btrim(item->>'license')) not between 1 and 150
      or length(btrim(item->>'altText')) not between 1 and 500
      or not coalesce(private.valid_atlas_https_url(file_url), false)
      or not coalesce(private.valid_atlas_https_url(source_url), false)
      or (item->>'kind' = 'animation' and file_url ~* '[.](glb|gltf)([?#]|$)')
      or exists (select 1 from unnest(array[file_url, source_url]) candidate where
        (candidate ~* '^https://drive[.]google[.]com([/:?#]|$)' and position('1SQkTwgZFvyQzFnbwnz5uEDTDw27NfeZE' in candidate) > 0)
        or candidate ~* '^https://[a-z0-9.-]+[.]r2[.]cloudflarestorage[.]com[/:?#].*[?&]x-amz-signature=') then
      raise exception 'Điền tên, ghi công, mô tả và các URL HTTPS hợp lệ cho tài liệu đính kèm.' using errcode = 'PT422';
    end if;
    item_scope := private.validate_atlas_bundle_scope(item, null, teacher, lesson_scope, lesson_classes);
    normalized := normalized || jsonb_build_array(jsonb_build_object('id',item_id,'kind',item->>'kind',
      'title',btrim(item->>'title'),'author',btrim(item->>'author'),'license',btrim(item->>'license'),
      'altText',btrim(item->>'altText'),'url',file_url,'sourceUrl',source_url) || item_scope);
  end loop;
  return normalized;
end;
$$;

alter function private.has_unreadable_atlas_bundle(jsonb,text[]) rename to has_unreadable_atlas_media;

create or replace function private.has_unreadable_atlas_media(resources jsonb, lesson_classes text[])
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(resources) = 'array' then resources else '[]'::jsonb end) item
    where (item ? 'partFiles' or item->>'id' ~ '^attachment[.][a-f0-9-]{36}$') and item->>'visibility' is not null
      and not private.can_view_scoped_content(item->>'visibility',
        case when jsonb_typeof(item->'classIds') = 'array' then array(select jsonb_array_elements_text(item->'classIds'))
          else lesson_classes end)
  );
$$;

-- The visitor catalog needs the public parts of a lesson even when raw version RLS cannot redact its attachments.
create function private.visitor_public_organ_lessons()
returns table(lesson_id text, version_id text, organ_id text, lesson jsonb, version jsonb)
language sql stable security definer set search_path = '' as $$
  select l.id, v.id, l.organ_id, to_jsonb(l), to_jsonb(v) || jsonb_build_object('resources',
    coalesce((select jsonb_agg(r.entry || jsonb_build_object('visibility','public') order by r.position)
      from jsonb_array_elements(case when jsonb_typeof(v.resources) = 'array' then v.resources else '[]'::jsonb end)
        with ordinality r(entry,position)
      where r.entry->>'visibility' = 'public' or
        (r.entry->>'visibility' is null and r.entry->>'id' ~ '^attachment[.][a-f0-9-]{36}$')), '[]'::jsonb))
  from public.organ_lessons l
  join public.content_versions v on v.id = l.published_version_id and v.content_id = l.id and v.content_type = 'organ'
  join public.organs o on o.id = l.organ_id
  where l.archived_at is null and v.state = 'published' and v.visibility = 'public'
    and not private.is_managed_classroom_id(l.id) and not private.is_managed_classroom_id(v.id)
    and exists (select 1 from public.public_settings p join public.body_systems s
      on s.id = any(p.featured_system_ids) and (s.id = o.system_id or s.id = any(o.system_ids))
      where p.id = 'default' and s.is_public and s.archived_at is null);
$$;

revoke all on function private.visitor_public_organ_lessons() from public, anon, authenticated;
grant execute on function private.visitor_public_organ_lessons() to anon, authenticated;

create or replace function public.get_visitor_catalog()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with settings as (
    select * from public.public_settings where id = 'default'
  ), systems as (
    select s.* from public.body_systems s join settings p on s.id = any(p.featured_system_ids)
    where s.is_public and s.archived_at is null
  ), organs as (
    select o.* from public.organs o
    where exists (select 1 from systems s where s.id = o.system_id or s.id = any(o.system_ids))
  ), lessons as (
    select l.* from private.visitor_public_organ_lessons() l join organs o on o.id = l.organ_id
  )
  select jsonb_build_object(
    'settings', (select to_jsonb(p) from settings p),
    'systems', (select jsonb_agg(s order by s.display_order, s.id) from systems s),
    'subdivisions', (select jsonb_agg(d order by d.id) from public.system_subdivisions d
      join systems s on s.id = d.system_id where d.archived_at is null),
    'organs', (select jsonb_agg(o order by o.id) from organs o),
    'assets', (select jsonb_agg(a order by a.id) from public.organ_models a
      join organs o on o.id = a.organ_id where a.status = 'ready' and a.public_use_allowed),
    'lessons', (select jsonb_agg(l.lesson order by l.lesson_id) from lessons l),
    'versions', (select jsonb_agg(l.version order by l.version_id) from lessons l)
  )
$$;

revoke all on function private.valid_atlas_https_url(text),
  private.validate_atlas_external_attachments(jsonb,jsonb,text,text,text[]) from public, anon, authenticated;

create or replace function public.cloud_admin_review_context(p_request text)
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
      left join public.classes c on c.id=ref.id order by ref.pos),
    'resource_class_names', coalesce((select jsonb_object_agg(c.id,c.name)
      from public.classes c where exists (select 1 from jsonb_array_elements(case
        when jsonb_typeof(v.resources) = 'array' then v.resources else '[]'::jsonb end) r
        where jsonb_typeof(r->'classIds') = 'array' and r->'classIds' ? c.id)), '{}'::jsonb)))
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
    lesson_resources := lesson_resources ||
      private.validate_atlas_external_attachments(p_fields->'externalAttachments', base.resources, actor, scope, lesson_classes);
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
      if model_source is not null and not coalesce(private.valid_atlas_https_url(model_source), false) then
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
