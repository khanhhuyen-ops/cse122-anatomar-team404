-- Automatically create a public.profiles row when a new user registers via Supabase Auth.
-- Security:
--   1. ALWAYS assigns role = 'student' (never trusts raw_user_meta_data for roles).
--   2. NEVER auto-links public signups to pre-seeded profiles (prevents claiming teacher/admin emails).

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_email text;
begin
  v_email := lower(trim(coalesce(new.email, '')));
  if v_email = '' then
    return new;
  end if;

  v_name := trim(coalesce(new.raw_user_meta_data ->> 'name', split_part(v_email, '@', 1)));
  if char_length(v_name) < 2 then
    v_name := 'Sinh viên';
  end if;

  if exists (select 1 from public.profiles where lower(email) = v_email) then
    return new;
  end if;

  insert into public.profiles (id, auth_user_id, name, email, role, is_active, created_at, updated_at)
  values (
    'auth.' || new.id::text,
    new.id,
    v_name,
    v_email,
    'student',
    true,
    now(),
    now()
  )
  on conflict (auth_user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();
