begin;

revoke insert, update, delete on public.organ_lessons, public.visual_lessons, public.quizzes,
  public.flashcard_groups, public.content_versions, public.moderation_requests from anon, authenticated;

create view private.teacher_materials with (security_invoker = true) as
  select 'organ'::text as kind, id, owner_id, published_version_id, archived_at from public.organ_lessons
  union all select 'visual', id, owner_id, published_version_id, archived_at from public.visual_lessons
  union all select 'quiz', id, owner_id, published_version_id, archived_at from public.quizzes
  union all select 'flash', id, owner_id, published_version_id, archived_at from public.flashcard_groups;
revoke all on private.teacher_materials from public, anon, authenticated;

create function private.teacher_material_version(p_kind text, p_id text, p_published text)
returns public.content_versions language sql stable set search_path = '' as $$
  select v.* from public.content_versions v where v.content_type = p_kind and v.content_id = p_id
  order by case when v.state in ('draft','pending','rejected') and v.version_number > coalesce(
      (select version_number from public.content_versions where id = p_published), 0) then 0
    when v.id = p_published then 1 else 2 end, v.version_number desc limit 1;
$$;

create function public.cloud_teacher_materials()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor text := private.current_profile_id();
begin
  if not private.is_teacher() then
    raise exception 'Chỉ giảng viên được mở kho học liệu.' using errcode = '42501';
  end if;
  return jsonb_build_object('entries', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind,
    'archivedAt', m.archived_at, 'publishedVersionId', m.published_version_id, 'version', to_jsonb(v),
    'reviewReason', (select review_reason from public.moderation_requests where version_id = v.id
      and status = 'rejected' order by created_at desc limit 1)) order by v.updated_at desc)
    from private.teacher_materials m cross join lateral private.teacher_material_version(m.kind, m.id, m.published_version_id) v
    where m.owner_id = actor and not private.is_managed_classroom_id(m.id) and v.id is not null), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.classes c where c.teacher_id = actor and c.status = 'open'), '[]'::jsonb));
end;
$$;

create function public.cloud_save_atlas_lesson(p_kind text, p_id text, p_previous timestamptz, p_fields jsonb, p_send boolean)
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

create function public.cloud_material_action(p_kind text, p_id text, p_version text, p_previous timestamptz,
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
      when 'organ' then insert into public.organ_lessons (id, owner_id, organ_id) values (p_copy, actor, base.organ_id);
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

create function public.cloud_published_atlas_lessons(p_kind text, p_system text, p_organ text default null)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'versionId', v.id, 'title', v.title, 'location', v.location,
    'function', v.function_text, 'anatomy', v.anatomy, 'sourceUrl', v.source_url, 'resources', v.resources,
    'annotations', v.annotations, 'organId', v.organ_id, 'systemId', v.system_id)
  from private.teacher_materials m join public.content_versions v on v.id = m.published_version_id
    and v.content_id = m.id and v.content_type = m.kind
  where p_kind in ('organ','visual') and m.kind = p_kind and m.archived_at is null and v.state = 'published'
    and (p_system is null or v.system_id = p_system) and (p_organ is null or v.organ_id = p_organ)
    and private.can_view_scoped_content(v.visibility, v.class_ids)
  order by v.updated_at desc, v.id;
$$;

revoke execute on function private.teacher_material_version(text,text,text), public.cloud_teacher_materials(),
  public.cloud_save_atlas_lesson(text,text,timestamptz,jsonb,boolean),
  public.cloud_material_action(text,text,text,timestamptz,text,text), public.cloud_published_atlas_lessons(text,text,text)
  from public, anon, authenticated;
grant execute on function public.cloud_teacher_materials(), public.cloud_save_atlas_lesson(text,text,timestamptz,jsonb,boolean),
  public.cloud_material_action(text,text,text,timestamptz,text,text) to authenticated;
grant execute on function public.cloud_published_atlas_lessons(text,text,text) to anon, authenticated;

commit;
