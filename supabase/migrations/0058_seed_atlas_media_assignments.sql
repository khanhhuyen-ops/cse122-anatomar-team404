begin;

create function private.seed_atlas_demo_rows(p_media_only boolean)
returns void language plpgsql set search_path = '' as $$
declare
  demo_class constant text := 'demo.class.d1';
  demo_student constant text := 'demo.student.02';
  demo_teacher constant text := 'teacher.ma';
  lesson jsonb;
  diagram jsonb;
  model jsonb;
  image jsonb;
  fixture record;
  assignment public.assignments%rowtype;
begin
  -- Check membership after locking the class so a concurrent join cannot alter the demo cohort.
  perform 1 from public.classes where id = demo_class and teacher_id = demo_teacher and status = 'open' for update;
  if not found then return; end if;

  if not exists (
    select 1 from public.classes c
    join public.profiles t on t.id = c.teacher_id and t.role = 'teacher' and t.is_active
    join public.class_members m on m.class_id = c.id and m.student_id = demo_student
    join public.profiles s on s.id = m.student_id and s.role = 'student' and s.is_active
    where c.id = demo_class and c.teacher_id = demo_teacher and c.status = 'open'
      and t.email like '%@anatomar.test' and s.email like '%@anatomar.test'
      and not exists (
        select 1 from public.class_members other join public.profiles p on p.id = other.student_id
        where other.class_id = c.id and (p.id !~ '^demo[.]student[.]' or p.email not like '%@anatomar.test')
      )
  ) then return; end if;

  select item into lesson from private.cloud_assignment_choices(demo_teacher, demo_class) item
    where item->>'type' = 'organ' and item->>'contentId' = 'lesson.heart' and item->>'resourceId' is null;
  select item into diagram from private.cloud_assignment_choices(demo_teacher, demo_class) item
    where item->>'type' = 'visual' and item->>'contentId' = 'visual.thorax' and item->>'resourceId' is null;

  select item into model from private.cloud_assignment_choices(demo_teacher, demo_class) item
    where item->>'type' = 'organ' and item->>'contentId' = 'lesson.heart' and item->>'kind' = 'model'
      and item->>'resourceId' = 'asset.heart-model.link';
  select item into image from private.cloud_assignment_choices(demo_teacher, demo_class) item
    where item->>'type' = 'organ' and item->>'contentId' = 'lesson.heart' and item->>'kind' = 'resource'
      and item->>'resourceId' = 'asset.heart-image.link';

  for fixture in select fixtures.* from (values
    ('demo.assignment.atlas-foundations', 'Mẫu · Bài cơ quan và sơ đồ Atlas',
      'Mở bài Tim và sơ đồ lồng ngực. Xác nhận từng mục để xem cách tiến độ lớp cập nhật.', lesson, diagram),
    ('demo.assignment.atlas-media', 'Mẫu · Mô hình 3D và ảnh Tim',
      'Mở mô hình Tim có hoạt ảnh và ảnh mặt trước, mặt sau. Xác nhận từng mục sau khi xem.', model, image)
  ) fixtures(id, title, description, first_item, second_item)
    where not p_media_only or fixtures.id = 'demo.assignment.atlas-media'
  loop
    if fixture.first_item is null or fixture.second_item is null then continue; end if;
    insert into public.assignments (id,class_id,title,description,due_at,status)
    values (fixture.id,demo_class,fixture.title,fixture.description,now() + interval '30 days','assigned')
    on conflict (id) do nothing returning * into assignment;
    if found then
      insert into public.assignment_items (
        id,assignment_id,item_order,item_type,kind,content_id,version_id,version_number,resource_id,system_id,title
      )
      select fixture.id || '.' || item_order,fixture.id,item_order::integer,entry->>'type',
        entry->>'kind',entry->>'contentId',entry->>'versionId',(entry->>'versionNumber')::integer,
        entry->>'resourceId',entry->>'systemId',entry->>'title'
      from jsonb_array_elements(jsonb_build_array(fixture.first_item,fixture.second_item)) with ordinality items(entry,item_order);
      perform private.notify_cloud_assignment(assignment,'assignment-assigned');
    end if;
  end loop;

  if not p_media_only and lesson is not null then
    insert into public.study_notes (id,user_id,kind,target_id,system_id,system_ids,title,note,flagged)
    select 'demo.note.atlas.heart', demo_student,'organ',o.id,o.system_id,o.system_ids,o.name_vi,
      'Mẫu · Đọc lại bài Tim và mở mục Minh họa 2D trước khi tự ôn.',true
    from public.organs o where o.id = lesson->>'organId'
    on conflict do nothing;

    insert into public.lesson_questions (
      id,organ_id,system_id,version_id,student_id,class_id,question_text,answer,related_id,
      answered_at,answered_by,is_faq,faq_pinned_at
    )
    select 'demo.question.atlas.heart',o.id,lesson->>'systemId',lesson->>'versionId',
      demo_student,demo_class,'Mẫu · Em mở hình minh họa của bài Tim ở đâu?',
      'Trong bài Tim, chọn Minh họa 2D để mở ảnh. Liên kết bên dưới dẫn tới bài cơ quan.',
      lesson->>'contentId',now(),demo_teacher,true,now()
    from public.organs o where o.id = lesson->>'organId'
    on conflict (id) do nothing;
  end if;
end;
$$;

create or replace function private.seed_atlas_demonstration()
returns void language sql set search_path = '' as $$
  select private.seed_atlas_demo_rows(false);
$$;

revoke all on function private.seed_atlas_demonstration(), private.seed_atlas_demo_rows(boolean)
  from public, anon, authenticated, service_role;

-- Hosted application seeds only the new task. The full seed still fills all demo data on a new database.
select private.seed_atlas_demo_rows(true);

commit;
