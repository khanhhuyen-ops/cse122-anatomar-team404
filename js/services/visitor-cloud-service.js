import { getConfig } from "./config.js";
import { request } from "./http-client.js";

const sampleIds = new Set([
  "asset.heart-model", "asset.brain-model", "asset.lung-model", "asset.kidney-model",
  "asset.stomach-model", "asset.pancreas-model", "asset.diaphragmatic-breathing",
  "asset.peristalsis", "asset.action-potential-propagation", "asset.cloud.thorax",
]);

const api = (path, options) => request(path, {
  ...options, accessToken: null, config: { ...getConfig(), mode: "cloud" }, useCache: false,
});

export const isPublicSample = (id) => sampleIds.has(id);
export function publicSampleLink(id) {
  const url = new URL("/functions/v1/r2-resource-signer", getConfig().supabaseUrl);
  url.search = new URLSearchParams({ publicSample: id, download: "1" });
  return url.href;
}

export async function publicSampleUrl(id) {
  const result = await api("/functions/v1/r2-resource-signer", {
    query: new URLSearchParams({ publicSample: id }),
  });
  const url = URL.parse(result.url);
  if (url?.protocol !== "https:" || !url.hostname.endsWith(".r2.cloudflarestorage.com") ||
      url.username || url.password) throw new Error("Kho R2 trả về địa chỉ không hợp lệ.");
  return url.href;
}

export const submitVisitorSuggestion = ({ topicType, systemId, organId, kind, requestedName, note }) =>
  api("/rest/v1/rpc/submit_visitor_suggestion", {
    method: "POST", body: { p_topic: topicType, p_system: systemId, p_organ: organId || null,
      p_kind: kind, p_name: requestedName, p_note: note },
  });

export const lookupVisitorSuggestion = (code) => api("/rest/v1/rpc/lookup_visitor_suggestion", {
  method: "POST", body: { p_code: code },
});
