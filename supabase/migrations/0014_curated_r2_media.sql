begin;

alter table public.organ_models
  add column if not exists r2_key text,
  add column if not exists r2_sha256 text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.organ_models'::regclass
      and conname = 'organ_models_curated_r2_pair'
  ) then
    alter table public.organ_models
      add constraint organ_models_curated_r2_pair check (
    (r2_key is null and r2_sha256 is null) or
    (r2_key is not null and r2_sha256 is not null and r2_sha256 ~ '^[a-f0-9]{64}$'
      and r2_key ~ ('^resources/curated/' || r2_sha256 || '\.(glb|svg|mp4)$'))
      );
  end if;
end;
$$;

grant select (id, path, license, status, public_use_allowed, r2_key, r2_sha256),
  update (r2_key, r2_sha256) on public.organ_models to service_role;

-- Keep the archived legacy catalog entry. This is a separately credited demo diagram.
insert into public.organ_models (id, organ_id, kind, title, path, source_url, author, license, license_url,
  alt_text, public_use_allowed, status)
values ('asset.cloud.thorax', (select id from public.organs where id = 'organ.heart'),
  'svg', 'Sơ đồ lồng ngực', 'assets/organ-svg/thorax.svg',
  'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy',
  'AnatomAR, sơ đồ giản lược tham khảo OpenStax §19.1', 'CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'Sơ đồ mặt trước của lồng ngực với tim nằm giữa hai phổi.', true, 'ready')
on conflict (id) do nothing;

commit;
