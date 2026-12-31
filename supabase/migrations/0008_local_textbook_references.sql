begin;

-- Keep the citation labels. Match only the exact retired Drive URL by its fingerprint.
update public.content_versions as version
set questions = (
  select jsonb_agg(
    case when md5(entry #>> '{reference,url}') = '814863f37f2a12cf2c48c15f7326cea4'
      then entry #- '{reference,url}' else entry end order by position
  )
  from jsonb_array_elements(version.questions) with ordinality as entries(entry, position)
)
where version.content_type = 'quiz'
  and jsonb_typeof(version.questions) = 'array'
  and exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(version.questions) = 'array'
      then version.questions else '[]'::jsonb end) entries(entry)
    where md5(entry #>> '{reference,url}') = '814863f37f2a12cf2c48c15f7326cea4'
  );

update public.content_versions as version
set cards = (
  select jsonb_agg(
    case when md5(entry #>> '{reference,url}') = '814863f37f2a12cf2c48c15f7326cea4'
      then entry #- '{reference,url}' else entry end order by position
  )
  from jsonb_array_elements(version.cards) with ordinality as entries(entry, position)
)
where version.content_type = 'flash'
  and jsonb_typeof(version.cards) = 'array'
  and exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(version.cards) = 'array'
      then version.cards else '[]'::jsonb end) entries(entry)
    where md5(entry #>> '{reference,url}') = '814863f37f2a12cf2c48c15f7326cea4'
  );

commit;
