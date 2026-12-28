-- Allow assignment_progress.completed_at to be NULL for started/in-progress items
-- (matches db.json where uncompleted items have completedAt: null).

alter table public.assignment_progress
  alter column completed_at drop not null,
  alter column completed_at drop default;
