begin;

create table public.teaching_view_presets (
  teacher_id text not null references public.profiles(id) on delete cascade,
  lesson_key text not null check (char_length(lesson_key) between 1 and 160),
  preset jsonb not null check (
    jsonb_typeof(preset) = 'object' and octet_length(preset::text) <= 12000
    and coalesce(preset->>'viewerType', '') in ('svg', 'atlas3d', 'organ3d')
  ),
  primary key (teacher_id, lesson_key)
);

alter table public.teaching_view_presets enable row level security;
revoke all on public.teaching_view_presets from public, anon, authenticated;
grant select, insert, update on public.teaching_view_presets to authenticated;
create policy teaching_view_presets_teacher on public.teaching_view_presets
  for all to authenticated
  using (private.is_teacher() and teacher_id = private.current_profile_id())
  with check (private.is_teacher() and teacher_id = private.current_profile_id());

commit;
