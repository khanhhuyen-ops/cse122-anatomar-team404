import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../../assets/data/open-anatomy-catalog.json", import.meta.url), "utf8"));
if (!Array.isArray(catalog.structures) || new URL(catalog.attribution).protocol !== "https:") {
  throw new Error("Danh mục nguồn Atlas không hợp lệ.");
}

const models = [
  { variant: "male", id: "340ad1b3-925c-4c5f-ab28-b24bc6b78739", size: 7614076 },
  { variant: "female", id: "6e2cceb4-023d-43ac-85d0-75753c884f2f", size: 8134732 },
];

const conditions = models.map(({ id, size }) => "(id = '" + id + "' and file_size = " + size + ")").join(" or ");
const enrollments = models.map(({ variant, id }) => "('" + variant + "', '" + id + "', 1)").join(",\n  ");
const catalogLiteral = JSON.stringify(catalog).replaceAll("'", "''");

process.stdout.write(`begin;
do $verify$
begin
  if (select count(*) from public.resources where (${conditions})
      and status = 'published' and resource_type = 'glb' and storage_provider = 'r2'
      and license = 'CC BY 4.0' and revision = 1) <> 2 then
    raise exception 'The verified Atlas resources have not been uploaded.';
  end if;
end
$verify$;

insert into public.atlas_catalog (id, catalog) values ('default', '${catalogLiteral}'::jsonb)
  on conflict (id) do update set catalog = excluded.catalog;
insert into public.atlas_models (variant, resource_id, revision) values
  ${enrollments}
  on conflict (variant) do update set resource_id = excluded.resource_id, revision = excluded.revision;

-- Promoted Atlas assets become shared system resources.
update public.resources set created_by = null
  where (${conditions}) and revision = 1 and created_by is not null;
commit;
`);
