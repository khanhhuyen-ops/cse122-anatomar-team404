import { getConfig } from "./config.js";
import { request } from "./http-client.js";

const api = (path, options) => request(path, {
  ...options, useCache: false, config: { ...getConfig(), mode: "cloud" },
});

export const readAdminRows = (table, filters = {}) =>
  api("/rest/v1/" + table, { query: new URLSearchParams(filters) });

export const callAdmin = (name, body = {}) =>
  api("/rest/v1/rpc/" + name, { method: "POST", body });

export const createCloudAccount = (body) =>
  api("/functions/v1/anatomar-admin", { method: "POST", body });

export function saveAdminRow(table, id, body, previousUpdate) {
  const query = id ? new URLSearchParams({ id: "eq." + id }) : undefined;
  if (id && previousUpdate) query.set("updated_at", "eq." + previousUpdate);
  return api("/rest/v1/" + table, {
    method: id ? "PATCH" : "POST", query, body, headers: { Prefer: "return=representation" },
  });
}
