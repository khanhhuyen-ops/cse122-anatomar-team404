begin;

insert into auth.users (id,email) values
  ('00000000-0000-4000-8000-000000004901','qa-attachments-owner@example.test'),
  ('00000000-0000-4000-8000-000000004902','qa-attachments-other@example.test'),
  ('00000000-0000-4000-8000-000000004903','qa-attachments-student@example.test');
update public.profiles set role='teacher' where auth_user_id in
  ('00000000-0000-4000-8000-000000004901','00000000-0000-4000-8000-000000004902');

insert into public.classes (id,name,teacher_id,join_code)
values ('qa49.open','Lớp đang mở','auth.00000000-0000-4000-8000-000000004901','qa49-open'),
       ('qa49.other','Lớp khác giảng viên','auth.00000000-0000-4000-8000-000000004902','qa49-other');

insert into public.content_versions (id,content_type,content_id,version_number,state,visibility,title,system_id,resources)
values ('qa49.v1','visual','qa49.lesson',1,'published','students','Bản đã duyệt','circulatory',
  '[{"id":"qa49.shared","kind":"image","title":"Ảnh dành cho lớp đang mở","visibility":"class","classIds":["qa49.open"]},
    {"id":"qa49.other-class","kind":"image","title":"Ảnh dành cho lớp khác","visibility":"class","classIds":["qa49.other"]}]'),
  ('qa49.v2','visual','qa49.lesson',2,'draft','students','Bản đang sửa','circulatory',
  '[{"id":"qa49.shared","kind":"image","title":"Ảnh chung"},{"id":"qa49.draft","kind":"image","title":"Ảnh chỉ có trong bản nháp"}]');
insert into public.visual_lessons (id,owner_id,published_version_id)
values ('qa49.lesson','auth.00000000-0000-4000-8000-000000004901','qa49.v1');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004901',true);
do $$
declare result jsonb;
begin
  select item into result from jsonb_array_elements(public.cloud_teacher_materials()->'entries') item
  where item->>'id'='qa49.lesson';
  if result->'version'->>'id' is distinct from 'qa49.v2'
    or result->'assignableResources' is distinct from '["qa49.shared"]'::jsonb then
    raise exception 'Kho học liệu phải hiển thị bản làm việc và chỉ cho giao tệp đủ điều kiện của bản đã duyệt';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004902',true);
do $$ begin
  if exists (select 1 from jsonb_array_elements(public.cloud_teacher_materials()->'entries') item where item->>'id'='qa49.lesson') then
    raise exception 'Giảng viên khác nhìn thấy bài trong kho riêng';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004903',true);
do $$ begin
  begin
    perform public.cloud_teacher_materials();
    raise exception 'Sinh viên tra được kho học liệu riêng của giảng viên';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select 'PASS T09 published attachments, active class scope and teacher role' as result;
rollback;
