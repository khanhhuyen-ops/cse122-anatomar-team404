import { getConfig } from "./config.js";
import { request } from "./http-client.js";
import { markCloudVerified } from "./mode-state.js";

const config = () => ({ ...getConfig(), mode: "cloud" });

export async function loadAtlasCatalog() {
  const rows = await request("/rest/v1/atlas_catalog", {
    query: new URLSearchParams({ select: "catalog", id: "eq.default" }),
    config: config(),
  });
  const catalog = rows[0]?.catalog;
  if (!Array.isArray(catalog?.structures)) throw new Error("Chưa công bố danh mục Atlas.");
  const attribution = URL.parse(catalog.attribution);
  if (attribution?.protocol !== "https:") throw new Error("Nguồn Atlas không hợp lệ.");
  return catalog;
}

async function loadSignedMediaUrl(query) {
  const { url } = await request("/functions/v1/r2-resource-signer", {
    query: new URLSearchParams(query),
    config: config(), useCache: false,
  });
  const model = URL.parse(url);
  if (model?.protocol !== "https:" || !model.hostname.endsWith(".r2.cloudflarestorage.com") ||
      model.username || model.password) throw new Error("URL tài nguyên R2 không hợp lệ.");
  return model.href;
}

export const loadAtlasModelUrl = (variant) => loadSignedMediaUrl({ atlas: variant });
export const loadCuratedMediaUrl = (id) => loadSignedMediaUrl({ media: id });

const search = (path, filters) => request("/rest/v1/" + path, {
  query: new URLSearchParams(filters), config: config(), useCache: false,
});

export async function atlasPublicSettings() {
  const rows = await search("public_settings", {
    select: "featured_system_ids,featured_organ_ids,featured_asset_ids", id: "eq.default",
  });
  return rows[0] || {};
}

export async function publicAnatomy({ featuredOnly = false } = {}) {
  const [systems, organs, settings] = await Promise.all([
    search("body_systems", {
      select: "id,name_vi,summary,display_order,is_public", is_public: "eq.true", order: "display_order.asc,id.asc",
    }),
    search("organs", {
      select: "id,name_vi,name_en,description_vi,location_vi,function_vi,system_id,system_ids,parent_id,ta2", order: "name_vi.asc,id.asc",
    }),
    atlasPublicSettings(),
  ]);
  const featured = settings.featured_system_ids || [];
  const order = new Map(featured.map((id, index) => [id, index]));
  systems.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || a.display_order - b.display_order);
  const visibleSystems = featuredOnly ? systems.filter(({ id }) => order.has(id)) : systems;
  const organOrder = new Map((settings.featured_organ_ids || []).map((id, index) => [id, index]));
  organs.sort((a, b) => (organOrder.get(a.id) ?? Infinity) - (organOrder.get(b.id) ?? Infinity));
  markCloudVerified();
  return {
    systems: visibleSystems.map((row) => ({ id: row.id, nameVi: row.name_vi, summary: row.summary })),
    organs: organs.map((row) => ({
      id: row.id, nameVi: row.name_vi, nameEn: row.name_en, descriptionVi: row.description_vi,
      location: row.location_vi, function: row.function_vi, systemId: row.system_id, systemIds: row.system_ids,
      parentId: row.parent_id, ta2: row.ta2,
    })),
  };
}
