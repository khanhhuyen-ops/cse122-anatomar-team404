begin;

-- App writes use scoped classroom, quiz, and review RPCs. In particular, a
-- client must not fabricate a graded attempt using a legacy identifier.
revoke insert, update, delete on public.classes, public.class_members,
  public.quiz_attempts, public.flashcard_reviews, public.memorized_markers
  from anon, authenticated;

commit;
