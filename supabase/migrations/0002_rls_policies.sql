-- AnatomAR Row Level Security (RLS) Policies
-- Principle of least privilege: every table has RLS enabled.
-- Anonymized class FAQ view hides student_id from classmates.

-- ============================================================================
-- 1. SECURITY-DEFINER HELPER FUNCTIONS
-- ============================================================================

create or replace function public.current_profile_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles
  where auth_user_id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles
  where auth_user_id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'teacher', false);
$$;

create or replace function public.is_class_member(p_class_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.class_id = p_class_id
      and cm.student_id = public.current_profile_id()
      and c.status = 'open'
  );
$$;

create or replace function public.owns_class(p_class_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.classes c
    where c.id = p_class_id
      and c.teacher_id = public.current_profile_id()
  );
$$;

create or replace function public.can_view_scoped_content(p_visibility text, p_class_ids text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when public.is_admin() then true
      when p_visibility = 'public' then true
      when p_visibility = 'students' then public.current_profile_id() is not null
      when p_visibility = 'class' then exists (
        select 1
        from unnest(coalesce(p_class_ids, '{}'::text[])) as cid
        where public.is_class_member(cid) or public.owns_class(cid)
      )
      else false
    end;
$$;

create or replace function public.is_content_owner(p_content_type text, p_content_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case p_content_type
    when 'organ' then exists (select 1 from public.organ_lessons where id = p_content_id and owner_id = public.current_profile_id())
    when 'visual' then exists (select 1 from public.visual_lessons where id = p_content_id and owner_id = public.current_profile_id())
    when 'quiz' then exists (select 1 from public.quizzes where id = p_content_id and owner_id = public.current_profile_id())
    when 'flash' then exists (select 1 from public.flashcard_groups where id = p_content_id and owner_id = public.current_profile_id())
    else false
  end;
$$;

-- ============================================================================
-- 2. ENABLE RLS ON EVERY TABLE
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.anatomy_sources enable row level security;
alter table public.body_systems enable row level security;
alter table public.system_subdivisions enable row level security;
alter table public.organs enable row level security;
alter table public.anatomical_relationships enable row level security;
alter table public.visual_layers enable row level security;
alter table public.anatomy_reference_assets enable row level security;
alter table public.anatomy_prototype_bindings enable row level security;
alter table public.organ_models enable row level security;
alter table public.organ_lessons enable row level security;
alter table public.visual_lessons enable row level security;
alter table public.quizzes enable row level security;
alter table public.flashcard_groups enable row level security;
alter table public.content_versions enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_items enable row level security;
alter table public.assignment_progress enable row level security;
alter table public.lesson_questions enable row level security;
alter table public.topic_suggestions enable row level security;
alter table public.moderation_requests enable row level security;
alter table public.memorized_markers enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.flashcard_reviews enable row level security;
alter table public.study_notes enable row level security;
alter table public.mock_exams enable row level security;
alter table public.notifications enable row level security;
alter table public.public_settings enable row level security;

-- ============================================================================
-- 3. PROFILES & PREFERENCES (No role self-escalation)
-- ============================================================================

create policy profiles_select on public.profiles
  for select using (
    id = public.current_profile_id()
    or public.is_admin()
    or (
      public.is_teacher()
      and exists (
        select 1
        from public.class_members cm
        join public.classes c on c.id = cm.class_id
        where cm.student_id = profiles.id
          and c.teacher_id = public.current_profile_id()
      )
    )
  );

create policy profiles_update_self on public.profiles
  for update
  using (id = public.current_profile_id())
  with check (
    id = public.current_profile_id()
    and role = (select role from public.profiles where id = public.current_profile_id())
    and is_active = (select is_active from public.profiles where id = public.current_profile_id())
  );

create policy profiles_admin_all on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

create policy user_preferences_own on public.user_preferences
  for all
  using (user_id = public.current_profile_id() or public.is_admin())
  with check (user_id = public.current_profile_id() or public.is_admin());

-- ============================================================================
-- 4. PUBLIC ANATOMY ATLAS & SETTINGS (Public read, admin write)
-- ============================================================================

create policy anatomy_sources_read on public.anatomy_sources for select using (true);
create policy anatomy_sources_admin on public.anatomy_sources for all using (public.is_admin()) with check (public.is_admin());

create policy body_systems_read on public.body_systems for select using (true);
create policy body_systems_admin on public.body_systems for all using (public.is_admin()) with check (public.is_admin());

create policy system_subdivisions_read on public.system_subdivisions for select using (true);
create policy system_subdivisions_admin on public.system_subdivisions for all using (public.is_admin()) with check (public.is_admin());

create policy organs_read on public.organs for select using (true);
create policy organs_admin on public.organs for all using (public.is_admin()) with check (public.is_admin());

create policy anatomical_relationships_read on public.anatomical_relationships for select using (true);
create policy anatomical_relationships_admin on public.anatomical_relationships for all using (public.is_admin()) with check (public.is_admin());

create policy visual_layers_read on public.visual_layers for select using (true);
create policy visual_layers_admin on public.visual_layers for all using (public.is_admin()) with check (public.is_admin());

create policy anatomy_reference_assets_read on public.anatomy_reference_assets for select using (true);
create policy anatomy_reference_assets_admin on public.anatomy_reference_assets for all using (public.is_admin()) with check (public.is_admin());

create policy anatomy_prototype_bindings_read on public.anatomy_prototype_bindings for select using (true);
create policy anatomy_prototype_bindings_admin on public.anatomy_prototype_bindings for all using (public.is_admin()) with check (public.is_admin());

create policy public_settings_read on public.public_settings for select using (true);
create policy public_settings_admin on public.public_settings for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- 5. ORGAN MODELS (Public reads ready public assets, admin manages library)
-- ============================================================================

create policy organ_models_read on public.organ_models
  for select using (
    (status = 'ready' and public_use_allowed = true)
    or public.is_teacher()
    or public.is_admin()
  );

create policy organ_models_admin on public.organ_models
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- 6. CONTENT & VERSIONS
-- ============================================================================

create policy organ_lessons_select on public.organ_lessons
  for select using (
    owner_id = public.current_profile_id()
    or public.is_admin()
    or (archived_at is null and published_version_id is not null and exists (
      select 1 from public.content_versions cv
      where cv.id = organ_lessons.published_version_id
        and cv.state = 'published'
        and public.can_view_scoped_content(cv.visibility, cv.class_ids)
    ))
  );
create policy organ_lessons_teacher_write on public.organ_lessons
  for all
  using (owner_id = public.current_profile_id() or public.is_admin())
  with check ((public.is_teacher() and owner_id = public.current_profile_id()) or public.is_admin());

create policy visual_lessons_select on public.visual_lessons
  for select using (
    owner_id = public.current_profile_id()
    or public.is_admin()
    or (archived_at is null and published_version_id is not null and exists (
      select 1 from public.content_versions cv
      where cv.id = visual_lessons.published_version_id
        and cv.state = 'published'
        and public.can_view_scoped_content(cv.visibility, cv.class_ids)
    ))
  );
create policy visual_lessons_teacher_write on public.visual_lessons
  for all
  using (owner_id = public.current_profile_id() or public.is_admin())
  with check ((public.is_teacher() and owner_id = public.current_profile_id()) or public.is_admin());

create policy quizzes_select on public.quizzes
  for select using (
    owner_id = public.current_profile_id()
    or public.is_admin()
    or (archived_at is null and published_version_id is not null and exists (
      select 1 from public.content_versions cv
      where cv.id = quizzes.published_version_id
        and cv.state = 'published'
        and public.can_view_scoped_content(cv.visibility, cv.class_ids)
    ))
  );
create policy quizzes_teacher_write on public.quizzes
  for all
  using (owner_id = public.current_profile_id() or public.is_admin())
  with check ((public.is_teacher() and owner_id = public.current_profile_id()) or public.is_admin());

create policy flashcard_groups_select on public.flashcard_groups
  for select using (
    owner_id = public.current_profile_id()
    or public.is_admin()
    or (archived_at is null and published_version_id is not null and exists (
      select 1 from public.content_versions cv
      where cv.id = flashcard_groups.published_version_id
        and cv.state = 'published'
        and public.can_view_scoped_content(cv.visibility, cv.class_ids)
    ))
  );
create policy flashcard_groups_teacher_write on public.flashcard_groups
  for all
  using (owner_id = public.current_profile_id() or public.is_admin())
  with check ((public.is_teacher() and owner_id = public.current_profile_id()) or public.is_admin());

create policy content_versions_select on public.content_versions
  for select using (
    public.is_admin()
    or public.is_content_owner(content_type, content_id)
    or (state = 'published' and public.can_view_scoped_content(visibility, class_ids))
  );

create policy content_versions_teacher_write on public.content_versions
  for all
  using (public.is_admin() or public.is_content_owner(content_type, content_id))
  with check (
    public.is_admin()
    or (
      public.is_teacher()
      and public.is_content_owner(content_type, content_id)
      and state in ('draft', 'pending')
    )
  );

-- ============================================================================
-- 7. CLASSES, MEMBERSHIPS & ASSIGNMENTS
-- ============================================================================

create policy classes_select on public.classes
  for select using (
    public.is_admin()
    or teacher_id = public.current_profile_id()
    or public.is_class_member(id)
  );
create policy classes_teacher_write on public.classes
  for all
  using (public.is_admin() or teacher_id = public.current_profile_id())
  with check (public.is_admin() or (public.is_teacher() and teacher_id = public.current_profile_id()));

create policy class_members_select on public.class_members
  for select using (
    public.is_admin()
    or student_id = public.current_profile_id()
    or public.owns_class(class_id)
  );
create policy class_members_manage on public.class_members
  for all
  using (public.is_admin() or public.owns_class(class_id))
  with check (public.is_admin() or public.owns_class(class_id));

create policy assignments_select on public.assignments
  for select using (
    public.is_admin()
    or public.owns_class(class_id)
    or public.is_class_member(class_id)
  );
create policy assignments_teacher_write on public.assignments
  for all
  using (public.is_admin() or public.owns_class(class_id))
  with check (public.is_admin() or public.owns_class(class_id));

create policy assignment_items_select on public.assignment_items
  for select using (
    exists (
      select 1 from public.assignments a
      where a.id = assignment_items.assignment_id
        and (public.is_admin() or public.owns_class(a.class_id) or public.is_class_member(a.class_id))
    )
  );
create policy assignment_items_teacher_write on public.assignment_items
  for all
  using (
    exists (
      select 1 from public.assignments a
      where a.id = assignment_items.assignment_id
        and (public.is_admin() or public.owns_class(a.class_id))
    )
  )
  with check (
    exists (
      select 1 from public.assignments a
      where a.id = assignment_items.assignment_id
        and (public.is_admin() or public.owns_class(a.class_id))
    )
  );

create policy assignment_progress_select on public.assignment_progress
  for select using (
    public.is_admin()
    or student_id = public.current_profile_id()
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_progress.assignment_id
        and public.owns_class(a.class_id)
    )
  );
create policy assignment_progress_student_write on public.assignment_progress
  for insert
  with check (student_id = public.current_profile_id());
create policy assignment_progress_student_update on public.assignment_progress
  for update
  using (student_id = public.current_profile_id() or public.is_admin())
  with check (student_id = public.current_profile_id() or public.is_admin());

-- ============================================================================
-- 8. LESSON QUESTIONS, CLASS FAQS (ANONYMIZED VIEW), SUGGESTIONS & MODERATION
-- ============================================================================

create policy lesson_questions_select on public.lesson_questions
  for select using (
    public.is_admin()
    or student_id = public.current_profile_id()
    or public.owns_class(class_id)
  );

create policy lesson_questions_student_insert on public.lesson_questions
  for insert
  with check (
    student_id = public.current_profile_id()
    and public.is_class_member(class_id)
    and is_faq = false
    and answer is null
    and answered_at is null
  );

create policy lesson_questions_teacher_update on public.lesson_questions
  for update
  using (public.is_admin() or public.owns_class(class_id))
  with check (public.is_admin() or public.owns_class(class_id));

-- Anonymized FAQ view for classmates (hides student_id completely)
create or replace view public.class_lesson_faqs
with (security_invoker = false)
as
select
  lq.id,
  lq.class_id,
  c.name as class_name,
  lq.organ_id,
  lq.system_id,
  lq.version_id,
  lq.question_text,
  lq.answer,
  lq.related_id,
  lq.answered_at,
  lq.faq_pinned_at
from public.lesson_questions lq
join public.classes c on c.id = lq.class_id
where lq.is_faq = true
  and lq.answered_at is not null
  and lq.answer is not null
  and c.status = 'open'
  and (
    public.is_admin()
    or public.owns_class(lq.class_id)
    or public.is_class_member(lq.class_id)
  );

grant select on public.class_lesson_faqs to authenticated;

create policy topic_suggestions_select on public.topic_suggestions
  for select using (
    public.is_admin()
    or requester_id = public.current_profile_id()
    or assignee_id = public.current_profile_id()
  );
create policy topic_suggestions_insert on public.topic_suggestions
  for insert
  with check (
    requester_id = public.current_profile_id()
    or requester_id is null
  );
create policy topic_suggestions_update on public.topic_suggestions
  for update
  using (public.is_admin() or assignee_id = public.current_profile_id())
  with check (public.is_admin() or assignee_id = public.current_profile_id());

create policy moderation_requests_select on public.moderation_requests
  for select using (
    public.is_admin()
    or submitted_by = public.current_profile_id()
  );
create policy moderation_requests_teacher_insert on public.moderation_requests
  for insert
  with check (
    public.is_teacher()
    and submitted_by = public.current_profile_id()
    and status = 'pending'
  );
create policy moderation_requests_update on public.moderation_requests
  for update
  using (
    public.is_admin()
    or (submitted_by = public.current_profile_id() and status = 'pending')
  )
  with check (
    public.is_admin()
    or (submitted_by = public.current_profile_id() and status = 'withdrawn')
  );

-- ============================================================================
-- 9. PERSONAL STUDY DATA & NOTIFICATIONS (Strictly isolated per user)
-- ============================================================================

create policy memorized_markers_own on public.memorized_markers
  for all
  using (student_id = public.current_profile_id() or public.is_admin())
  with check (student_id = public.current_profile_id() or public.is_admin());

create policy quiz_attempts_select on public.quiz_attempts
  for select using (
    public.is_admin()
    or student_id = public.current_profile_id()
    or (
      assignment_id is not null
      and exists (
        select 1 from public.assignments a
        where a.id = quiz_attempts.assignment_id
          and public.owns_class(a.class_id)
      )
    )
  );
create policy quiz_attempts_own_write on public.quiz_attempts
  for all
  using (student_id = public.current_profile_id() or public.is_admin())
  with check (student_id = public.current_profile_id() or public.is_admin());

create policy flashcard_reviews_select on public.flashcard_reviews
  for select using (
    public.is_admin()
    or student_id = public.current_profile_id()
    or (
      assignment_id is not null
      and exists (
        select 1 from public.assignments a
        where a.id = flashcard_reviews.assignment_id
          and public.owns_class(a.class_id)
      )
    )
  );
create policy flashcard_reviews_own_write on public.flashcard_reviews
  for all
  using (student_id = public.current_profile_id() or public.is_admin())
  with check (student_id = public.current_profile_id() or public.is_admin());

create policy study_notes_own on public.study_notes
  for all
  using (user_id = public.current_profile_id() or public.is_admin())
  with check (user_id = public.current_profile_id() or public.is_admin());

create policy mock_exams_own on public.mock_exams
  for all
  using (student_id = public.current_profile_id() or public.is_admin())
  with check (student_id = public.current_profile_id() or public.is_admin());

create policy notifications_select_own on public.notifications
  for select using (recipient_id = public.current_profile_id() or public.is_admin());
create policy notifications_update_own on public.notifications
  for update
  using (recipient_id = public.current_profile_id() or public.is_admin())
  with check (recipient_id = public.current_profile_id() or public.is_admin());
create policy notifications_admin_insert on public.notifications
  for insert with check (public.is_admin());
