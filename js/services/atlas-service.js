/**
 * AnatomAR — Anatomy Atlas Data Service.
 * Read-mostly catalog endpoints with filtering, sorting, pagination,
 * TTL caching, and search debounce helper.
 */

import { getConfig, isCloudConfigured } from "./config.js";
import { ApiError, invalidateCache, restGet } from "./http-client.js";
import { localAdapter } from "./local-adapter.js";
import { DATA_MODES, setDataMode } from "./mode-state.js";

function shouldUseCloud() {
  const cfg = getConfig();
  return cfg.mode !== "local-demo" && isCloudConfigured(cfg);
}

async function withCloudRead(cloudFn, localFn) {
  const cfg = getConfig();
  if (!shouldUseCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localFn();
  }
  try {
    const result = await cloudFn();
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.isNetwork && cfg.mode === "auto") {
      setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: error.message });
      return localFn();
    }
    throw error;
  }
}

export function createDebouncer(fn, delayMs = 250) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    return new Promise((resolve, reject) => {
      timer = setTimeout(async () => {
        try {
          resolve(await fn(...args));
        } catch (error) {
          reject(error);
        }
      }, delayMs);
    });
  };
}

export function clearAtlasCache() {
  invalidateCache("/rest/v1/body_systems");
  invalidateCache("/rest/v1/system_subdivisions");
  invalidateCache("/rest/v1/organs");
  invalidateCache("/rest/v1/anatomical_relationships");
  invalidateCache("/rest/v1/visual_layers");
  invalidateCache("/rest/v1/anatomy_reference_assets");
  invalidateCache("/rest/v1/anatomy_prototype_bindings");
  invalidateCache("/rest/v1/organ_models");
}

export function listSystems(options = {}) {
  const { includeArchived = false } = options;
  return withCloudRead(
    () => restGet("body_systems", {
      select: "*",
      ...(includeArchived ? {} : { raw: { archived_at: "is.null" } }),
      order: "sort_order.asc",
    }),
    () => localAdapter.listSystems(options),
  );
}

export function listSubdivisions(options = {}) {
  const { systemId = "" } = options;
  return withCloudRead(
    () => restGet("system_subdivisions", {
      select: "*",
      ...(systemId ? { eq: { system_id: systemId } } : {}),
    }),
    () => localAdapter.listSubdivisions(options),
  );
}

export function listOrgans(options = {}) {
  const { systemId = "", search = "", limit, offset, order = "name_vi.asc", includeArchived = false } = options;
  return withCloudRead(
    () => restGet("organs", {
      select: "*",
      ...(systemId ? { eq: { system_id: systemId } } : {}),
      ...(search ? { ilike: { name_vi: search } } : {}),
      ...(includeArchived ? {} : { raw: { archived_at: "is.null" } }),
      order,
      ...(Number.isInteger(limit) ? { limit } : {}),
      ...(Number.isInteger(offset) ? { offset } : {}),
    }),
    async () => {
      const items = await localAdapter.listOrgans(options);
      const start = Number.isInteger(offset) ? offset : 0;
      return Number.isInteger(limit) ? items.slice(start, start + limit) : items.slice(start);
    },
  );
}

export function getOrganById(organId) {
  return withCloudRead(
    async () => {
      const rows = await restGet("organs", { select: "*", eq: { id: organId }, limit: 1 });
      return Array.isArray(rows) ? rows[0] || null : null;
    },
    () => localAdapter.getOrganById(organId),
  );
}

export function listRelationships(options = {}) {
  const { organId = "", systemId = "" } = options;
  return withCloudRead(
    () => restGet("anatomical_relationships", {
      select: "*",
      ...(systemId ? { eq: { system_id: systemId } } : {}),
      ...(organId ? { or: `source_organ_id.eq.${organId},target_organ_id.eq.${organId}` } : {}),
    }),
    () => localAdapter.listRelationships(options),
  );
}

export function listVisualLayers() {
  return withCloudRead(
    () => restGet("visual_layers", { select: "*" }),
    () => localAdapter.listVisualLayers(),
  );
}

export function listReferenceAssets(options = {}) {
  const { systemId = "", organId = "" } = options;
  return withCloudRead(
    () => restGet("anatomy_reference_assets", {
      select: "*",
      ...(systemId ? { eq: { system_id: systemId } } : {}),
      ...(organId ? { eq: { organ_id: organId } } : {}),
    }),
    () => localAdapter.listReferenceAssets(options),
  );
}

export function listPrototypeBindings() {
  return withCloudRead(
    () => restGet("anatomy_prototype_bindings", { select: "*" }),
    () => localAdapter.listPrototypeBindings(),
  );
}

export function listOrganModels(options = {}) {
  const { organId = "", kind = "", publicOnly = false, status = "" } = options;
  return withCloudRead(
    () => restGet("organ_models", {
      select: "*",
      eq: {
        ...(organId ? { organ_id: organId } : {}),
        ...(kind ? { kind } : {}),
        ...(publicOnly ? { status: "ready", public_use_allowed: "true" } : status ? { status } : {}),
      },
    }),
    () => localAdapter.listOrganModels(options),
  );
}

export function searchOrgans(query, options = {}) {
  return listOrgans({ ...options, search: String(query ?? "").trim() });
}
