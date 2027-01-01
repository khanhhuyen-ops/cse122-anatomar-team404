begin;

create function private.apply_initial_teacher_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Auth writes app metadata after INSERT in the same administrative creation transaction.
  -- A later metadata update must not replace changes made through account management.
  update public.profiles
    set role = 'teacher'
    where auth_user_id = new.id
      and id = 'auth.' || new.id::text
      and role = 'student'
      and created_at = transaction_timestamp();
  return new;
end;
$$;

revoke all on function private.apply_initial_teacher_role() from public, anon, authenticated;
create trigger on_auth_teacher_metadata_written
  after update of raw_app_meta_data on auth.users
  for each row
  when (
    new.raw_app_meta_data ->> 'anatomar_initial_role' = 'teacher'
    and old.raw_app_meta_data ->> 'anatomar_initial_role' is distinct from 'teacher'
  )
  execute function private.apply_initial_teacher_role();

commit;
