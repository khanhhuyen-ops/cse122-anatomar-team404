begin;

-- Only the verified whole-body assets enrolled by deployment are public.
create table public.atlas_models (
  variant text primary key check (variant in ('male', 'female')),
  resource_id uuid not null unique references public.resources(id) on delete cascade,
  revision integer not null check (revision > 0)
);
create table public.atlas_catalog (
  id text primary key check (id = 'default'),
  catalog jsonb not null check (
    jsonb_typeof(catalog) = 'object'
    and jsonb_typeof(catalog->'structures') = 'array'
  )
);

alter table public.atlas_models enable row level security;
alter table public.atlas_catalog enable row level security;
revoke all on public.atlas_models, public.atlas_catalog from public, anon, authenticated;
grant select on public.atlas_models to service_role;
grant select on public.atlas_catalog to anon, authenticated, service_role;
create policy atlas_catalog_public on public.atlas_catalog for select to anon, authenticated using (true);

commit;
