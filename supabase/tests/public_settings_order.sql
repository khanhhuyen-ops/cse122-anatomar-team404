begin;

insert into auth.users (id,email) values
  ('00000000-0000-4000-8000-000000004501','site-settings-admin@example.test'),
  ('00000000-0000-4000-8000-000000004502','site-settings-student@example.test');
update public.profiles set role = 'admin' where email = 'site-settings-admin@example.test';
insert into public.body_systems (id,name_vi,is_public)
values ('qa.settings.first','Hệ thử thứ nhất',true), ('qa.settings.second','Hệ thử thứ hai',false),
       ('qa.settings.old','Hệ thử đang được ẩn',false);
update public.body_systems set archived_at = now() where id = 'qa.settings.old';
insert into public.public_settings (id) values ('default') on conflict do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004502',true);
do $$ begin
  begin
    perform public.cloud_admin_site_settings(array['qa.settings.first'],array[]::text[],array[]::text[],now());
    raise exception 'Student wrote visitor settings';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004501',true);
do $$
declare
  previous timestamptz;
begin
  select updated_at into previous from public.public_settings where id='default';
  begin
    perform public.cloud_admin_site_settings(array['qa.settings.old'], '{}', '{}', previous);
    raise exception 'Archived body system was selected';
  exception when sqlstate 'PT422' then null;
  end;
  begin
    perform public.cloud_admin_site_settings(array['qa.settings.first'], '{}', '{}', previous - interval '1 second');
    raise exception 'Stale configuration was accepted';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.cloud_admin_site_settings(array['qa.settings.second','qa.settings.first','qa.settings.second'],
    '{}', '{}', previous);
  if (select featured_system_ids from public.public_settings where id='default')
      is distinct from array['qa.settings.second','qa.settings.first'] then
    raise exception 'Saved systems lost their requested order';
  end if;
  if not exists (select 1 from public.body_systems where id='qa.settings.second' and is_public) then
    raise exception 'A hidden but active system could not be shown';
  end if;
  select updated_at into previous from public.public_settings where id='default';
  perform public.cloud_admin_site_settings(array['qa.settings.second'], '{}', '{}', previous);
  if not exists (select 1 from public.body_systems where id='qa.settings.first' and is_public) then
    raise exception 'Removing a featured system disrupted the broader learning catalog';
  end if;
end $$;

reset role;
set local role anon;
do $$ begin
  if not (public.get_visitor_catalog()->'systems' @> '[{"id":"qa.settings.second"}]'::jsonb)
    or public.get_visitor_catalog()->'systems' @> '[{"id":"qa.settings.first"}]'::jsonb then
    raise exception 'Visitor catalog does not match the applied configuration';
  end if;
end $$;
reset role;

select 'PASS A06 preferences, public visibility, saved order and authorization' as result;
rollback;
