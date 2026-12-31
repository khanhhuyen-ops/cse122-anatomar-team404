-- Managed classrooms deliberately restrict direct reads of classes and membership.
-- Expose only the study fields needed by an enrolled student or the assigned teacher.
create function public.cloud_study_classes()
returns table (id text, name text, status text, description text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.name, c.status, case when actor.role = 'teacher' then c.description end
  from public.classes c
  cross join lateral (select private.current_profile_id() as id, private.current_user_role() as role) actor
  where (actor.role = 'teacher' and c.teacher_id = actor.id)
     or (actor.role = 'student' and c.status = 'open' and exists (
       select 1 from public.class_members m where m.class_id = c.id and m.student_id = actor.id
     ))
  order by c.name, c.id;
$$;

revoke all on function public.cloud_study_classes() from public, anon;
grant execute on function public.cloud_study_classes() to authenticated;
