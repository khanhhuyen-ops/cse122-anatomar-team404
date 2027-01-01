-- Run against a disposable Supabase database after migrations.
begin;

insert into public.body_systems (id, name_vi, is_public)
values ('qa.taxonomy.active', 'Hệ thử đang hoạt động', true),
  ('qa.taxonomy.archived', 'Hệ thử đã lưu trữ', false);
update public.body_systems set archived_at = now() where id = 'qa.taxonomy.archived';
insert into public.system_subdivisions (id, system_id, name_vi)
values ('qa.taxonomy.topic', 'qa.taxonomy.active', 'Đề mục thử');
insert into public.organs (id, kind, name_vi, system_id, system_ids, memberships)
values ('qa.taxonomy.organ', 'organ', 'Cơ quan thử', 'qa.taxonomy.active', array['qa.taxonomy.active'],
  '[{"systemId":"qa.taxonomy.active","subdivisionId":"qa.taxonomy.topic","role":"primary"}]');

do $$ begin
  begin
    update public.system_subdivisions set archived_at = now() where id = 'qa.taxonomy.topic';
    raise exception 'Archived a subdivision referenced by an organ';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.body_systems set archived_at = now() where id = 'qa.taxonomy.active';
    raise exception 'Archived a system referenced by a subdivision or organ';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.organs set system_ids = array_append(system_ids, 'qa.taxonomy.archived')
    where id = 'qa.taxonomy.organ';
    raise exception 'An organ referenced an archived body system';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    insert into public.system_subdivisions (id, system_id, name_vi)
    values ('qa.taxonomy.bad-topic', 'qa.taxonomy.archived', 'Đề mục sai');
    raise exception 'A subdivision referenced an archived body system';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.public_settings set featured_system_ids = array_append(featured_system_ids, 'qa.taxonomy.archived')
    where id = 'default';
    raise exception 'Visitor settings featured an archived body system';
  exception when sqlstate 'PT409' then null;
  end;
end $$;

update public.organs set system_id = null, system_ids = '{}', memberships = '[]' where id = 'qa.taxonomy.organ';
update public.system_subdivisions set archived_at = now() where id = 'qa.taxonomy.topic';

do $$ begin
  begin
    update public.organs set system_id = 'qa.taxonomy.active',
      memberships = '[{"systemId":"qa.taxonomy.active","subdivisionId":"qa.taxonomy.topic","role":"primary"}]'
    where id = 'qa.taxonomy.organ';
    raise exception 'An organ was assigned to an archived subdivision';
  exception when sqlstate 'PT409' then null;
  end;
end $$;

update public.body_systems set archived_at = now() where id = 'qa.taxonomy.active';
do $$ begin
  if not exists (select 1 from public.body_systems where id = 'qa.taxonomy.active'
      and archived_at is not null and not is_public) then
    raise exception 'Archived system remained public';
  end if;
  begin
    update public.system_subdivisions set archived_at = null where id = 'qa.taxonomy.topic';
    raise exception 'A subdivision was restored to an archived system';
  exception when sqlstate 'PT409' then null;
  end;
end $$;

update public.body_systems set archived_at = null where id = 'qa.taxonomy.active';
update public.system_subdivisions set archived_at = null where id = 'qa.taxonomy.topic';
update public.organs set system_id = 'qa.taxonomy.active', system_ids = array['qa.taxonomy.active'],
  memberships = '[{"systemId":"qa.taxonomy.active","subdivisionId":"qa.taxonomy.topic","role":"primary"}]'
where id = 'qa.taxonomy.organ';

select 'PASS taxonomy link guards and non-destructive restore' as result;
rollback;
