begin;

insert into auth.users (id,email) values
  ('00000000-0000-4000-8000-000000004601','review-admin@example.test'),
  ('00000000-0000-4000-8000-000000004602','review-teacher@example.test'),
  ('00000000-0000-4000-8000-000000004603','review-student@example.test');
update public.profiles set name='Người duyệt QA',role='admin' where email='review-admin@example.test';
update public.profiles set name='Người gửi QA',role='teacher' where email='review-teacher@example.test';

insert into public.content_versions (id,content_type,content_id,version_number,state,visibility,title,system_id,resources)
values
  ('qa.review.v1','visual','qa.review',1,'superseded','students','Bản đã phát hành trước','circulatory','[]'),
  ('qa.review.v2','visual','qa.review',2,'rejected','students','Bản bị từ chối','circulatory',
    '[{"id":"qa.graphic","kind":"animation","url":"https://example.test/model.GLB?version=2"}]'),
  ('qa.review.v3','visual','qa.review',3,'published','students','Bản hiện tại','circulatory','[]'),
  ('qa.review.v4','visual','qa.review',4,'draft','students','Bản đã rút','circulatory','[]'),
  ('qa.review.v5','visual','qa.review',5,'pending','students','Bản chờ duyệt','circulatory','[]');
insert into public.visual_lessons (id,owner_id,published_version_id)
select 'qa.review',id,'qa.review.v3' from public.profiles where email='review-teacher@example.test';
insert into public.moderation_requests
  (id,content_id,content_type,version_id,compared_version_id,submitted_by,reviewed_by,status,review_reason,decided_at,updated_at)
select r.id,'qa.review','visual',r.version_id,r.compared_version_id,t.id,
  case when r.status in ('rejected','published') then a.id end,r.status,r.reason,r.decided_at,coalesce(r.decided_at,now())
from (values
  ('qa.review.original','qa.review.v1',null,'published',null,now()-interval '6 days'),
  ('qa.review.rejected','qa.review.v2','qa.review.v1','rejected','Bổ sung chú thích',now()-interval '5 days'),
  ('qa.review.withdrawn','qa.review.v4','qa.review.v3','withdrawn',null,null),
  ('qa.review.pending','qa.review.v5','qa.review.v3','pending',null,null)
) r(id,version_id,compared_version_id,status,reason,decided_at)
cross join public.profiles t cross join public.profiles a
where t.email='review-teacher@example.test' and a.email='review-admin@example.test';

insert into public.classes (id,name,join_code,teacher_id)
select 'qa.review.class','Lớp học QA','QA-A05',id from public.profiles where email='review-teacher@example.test';
insert into public.assignments (id,class_id,title,status)
values ('qa.review.active','qa.review.class','Nhiệm vụ đang mở','assigned'),
  ('qa.review.closed','qa.review.class','Nhiệm vụ đã đóng','closed');
insert into public.assignment_items (id,assignment_id,item_type,kind,content_id,version_id,title)
values ('qa.review.item.1','qa.review.active','visual','visual','qa.review','qa.review.v1','Mục một'),
  ('qa.review.item.2','qa.review.active','visual','visual','qa.review','qa.review.v1','Mục hai'),
  ('qa.review.item.3','qa.review.closed','visual','visual','qa.review','qa.review.v1','Mục đã đóng');

set local role anon;
do $$ begin
  begin
    perform public.cloud_admin_review_history(null,null,null,0);
    raise exception 'Anonymous history access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set local role authenticated;
do $$
declare actor text;
begin
  foreach actor in array array['00000000-0000-4000-8000-000000004602','00000000-0000-4000-8000-000000004603'] loop
    perform set_config('request.jwt.claim.sub',actor,true);
    begin
      perform public.cloud_admin_review_context('qa.review.rejected');
      raise exception 'Non-admin version access';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.cloud_admin_review_history(null,null,null,0);
      raise exception 'Non-admin history access';
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004601',true);
do $$
declare
  entry jsonb;
  context jsonb;
begin
  select h into entry from public.cloud_admin_review_history('circulatory','model','rejected',0) h
    where h->>'id'='qa.review.rejected';
  if entry is null or entry->>'actor' <> 'Người duyệt QA' or entry->>'review_reason' <> 'Bổ sung chú thích' then
    raise exception 'Filtered decision or reviewer missing';
  end if;
  if exists (select 1 from public.cloud_admin_review_history('respiratory',null,null,0) h where h->>'id' like 'qa.review.%')
    or exists (select 1 from public.cloud_admin_review_history('circulatory','flash',null,0) h where h->>'id' like 'qa.review.%')
    or exists (select 1 from public.cloud_admin_review_history(null,null,'withdrawn',0) h where h->>'id'='qa.review.pending') then
    raise exception 'History filter leaked unrelated or pending entries';
  end if;
  select h into entry from public.cloud_admin_review_history('circulatory','visual','withdrawn',0) h
    where h->>'id'='qa.review.withdrawn';
  if entry is null or entry->>'actor' <> 'Người gửi QA' or entry->>'decided_at' is null then
    raise exception 'Withdrawal lost actor or timestamp';
  end if;
  context := public.cloud_admin_review_context('qa.review.rejected');
  if context->'review'->>'compared_version_id' is distinct from 'qa.review.v1'
    or not (context->'versions' @> '[{"id":"qa.review.v1"},{"id":"qa.review.v2"}]')
    or jsonb_array_length(context->'versions') <> 2
    or context->'pinned' <> '[{"title":"Nhiệm vụ đang mở","class_name":"Lớp học QA"}]' then
    raise exception 'History lost the original comparison or duplicated active assignments';
  end if;
  context := public.cloud_admin_review_context('qa.review.original');
  if context->'review'->>'compared_version_id' is not null or jsonb_array_length(context->'versions') <> 1 then
    raise exception 'First publication was compared to an unrelated future version';
  end if;
  if not exists (select 1 from public.cloud_admin_published_coverage(null,'visual') v where v->>'id'='qa.review.v3') then
    raise exception 'Published coverage lost its current version';
  end if;
  perform public.cloud_admin_decide_review('content','qa.review.pending',true,'Duyệt tại QA');
  context := public.cloud_admin_review_context('qa.review.pending');
  if context->'review'->>'status' is distinct from 'published'
    or context->'review'->>'compared_version_id' is distinct from 'qa.review.v3' then
    raise exception 'New decision did not preserve its recorded comparison';
  end if;
end $$;
reset role;

select 'PASS A05 history, recorded versions, pinned assignments, publishing and access checks' as result;
rollback;
