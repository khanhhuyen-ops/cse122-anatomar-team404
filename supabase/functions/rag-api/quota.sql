begin;

create table if not exists private.anatomar_rag_quota (
  mode text not null check (mode in ('demo', 'cloud')),
  usage_day date not null,
  caller text not null,
  calls integer not null check (calls > 0),
  primary key (mode, usage_day, caller)
);

revoke all on private.anatomar_rag_quota from public, anon, authenticated;
alter table private.anatomar_rag_quota enable row level security;

create or replace function public.anatomar_rag_take_budget(p_mode text, p_caller text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  total_limit integer;
  caller_limit integer;
begin
  if p_mode is null or p_mode not in ('demo', 'cloud')
    or p_caller is null or p_caller !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  total_limit := case when p_mode = 'demo' then 100 else 300 end;
  caller_limit := case when p_mode = 'demo' then 15 else 40 end;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('anatomar-rag-daily-quota'), pg_catalog.hashtext(p_mode)
  );

  if exists (
    select from private.anatomar_rag_quota q
    where q.mode = p_mode and q.usage_day = today
      and ((q.caller = '*' and q.calls >= total_limit)
        or (q.caller = p_caller and q.calls >= caller_limit))
  ) then
    return false;
  end if;

  delete from private.anatomar_rag_quota q
    where q.mode = p_mode and q.usage_day < today - 7;
  insert into private.anatomar_rag_quota as q (mode, usage_day, caller, calls)
    values (p_mode, today, '*', 1), (p_mode, today, p_caller, 1)
    on conflict (mode, usage_day, caller) do update set calls = q.calls + 1;
  return true;
end;
$$;

revoke all on function public.anatomar_rag_take_budget(text, text) from public, anon, authenticated;
grant execute on function public.anatomar_rag_take_budget(text, text) to service_role;

notify pgrst, 'reload schema';

commit;
