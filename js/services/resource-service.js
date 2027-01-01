import { getConfig, isCloudConfigured } from "./config.js";
import { getCloudSessionUser, signInCloud, signOutCloud } from "./auth-service.js";
import { ApiError, request } from "./http-client.js";
import { loadCuratedMediaUrl } from "./cloud-atlas-service.js";

export const resourceFormats = Object.freeze({
  glb: ["glb", "model/gltf-binary"],
  usdz: ["usdz", "model/vnd.usdz+zip"],
  pdf: ["pdf", "application/pdf"],
  png: ["image", "image/png"],
  jpg: ["image", "image/jpeg"],
  jpeg: ["image", "image/jpeg"],
  webp: ["image", "image/webp"],
  mp4: ["video", "video/mp4"],
});

const config = () => ({ ...getConfig(), mode: "cloud" });
const api = (path, options) => request(path, { ...options, config: config(), useCache: false });
const call = (action, body = {}) => api("/functions/v1/r2-resource-signer", {
  method: "POST", body: { ...body, action }, timeoutMs: 30000,
});

export const resourcesConfigured = () => isCloudConfigured(config());
export const hasResourceSession = () => Boolean(getCloudSessionUser());
export const resourceSignIn = (email, password) => signInCloud(email, password, config());
export const resourceSignOut = () => signOutCloud(config());
export const resourceManager = () => call("session");
export const retryResourceCleanup = () => call("cleanup");

export async function readUploadedHeartPart() {
  const { url } = await call("read-heart-part");
  const file = URL.parse(url);
  if (file?.protocol !== "https:" || !file.hostname.endsWith(".r2.cloudflarestorage.com") ||
      file.username || file.password) throw new Error("Địa chỉ mô hình R2 không hợp lệ.");
  return file.href;
}

export async function modelBundleFileUrl(id, bundleId, versionId, reference) {
  const { url } = await call("read-model-bundle", {
    id, bundleId, versionId, assignmentId: reference?.assignmentId, itemId: reference?.itemId,
  });
  const file = URL.parse(url);
  if (file?.protocol !== "https:" || !file.hostname.endsWith(".r2.cloudflarestorage.com") ||
      file.username || file.password) throw new ApiError("Địa chỉ mô hình R2 không hợp lệ.", { status: 422 });
  return file.href;
}

export function listResources({ organ, system, ids, published = false } = {}) {
  const query = new URLSearchParams({
    select: "id,legacy_model_id,organ_id,system_id,title,description,source_url,author,license,license_url,alt_text,changes,mesh_name,rights_status,resource_type,storage_provider,file_url,thumbnail_url,file_size,mime_type,status,created_by,revision,updated_at,organ_models(r2_key)",
    order: "updated_at.desc,id.asc",
  });
  if (organ) query.set("organ_id", "eq." + organ);
  if (system && !organ) query.set("system_id", "eq." + system);
  if (ids?.length) query.set("id", "in.(" + ids.join(",") + ")");
  if (published) query.set("status", "eq.published");
  return api("/rest/v1/resources", { query });
}

export async function resourceRelations() {
  const [systems, organs] = await Promise.all([
    api("/rest/v1/body_systems", { query: new URLSearchParams({ select: "id,name_vi", order: "name_vi" }) }),
    api("/rest/v1/organs", { query: new URLSearchParams({ select: "id,name_vi,system_id", order: "name_vi" }) }),
  ]);
  return { systems, organs };
}

export function listOrganModelCatalog() {
  return api("/rest/v1/organ_models", { query: new URLSearchParams({
    select: "id,organ_id,title,kind,path,source_url,author,license,license_url,changes,rights_status,alt_text,public_use_allowed,library_public_verified,mesh_name,status,r2_key,updated_at",
    order: "title.asc,id.asc",
  }) });
}

export function libraryLockedResources() {
  return api("/rest/v1/rpc/cloud_library_locked_resources", { method: "POST", body: {} });
}

export function saveLibraryMetadata(entry, fields) {
  return api("/rest/v1/rpc/cloud_save_library_metadata", {
    method: "POST",
    body: { p_id: entry.id, p_catalog: Boolean(entry.catalogOnly), p_previous: entry.updated_at,
      p_catalog_previous: entry.catalog?.updated_at ?? null, p_fields: fields },
  });
}

export function setCatalogArchived(entry, archive) {
  return api("/rest/v1/rpc/cloud_set_catalog_archived", {
    method: "POST", body: { p_id: entry.id, p_previous: entry.updated_at, p_archive: archive },
  });
}

const assetRoot = new URL("../../", import.meta.url);

export async function resourceUrl(entry, slot = "file", { inline = false } = {}) {
  if (slot === "file" && entry.storage_provider === "local_asset" && entry.organ_models?.r2_key) {
    return loadCuratedMediaUrl(entry.legacy_model_id);
  }
  const path = slot === "thumbnail" ? entry.thumbnail_url : entry.file_url;
  const staticAsset = entry.storage_provider === "local_asset" || (slot === "thumbnail" && path?.startsWith("assets/"));
  const raw = staticAsset ? path : (await call("read-resource", { id: entry.id, slot, inline })).url;
  const url = typeof raw === "string" && raw.trim() ? URL.parse(raw, assetRoot) : null;
  const allowed = staticAsset ? url?.href.startsWith(new URL("assets/", assetRoot).href) : url?.protocol === "https:";
  if (!allowed || url.username || url.password) {
    throw new ApiError("Địa chỉ tài nguyên không hợp lệ.", { status: 422 });
  }
  return url.href;
}

function validate(file, slot, type) {
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  const format = ext && Object.hasOwn(resourceFormats, ext) ? resourceFormats[ext] : null;
  const expected = slot === "thumbnail" ? "image" : type;
  const generic = !file.type || file.type === 'application/octet-stream' ||
    (ext === 'usdz' && file.type === 'application/zip');
  if (!format || format[0] !== expected || (!generic && file.type !== format[1])) {
    throw new ApiError("Tệp không đúng định dạng đã chọn.", { status: 422 });
  }
  const limit = slot === "thumbnail" ? 10 : 150;
  if (file.size < 1 || file.size > limit * 1024 ** 2) {
    throw new ApiError(`Dung lượng tối đa là ${limit} MiB mỗi tệp.`, { status: 422 });
  }
  return { name: file.name, size: file.size, mime: format[1] };
}

function put(file, ticket, onProgress) {
  return new Promise((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open("PUT", ticket.uploadUrl);
    upload.timeout = 300000;
    upload.setRequestHeader("Content-Type", ticket.contentType);
    upload.setRequestHeader("If-None-Match", "*");
    upload.upload.onprogress = (event) => onProgress(event.loaded);
    upload.onload = () => {
      if (upload.status === 200) resolve();
      else reject(new ApiError("R2 chưa xác nhận tệp. Hãy thử tải lại.", { status: upload.status || 502 }));
    };
    upload.onerror = upload.ontimeout = upload.onabort = () =>
      reject(new ApiError("Kết nối tải tệp bị gián đoạn. Hãy thử lại.", { status: 503 }));
    upload.send(file);
  });
}

export async function saveResource(entry, { file, thumbnail, ...fields }, onProgress) {
  const id = entry?.id ?? crypto.randomUUID();
  const revision = entry?.revision ?? null;
  if (!entry && !file) throw new ApiError("Chọn tệp tài nguyên.", { status: 422 });
  if (entry?.storage_provider === "local_asset" && thumbnail && !file) {
    throw new ApiError("Chọn tệp R2 mới trước khi thay ảnh cho tài nguyên mẫu.", { status: 422 });
  }
  const uploads = [];
  if (file) uploads.push({ file, slot: "file", metadata: validate(file, "file", fields.resourceType) });
  if (thumbnail) uploads.push({ file: thumbnail, slot: "thumbnail", metadata: validate(thumbnail, "thumbnail", "image") });
  const total = uploads.reduce((sum, part) => sum + part.file.size, 0);
  const keys = {};
  let loaded = 0;
  try {
    for (const part of uploads) {
      const ticket = await call("presign-upload", { id, revision, slot: part.slot, file: part.metadata });
      keys[part.slot === "file" ? "objectKey" : "thumbnailKey"] = ticket.objectKey;
      await put(part.file, ticket, (progress) => onProgress(loaded + progress, total));
      loaded += part.file.size;
      onProgress(loaded, total);
    }
    return await call("save-resource", { id, revision, ...fields, ...keys });
  } catch (error) {
    // The server refuses to discard an attached key if the database committed before a response was lost.
    await Promise.allSettled(Object.values(keys).map((objectKey) => call("delete-object", { objectKey })));
    throw error;
  }
}

export function deleteResource(entry) {
  return call("delete-resource", { id: entry.id, revision: entry.revision });
}

export function setResourceArchived(entry, archive) {
  return api("/rest/v1/rpc/cloud_set_resource_archived", {
    method: "POST",
    body: { p_id: entry.id, p_revision: entry.revision, p_archive: archive },
  });
}
