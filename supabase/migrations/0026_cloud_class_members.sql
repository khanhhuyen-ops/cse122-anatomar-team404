begin;

create function public.cloud_class_members(p_class text)
returns table (id text, name text, email text, joined_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if private.current_user_role() is distinct from 'teacher' or not exists (
    select 1 from public.classes c where c.id = p_class and c.teacher_id = private.current_profile_id()
  ) then
    raise exception 'Chỉ giảng viên phụ trách được xem thành viên.' using errcode = '42501';
  end if;
  return query
    select p.id, p.name, p.email, m.joined_at
    from public.class_members m join public.profiles p on p.id = m.student_id
    where m.class_id = p_class
    order by p.name, p.id;
end;
$$;

create function public.cloud_set_class_member(p_class text, p_member text, p_include boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  student text;
begin
  if private.current_user_role() is distinct from 'teacher' then
    raise exception 'Chỉ giảng viên phụ trách được quản lý thành viên.' using errcode = '42501';
  end if;
  perform 1 from public.classes c
    where c.id = p_class and c.teacher_id = private.current_profile_id() and c.status = 'open' for share;
  if not found then
    raise exception 'Không tìm thấy lớp đang mở do bạn phụ trách.' using errcode = 'PT404';
  end if;
  if p_include is null or char_length(btrim(coalesce(p_member, ''))) not between 1 and 254 then
    raise exception 'Kiểm tra thông tin sinh viên.' using errcode = 'PT422';
  end if;
  if p_include then
    select p.id into student from public.profiles p where lower(p.email) = lower(btrim(p_member))
      and p.role = 'student' and p.is_active and p.auth_user_id is not null for share;
    if not found then
      raise exception 'Không tìm thấy tài khoản sinh viên đang hoạt động theo email này.' using errcode = 'PT404';
    end if;
    insert into public.class_members (class_id, student_id) values (p_class, student)
      on conflict (class_id, student_id) do nothing;
  else
    delete from public.class_members where class_id = p_class and student_id = p_member;
  end if;
end;
$$;

revoke all on function public.cloud_class_members(text), public.cloud_set_class_member(text,text,boolean)
  from public, anon;
grant execute on function public.cloud_class_members(text), public.cloud_set_class_member(text,text,boolean)
  to authenticated;

commit;
