-- AnatomAR Security Hardening Migration
-- Fixes all Supabase Security Advisor lints:
-- 1. Immutable search_path on public.set_updated_at()
-- 2. Move SECURITY DEFINER RLS helpers out of exposed public schema into private schema
-- 3. Replace SECURITY DEFINER view with anonymized public.class_faqs table synced by trigger
--    + security_invoker = true public.class_lesson_faqs view

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon;

create or replace function private.current_profile_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles
  where auth_user_id = (select auth.uid()) and is_active = true
  limit 1;
$$;

create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles
  where auth_user_id = (select auth.uid()) and is_active = true
  limit 1;
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_user_role() = 'admin', false);
$$;

create or replace function private.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_user_role() = 'teacher', false);
$$;

create or replace function private.is_class_member(p_class_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.class_id = p_class_id
      and cm.student_id = private.current_profile_id()
      and c.status = 'open'
  );
$$;

create or replace function private.owns_class(p_class_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.classes c
    where c.id = p_class_id
      and c.teacher_id = private.current_profile_id()
  );
$$;

create or replace function private.can_view_scoped_content(p_visibility text, p_class_ids text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when private.is_admin() then true
      when p_visibility = 'public' then true
      when p_visibility = 'students' then private.current_profile_id() is not null
      when p_visibility = 'class' then exists (
        select 1
        from unnest(coalesce(p_class_ids, '{}'::text[])) as cid
        where private.is_class_member(cid) or private.owns_class(cid)
      )
      else false
    end;
$$;

create or replace function private.is_content_owner(p_content_type text, p_content_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_content_type
    when 'organ' then exists (select 1 from public.organ_lessons where id = p_content_id and owner_id = private.current_profile_id())
    when 'visual' then exists (select 1 from public.visual_lessons where id = p_content_id and owner_id = private.current_profile_id())
    when 'quiz' then exists (select 1 from public.quizzes where id = p_content_id and owner_id = private.current_profile_id())
    when 'flash' then exists (select 1 from public.flashcard_groups where id = p_content_id and owner_id = private.current_profile_id())
    else false
  end;
$$;

revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, anon;

drop view if exists public.class_lesson_faqs;

create table if not exists public.class_faqs (
  id text primary key references public.lesson_questions(id) on delete cascade,
  class_id text not null references public.classes(id) on delete cascade,
  class_name text not null,
  organ_id text not null references public.organs(id) on delete cascade,
  system_id text references public.body_systems(id) on delete set null,
  version_id text,
  question_text text not null,
  answer text not null,
  related_id text,
  answered_at timestamptz not null,
  faq_pinned_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_class_faqs_class_organ on public.class_faqs(class_id, organ_id);
alter table public.class_faqs enable row level security;

create or replace function private.sync_class_faq_from_question()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class_name text;
begin
  if (tg_op = 'DELETE') then
    delete from public.class_faqs where id = old.id;
    return old;
  end if;

  if (new.is_faq = true and new.answered_at is not null and new.answer is not null) then
    select name into v_class_name from public.classes where id = new.class_id;
    insert into public.class_faqs (
      id, class_id, class_name, organ_id, system_id, version_id,
      question_text, answer, related_id, answered_at, faq_pinned_at, updated_at
    ) values (
      new.id, new.class_id, coalesce(v_class_name, ''), new.organ_id, new.system_id, new.version_id,
      new.question_text, new.answer, new.related_id, new.answered_at, coalesce(new.faq_pinned_at, now()), now()
    )
    on conflict (id) do update set
      class_name = excluded.class_name,
      question_text = excluded.question_text,
      answer = excluded.answer,
      related_id = excluded.related_id,
      answered_at = excluded.answered_at,
      faq_pinned_at = excluded.faq_pinned_at,
      updated_at = now();
  else
    delete from public.class_faqs where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lesson_questions_sync_faq on public.lesson_questions;
create trigger trg_lesson_questions_sync_faq
  after insert or update or delete on public.lesson_questions
  for each row execute function private.sync_class_faq_from_question();

create policy class_faqs_select on public.class_faqs
  for select to authenticated
  using (
    private.is_admin()
    or private.owns_class(class_id)
    or private.is_class_member(class_id)
  );

create or replace view public.class_lesson_faqs
with (security_invoker = true)
as
select
  id, class_id, class_name, organ_id, system_id, version_id,
  question_text, answer, related_id, answered_at, faq_pinned_at
from public.class_faqs;

grant select on public.class_lesson_faqs to authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = private.current_profile_id() or private.is_admin()
  or (private.is_teacher() and exists (
    select 1 from public.class_members cm join public.classes c on c.id = cm.class_id
    where cm.student_id = profiles.id and c.teacher_id = private.current_profile_id()
  ))
);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = private.current_profile_id())
  with check (
    id = private.current_profile_id()
    and role = (select role from public.profiles where id = private.current_profile_id())
    and is_active = (select is_active from public.profiles where id = private.current_profile_id())
  );
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists user_preferences_own on public.user_preferences;
create policy user_preferences_own on public.user_preferences for all to authenticated
  using (user_id = private.current_profile_id() or private.is_admin())
  with check (user_id = private.current_profile_id() or private.is_admin());

drop policy if exists anatomy_sources_admin on public.anatomy_sources;
create policy anatomy_sources_admin on public.anatomy_sources for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists body_systems_admin on public.body_systems;
create policy body_systems_admin on public.body_systems for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists system_subdivisions_admin on public.system_subdivisions;
create policy system_subdivisions_admin on public.system_subdivisions for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists organs_admin on public.organs;
create policy organs_admin on public.organs for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists anatomical_relationships_admin on public.anatomical_relationships;
create policy anatomical_relationships_admin on public.anatomical_relationships for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists visual_layers_admin on public.visual_layers;
create policy visual_layers_admin on public.visual_layers for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists anatomy_reference_assets_admin on public.anatomy_reference_assets;
create policy anatomy_reference_assets_admin on public.anatomy_reference_assets for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists anatomy_prototype_bindings_admin on public.anatomy_prototype_bindings;
create policy anatomy_prototype_bindings_admin on public.anatomy_prototype_bindings for all to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists public_settings_admin on public.public_settings;
create policy public_settings_admin on public.public_settings for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists organ_models_read on public.organ_models;
create policy organ_models_read on public.organ_models for select using (
  (status = 'ready' and public_use_allowed = true) or private.is_teacher() or private.is_admin()
);
drop policy if exists organ_models_admin on public.organ_models;
create policy organ_models_admin on public.organ_models for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists organ_lessons_select on public.organ_lessons;
create policy organ_lessons_select on public.organ_lessons for select using (
  owner_id = private.current_profile_id() or private.is_admin()
  or (archived_at is null and published_version_id is not null and exists (
    select 1 from public.content_versions cv
    where cv.id = organ_lessons.published_version_id and cv.state = 'published'
      and private.can_view_scoped_content(cv.visibility, cv.class_ids)
  ))
);
drop policy if exists organ_lessons_teacher_write on public.organ_lessons;
create policy organ_lessons_teacher_write on public.organ_lessons for all to authenticated
  using (owner_id = private.current_profile_id() or private.is_admin())
  with check ((private.is_teacher() and owner_id = private.current_profile_id()) or private.is_admin());

drop policy if exists visual_lessons_select on public.visual_lessons;
create policy visual_lessons_select on public.visual_lessons for select using (
  owner_id = private.current_profile_id() or private.is_admin()
  or (archived_at is null and published_version_id is not null and exists (
    select 1 from public.content_versions cv
    where cv.id = visual_lessons.published_version_id and cv.state = 'published'
      and private.can_view_scoped_content(cv.visibility, cv.class_ids)
  ))
);
drop policy if exists visual_lessons_teacher_write on public.visual_lessons;
create policy visual_lessons_teacher_write on public.visual_lessons for all to authenticated
  using (owner_id = private.current_profile_id() or private.is_admin())
  with check ((private.is_teacher() and owner_id = private.current_profile_id()) or private.is_admin());

drop policy if exists quizzes_select on public.quizzes;
create policy quizzes_select on public.quizzes for select using (
  owner_id = private.current_profile_id() or private.is_admin()
  or (archived_at is null and published_version_id is not null and exists (
    select 1 from public.content_versions cv
    where cv.id = quizzes.published_version_id and cv.state = 'published'
      and private.can_view_scoped_content(cv.visibility, cv.class_ids)
  ))
);
drop policy if exists quizzes_teacher_write on public.quizzes;
create policy quizzes_teacher_write on public.quizzes for all to authenticated
  using (owner_id = private.current_profile_id() or private.is_admin())
  with check ((private.is_teacher() and owner_id = private.current_profile_id()) or private.is_admin());

drop policy if exists flashcard_groups_select on public.flashcard_groups;
create policy flashcard_groups_select on public.flashcard_groups for select using (
  owner_id = private.current_profile_id() or private.is_admin()
  or (archived_at is null and published_version_id is not null and exists (
    select 1 from public.content_versions cv
    where cv.id = flashcard_groups.published_version_id and cv.state = 'published'
      and private.can_view_scoped_content(cv.visibility, cv.class_ids)
  ))
);
drop policy if exists flashcard_groups_teacher_write on public.flashcard_groups;
create policy flashcard_groups_teacher_write on public.flashcard_groups for all to authenticated
  using (owner_id = private.current_profile_id() or private.is_admin())
  with check ((private.is_teacher() and owner_id = private.current_profile_id()) or private.is_admin());

drop policy if exists content_versions_select on public.content_versions;
create policy content_versions_select on public.content_versions for select using (
  private.is_admin() or private.is_content_owner(content_type, content_id)
  or (state = 'published' and private.can_view_scoped_content(visibility, class_ids))
);
drop policy if exists content_versions_teacher_write on public.content_versions;
create policy content_versions_teacher_write on public.content_versions for all to authenticated
  using (private.is_admin() or private.is_content_owner(content_type, content_id))
  with check (private.is_admin() or (private.is_teacher() and private.is_content_owner(content_type, content_id) and state in ('draft', 'pending')));

drop policy if exists classes_select on public.classes;
create policy classes_select on public.classes for select to authenticated using (
  private.is_admin() or teacher_id = private.current_profile_id() or private.is_class_member(id)
);
drop policy if exists classes_teacher_write on public.classes;
create policy classes_teacher_write on public.classes for all to authenticated
  using (private.is_admin() or teacher_id = private.current_profile_id())
  with check (private.is_admin() or (private.is_teacher() and teacher_id = private.current_profile_id()));

drop policy if exists class_members_select on public.class_members;
create policy class_members_select on public.class_members for select to authenticated using (
  private.is_admin() or student_id = private.current_profile_id() or private.owns_class(class_id)
);
drop policy if exists class_members_manage on public.class_members;
create policy class_members_manage on public.class_members for all to authenticated
  using (private.is_admin() or private.owns_class(class_id))
  with check (private.is_admin() or private.owns_class(class_id));

drop policy if exists assignments_select on public.assignments;
create policy assignments_select on public.assignments for select to authenticated using (
  private.is_admin() or private.owns_class(class_id) or private.is_class_member(class_id)
);
drop policy if exists assignments_teacher_write on public.assignments;
create policy assignments_teacher_write on public.assignments for all to authenticated
  using (private.is_admin() or private.owns_class(class_id))
  with check (private.is_admin() or private.owns_class(class_id));

drop policy if exists assignment_items_select on public.assignment_items;
create policy assignment_items_select on public.assignment_items for select to authenticated using (
  exists (select 1 from public.assignments a where a.id = assignment_items.assignment_id
    and (private.is_admin() or private.owns_class(a.class_id) or private.is_class_member(a.class_id)))
);
drop policy if exists assignment_items_teacher_write on public.assignment_items;
create policy assignment_items_teacher_write on public.assignment_items for all to authenticated
  using (exists (select 1 from public.assignments a where a.id = assignment_items.assignment_id and (private.is_admin() or private.owns_class(a.class_id))))
  with check (exists (select 1 from public.assignments a where a.id = assignment_items.assignment_id and (private.is_admin() or private.owns_class(a.class_id))));

drop policy if exists assignment_progress_select on public.assignment_progress;
create policy assignment_progress_select on public.assignment_progress for select to authenticated using (
  private.is_admin() or student_id = private.current_profile_id()
  or exists (select 1 from public.assignments a where a.id = assignment_progress.assignment_id and private.owns_class(a.class_id))
);
drop policy if exists assignment_progress_student_write on public.assignment_progress;
create policy assignment_progress_student_write on public.assignment_progress for insert to authenticated with check (student_id = private.current_profile_id());
drop policy if exists assignment_progress_student_update on public.assignment_progress;
create policy assignment_progress_student_update on public.assignment_progress for update to authenticated
  using (student_id = private.current_profile_id() or private.is_admin())
  with check (student_id = private.current_profile_id() or private.is_admin());

drop policy if exists lesson_questions_select on public.lesson_questions;
create policy lesson_questions_select on public.lesson_questions for select to authenticated using (
  private.is_admin() or student_id = private.current_profile_id() or private.owns_class(class_id)
);
drop policy if exists lesson_questions_student_insert on public.lesson_questions;
create policy lesson_questions_student_insert on public.lesson_questions for insert to authenticated
  with check (student_id = private.current_profile_id() and private.is_class_member(class_id) and is_faq = false and answer is null and answered_at is null);
drop policy if exists lesson_questions_teacher_update on public.lesson_questions;
create policy lesson_questions_teacher_update on public.lesson_questions for update to authenticated
  using (private.is_admin() or private.owns_class(class_id))
  with check (private.is_admin() or private.owns_class(class_id));

drop policy if exists topic_suggestions_select on public.topic_suggestions;
create policy topic_suggestions_select on public.topic_suggestions for select to authenticated using (
  private.is_admin() or requester_id = private.current_profile_id() or assignee_id = private.current_profile_id()
);
drop policy if exists topic_suggestions_insert on public.topic_suggestions;
create policy topic_suggestions_insert on public.topic_suggestions for insert
  with check (requester_id = private.current_profile_id() or requester_id is null);
drop policy if exists topic_suggestions_update on public.topic_suggestions;
create policy topic_suggestions_update on public.topic_suggestions for update to authenticated
  using (private.is_admin() or assignee_id = private.current_profile_id())
  with check (private.is_admin() or assignee_id = private.current_profile_id());

drop policy if exists moderation_requests_select on public.moderation_requests;
create policy moderation_requests_select on public.moderation_requests for select to authenticated using (
  private.is_admin() or submitted_by = private.current_profile_id()
);
drop policy if exists moderation_requests_teacher_insert on public.moderation_requests;
create policy moderation_requests_teacher_insert on public.moderation_requests for insert to authenticated
  with check (private.is_teacher() and submitted_by = private.current_profile_id() and status = 'pending');
drop policy if exists moderation_requests_update on public.moderation_requests;
create policy moderation_requests_update on public.moderation_requests for update to authenticated
  using (private.is_admin() or (submitted_by = private.current_profile_id() and status = 'pending'))
  with check (private.is_admin() or (submitted_by = private.current_profile_id() and status = 'withdrawn'));

drop policy if exists memorized_markers_own on public.memorized_markers;
create policy memorized_markers_own on public.memorized_markers for all to authenticated
  using (student_id = private.current_profile_id() or private.is_admin())
  with check (student_id = private.current_profile_id() or private.is_admin());

drop policy if exists quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated using (
  private.is_admin() or student_id = private.current_profile_id()
  or (assignment_id is not null and exists (
    select 1 from public.assignments a where a.id = quiz_attempts.assignment_id and private.owns_class(a.class_id)
  ))
);
drop policy if exists quiz_attempts_own_write on public.quiz_attempts;
create policy quiz_attempts_own_write on public.quiz_attempts for all to authenticated
  using (student_id = private.current_profile_id() or private.is_admin())
  with check (student_id = private.current_profile_id() or private.is_admin());

drop policy if exists flashcard_reviews_select on public.flashcard_reviews;
create policy flashcard_reviews_select on public.flashcard_reviews for select to authenticated using (
  private.is_admin() or student_id = private.current_profile_id()
  or (assignment_id is not null and exists (
    select 1 from public.assignments a where a.id = flashcard_reviews.assignment_id and private.owns_class(a.class_id)
  ))
);
drop policy if exists flashcard_reviews_own_write on public.flashcard_reviews;
create policy flashcard_reviews_own_write on public.flashcard_reviews for all to authenticated
  using (student_id = private.current_profile_id() or private.is_admin())
  with check (student_id = private.current_profile_id() or private.is_admin());

drop policy if exists study_notes_own on public.study_notes;
create policy study_notes_own on public.study_notes for all to authenticated
  using (user_id = private.current_profile_id() or private.is_admin())
  with check (user_id = private.current_profile_id() or private.is_admin());

drop policy if exists mock_exams_own on public.mock_exams;
create policy mock_exams_own on public.mock_exams for all to authenticated
  using (student_id = private.current_profile_id() or private.is_admin())
  with check (student_id = private.current_profile_id() or private.is_admin());

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated
  using (recipient_id = private.current_profile_id() or private.is_admin());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated
  using (recipient_id = private.current_profile_id() or private.is_admin())
  with check (recipient_id = private.current_profile_id() or private.is_admin());
drop policy if exists notifications_admin_insert on public.notifications;
create policy notifications_admin_insert on public.notifications for insert to authenticated with check (private.is_admin());

drop function if exists public.can_view_scoped_content(text, text[]);
drop function if exists public.is_content_owner(text, text);
drop function if exists public.owns_class(text);
drop function if exists public.is_class_member(text);
drop function if exists public.is_teacher();
drop function if exists public.is_admin();
drop function if exists public.current_user_role();
drop function if exists public.current_profile_id();
