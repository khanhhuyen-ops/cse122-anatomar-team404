-- AnatomAR Initial Normalized PostgreSQL Schema
-- Compatible with Supabase Free Tier (PostgreSQL 15+)
-- Preserves all stable IDs from db.json (e.g. organ.heart, circulatory, teacher.ma)
-- Security: Never stores plaintext passwords or binary GLB/PDF payloads.

create extension if not exists pgcrypto;

-- Shared updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. USERS & AUTH PROFILES
-- ============================================================================

create table if not exists public.profiles (
  id text primary key,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) >= 2),
  email text not null unique,
  role text not null check (role in ('student', 'teacher', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_auth_user_id on public.profiles(auth_user_id);

-- ============================================================================
-- 2. ANATOMY ATLAS
-- ============================================================================

create table if not exists public.anatomy_sources (
  id text primary key,
  title text not null,
  url text,
  license text,
  parts jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.body_systems (
  id text primary key,
  name_vi text not null,
  name_en text,
  summary text not null default '',
  display_order integer not null default 0,
  source_ids text[] not null default '{}'::text[],
  teacher_id text references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_body_systems_order on public.body_systems(display_order);
create index if not exists idx_body_systems_teacher on public.body_systems(teacher_id);

create table if not exists public.user_preferences (
  user_id text primary key references public.profiles(id) on delete cascade,
  reduced_motion boolean not null default false,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  preferred_system_id text references public.body_systems(id) on delete set null,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.system_subdivisions (
  id text primary key,
  system_id text not null references public.body_systems(id) on delete cascade,
  name_vi text not null,
  parent_id text references public.system_subdivisions(id) on delete set null,
  ta2 jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_system_subdivisions_system on public.system_subdivisions(system_id);
create index if not exists idx_system_subdivisions_parent on public.system_subdivisions(parent_id);

create table if not exists public.organs (
  id text primary key,
  kind text not null,
  name_vi text not null,
  name_en text,
  description_vi text not null default '',
  location_vi text,
  function_vi text,
  classification_note_vi text,
  laterality text,
  ta2 jsonb,
  system_id text references public.body_systems(id) on delete set null,
  system_ids text[] not null default '{}'::text[],
  memberships jsonb not null default '[]'::jsonb,
  parent_id text references public.organs(id) on delete set null,
  variant_of_id text references public.organs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_organs_system on public.organs(system_id);
create index if not exists idx_organs_system_ids on public.organs using gin(system_ids);
create index if not exists idx_organs_kind on public.organs(kind);
create index if not exists idx_organs_parent on public.organs(parent_id);

create table if not exists public.anatomical_relationships (
  id text primary key,
  from_id text not null references public.organs(id) on delete cascade,
  relation_type text not null,
  to_id text not null references public.organs(id) on delete cascade,
  source_id text references public.anatomy_sources(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (from_id, relation_type, to_id)
);

create index if not exists idx_anatomical_relationships_from on public.anatomical_relationships(from_id);
create index if not exists idx_anatomical_relationships_to on public.anatomical_relationships(to_id);

create table if not exists public.visual_layers (
  id text primary key,
  name_vi text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.anatomy_reference_assets (
  id text primary key,
  path text not null,
  sha256 text not null,
  mesh_nodes integer not null default 0 check (mesh_nodes >= 0),
  visual_layer_id text references public.visual_layers(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reference_assets_layer on public.anatomy_reference_assets(visual_layer_id);

create table if not exists public.anatomy_prototype_bindings (
  organ_id text primary key references public.organs(id) on delete cascade,
  surfaces text[] not null default '{}'::text[],
  status text not null default 'prototype',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 3. 3D MODELS & MEDIA METADATA (No binary GLB/PDF blobs in DB)
-- ============================================================================

create table if not exists public.organ_models (
  id text primary key,
  organ_id text references public.organs(id) on delete set null,
  kind text not null check (kind in ('image', 'svg', 'model', 'pdf', 'video')),
  title text not null,
  path text not null default '',
  poster text,
  source_url text not null default '',
  author text not null default '',
  license text not null default '',
  license_url text,
  changes text,
  rights_status text,
  alt_text text not null default '',
  public_use_allowed boolean not null default false,
  mesh_name text not null default '',
  status text not null default 'ready' check (status in ('ready', 'archived', 'pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_organ_models_organ on public.organ_models(organ_id);
create index if not exists idx_organ_models_kind_status on public.organ_models(kind, status);

-- ============================================================================
-- 4. CONTENT & VERSIONING
-- ============================================================================

create table if not exists public.organ_lessons (
  id text primary key,
  owner_id text not null references public.profiles(id) on delete restrict,
  organ_id text references public.organs(id) on delete set null,
  published_version_id text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_organ_lessons_owner on public.organ_lessons(owner_id);
create index if not exists idx_organ_lessons_organ on public.organ_lessons(organ_id);

create table if not exists public.visual_lessons (
  id text primary key,
  owner_id text not null references public.profiles(id) on delete restrict,
  published_version_id text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_visual_lessons_owner on public.visual_lessons(owner_id);

create table if not exists public.quizzes (
  id text primary key,
  owner_id text not null references public.profiles(id) on delete restrict,
  published_version_id text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quizzes_owner on public.quizzes(owner_id);

create table if not exists public.flashcard_groups (
  id text primary key,
  owner_id text not null references public.profiles(id) on delete restrict,
  published_version_id text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_flashcard_groups_owner on public.flashcard_groups(owner_id);

create table if not exists public.content_versions (
  id text primary key,
  content_type text not null check (content_type in ('organ', 'visual', 'quiz', 'flash')),
  content_id text not null,
  version_number integer not null default 1 check (version_number >= 1),
  state text not null check (state in ('draft', 'pending', 'published', 'rejected', 'archived', 'superseded')),
  visibility text not null check (visibility in ('public', 'students', 'class', 'private')),
  class_ids text[] not null default '{}'::text[],
  title text not null,
  system_id text references public.body_systems(id) on delete set null,
  organ_id text references public.organs(id) on delete set null,
  location text,
  function_text text,
  anatomy text,
  source_url text,
  resources jsonb not null default '[]'::jsonb,
  svg jsonb,
  annotations jsonb,
  questions jsonb,
  cards jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type, content_id, version_number)
);

create index if not exists idx_content_versions_lookup on public.content_versions(content_type, content_id);
create index if not exists idx_content_versions_state on public.content_versions(state);
create index if not exists idx_content_versions_visibility on public.content_versions(visibility);
create index if not exists idx_content_versions_system on public.content_versions(system_id);
create index if not exists idx_content_versions_organ on public.content_versions(organ_id);
create index if not exists idx_content_versions_class_ids on public.content_versions using gin(class_ids);

-- ============================================================================
-- 5. TEACHING, CLASSES, ASSIGNMENTS, Q&A & MODERATION
-- ============================================================================

create table if not exists public.classes (
  id text primary key,
  name text not null,
  description text,
  teacher_id text not null references public.profiles(id) on delete restrict,
  join_code text not null unique,
  status text not null default 'open' check (status in ('open', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_classes_teacher on public.classes(teacher_id);
create index if not exists idx_classes_status on public.classes(status);

create table if not exists public.class_members (
  class_id text not null references public.classes(id) on delete cascade,
  student_id text not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create index if not exists idx_class_members_student on public.class_members(student_id);

create table if not exists public.assignments (
  id text primary key,
  class_id text not null references public.classes(id) on delete cascade,
  title text not null,
  description text not null default '',
  starts_at timestamptz,
  assigned_at timestamptz not null default now(),
  due_at timestamptz,
  status text not null default 'assigned' check (status in ('draft', 'assigned', 'closed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_class on public.assignments(class_id);
create index if not exists idx_assignments_status on public.assignments(status);

create table if not exists public.assignment_items (
  id text primary key,
  assignment_id text not null references public.assignments(id) on delete cascade,
  item_order integer not null default 0,
  item_type text not null,
  kind text not null,
  content_id text not null,
  version_id text,
  version_number integer,
  resource_id text,
  system_id text references public.body_systems(id) on delete set null,
  system_ids text[] not null default '{}'::text[],
  title text not null,
  pages text,
  minimum_score integer check (minimum_score is null or (minimum_score >= 0 and minimum_score <= 100)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignment_items_assignment on public.assignment_items(assignment_id);
create index if not exists idx_assignment_items_system on public.assignment_items(system_id);

create table if not exists public.assignment_progress (
  id text primary key,
  student_id text not null references public.profiles(id) on delete cascade,
  assignment_id text not null references public.assignments(id) on delete cascade,
  item_id text not null references public.assignment_items(id) on delete cascade,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, assignment_id, item_id)
);

create index if not exists idx_assignment_progress_student on public.assignment_progress(student_id);
create index if not exists idx_assignment_progress_assignment on public.assignment_progress(assignment_id);

create table if not exists public.lesson_questions (
  id text primary key,
  organ_id text not null references public.organs(id) on delete cascade,
  system_id text references public.body_systems(id) on delete set null,
  version_id text,
  student_id text not null references public.profiles(id) on delete cascade,
  class_id text not null references public.classes(id) on delete cascade,
  question_text text not null check (char_length(trim(question_text)) between 5 and 1000),
  answer text,
  related_id text,
  answered_at timestamptz,
  answered_by text references public.profiles(id) on delete set null,
  is_faq boolean not null default false,
  faq_pinned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lesson_questions_class on public.lesson_questions(class_id);
create index if not exists idx_lesson_questions_organ on public.lesson_questions(organ_id);
create index if not exists idx_lesson_questions_student on public.lesson_questions(student_id);
create index if not exists idx_lesson_questions_faq on public.lesson_questions(class_id, organ_id) where is_faq = true;

create table if not exists public.topic_suggestions (
  id text primary key,
  source text not null default 'student',
  topic_type text not null default 'organ',
  kind text not null default 'theory',
  system_id text references public.body_systems(id) on delete set null,
  organ_id text references public.organs(id) on delete set null,
  requested_name text not null,
  requester_id text references public.profiles(id) on delete set null,
  assignee_id text references public.profiles(id) on delete set null,
  target_content_id text,
  reviewed_by text references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'fulfilled')),
  note text not null default '',
  response_vi text,
  decided_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_topic_suggestions_status on public.topic_suggestions(status);
create index if not exists idx_topic_suggestions_system on public.topic_suggestions(system_id);
create index if not exists idx_topic_suggestions_requester on public.topic_suggestions(requester_id);

create table if not exists public.moderation_requests (
  id text primary key,
  content_id text not null,
  content_type text not null check (content_type in ('organ', 'visual', 'quiz', 'flash')),
  version_id text not null references public.content_versions(id) on delete cascade,
  compared_version_id text,
  submitted_by text not null references public.profiles(id) on delete restrict,
  reviewed_by text references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected', 'withdrawn')),
  review_reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_moderation_requests_status on public.moderation_requests(status);
create index if not exists idx_moderation_requests_version on public.moderation_requests(version_id);

-- ============================================================================
-- 6. STUDY PROGRESS, PERSONALIZATION, NOTIFICATIONS & SETTINGS
-- ============================================================================

create table if not exists public.memorized_markers (
  id text primary key,
  student_id text not null references public.profiles(id) on delete cascade,
  organ_id text not null references public.organs(id) on delete cascade,
  active boolean not null default true,
  marked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, organ_id)
);

create index if not exists idx_memorized_markers_student on public.memorized_markers(student_id);
create index if not exists idx_memorized_markers_organ on public.memorized_markers(organ_id);

create table if not exists public.quiz_attempts (
  id text primary key,
  student_id text not null references public.profiles(id) on delete cascade,
  quiz_id text references public.quizzes(id) on delete set null,
  version_id text,
  assignment_id text references public.assignments(id) on delete set null,
  item_id text,
  title text not null default '',
  system_id text references public.body_systems(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'submitted')),
  submitted_at timestamptz,
  current_index integer not null default 0,
  question_order jsonb,
  option_orders jsonb,
  answers jsonb not null default '{}'::jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quiz_attempts_student on public.quiz_attempts(student_id);
create index if not exists idx_quiz_attempts_quiz on public.quiz_attempts(quiz_id);
create index if not exists idx_quiz_attempts_assignment on public.quiz_attempts(assignment_id);

create table if not exists public.flashcard_reviews (
  id text primary key,
  student_id text not null references public.profiles(id) on delete cascade,
  group_id text references public.flashcard_groups(id) on delete set null,
  version_id text,
  assignment_id text references public.assignments(id) on delete set null,
  item_id text,
  title text not null default '',
  system_id text references public.body_systems(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'completed')),
  current_index integer not null default 0,
  card_ids text[] not null default '{}'::text[],
  ratings jsonb not null default '{}'::jsonb,
  rated_at jsonb not null default '{}'::jsonb,
  focus text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_flashcard_reviews_student on public.flashcard_reviews(student_id);
create index if not exists idx_flashcard_reviews_group on public.flashcard_reviews(group_id);
create index if not exists idx_flashcard_reviews_assignment on public.flashcard_reviews(assignment_id);

create table if not exists public.study_notes (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  kind text not null,
  target_id text not null,
  system_id text references public.body_systems(id) on delete set null,
  system_ids text[] not null default '{}'::text[],
  title text not null default '',
  note text not null default '' check (char_length(note) <= 600),
  flagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, target_id)
);

create index if not exists idx_study_notes_user on public.study_notes(user_id);
create index if not exists idx_study_notes_flagged on public.study_notes(user_id) where flagged = true;

-- Mock exams are strictly separated from class assignment grades
create table if not exists public.mock_exams (
  id text primary key,
  student_id text not null references public.profiles(id) on delete cascade,
  mode text not null default 'mock' check (mode = 'mock'),
  title text not null default '',
  system_ids text[] not null default '{}'::text[],
  system_names text[] not null default '{}'::text[],
  requested_count integer not null default 10,
  duration_minutes integer not null default 10,
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  submitted_at timestamptz,
  auto_submitted boolean not null default false,
  status text not null default 'open' check (status in ('open', 'submitted')),
  current_index integer not null default 0,
  answers jsonb not null default '{}'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mock_exams_student on public.mock_exams(student_id);
create index if not exists idx_mock_exams_status on public.mock_exams(student_id, status);

create table if not exists public.notifications (
  id text primary key,
  recipient_id text not null references public.profiles(id) on delete cascade,
  event text not null default 'general',
  entity_id text,
  assignment_id text references public.assignments(id) on delete set null,
  title text,
  message text,
  href text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications(recipient_id, created_at desc);

create table if not exists public.public_settings (
  id text primary key default 'default' check (id = 'default'),
  featured_system_ids text[] not null default '{}'::text[],
  featured_organ_ids text[] not null default '{}'::text[],
  featured_asset_ids text[] not null default '{}'::text[],
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_preferences', 'anatomy_sources', 'body_systems',
    'system_subdivisions', 'organs', 'visual_layers', 'anatomy_reference_assets',
    'anatomy_prototype_bindings', 'organ_models', 'organ_lessons', 'visual_lessons',
    'quizzes', 'flashcard_groups', 'content_versions', 'classes', 'assignments',
    'assignment_items', 'assignment_progress', 'lesson_questions', 'topic_suggestions',
    'moderation_requests', 'memorized_markers', 'quiz_attempts', 'flashcard_reviews',
    'study_notes', 'mock_exams', 'notifications', 'public_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end;
$$;
