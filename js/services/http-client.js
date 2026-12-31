/**
 * AnatomAR — Lightweight Supabase PostgREST + Auth REST Client.
 * Native fetch, AbortController timeout, GET-only transient retry,
 * structured ApiError, query builder, and TTL in-memory cache.
 */

import { getConfig, isCloudConfigured } from "./config.js";

const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);
const cache = new Map();

export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "API_ERROR";
    this.details = options.details ?? null;
    this.isTimeout = Boolean(options.isTimeout);
    this.isNetwork = Boolean(options.isNetwork);
    this.isAuth = Boolean(options.isAuth ?? (this.status === 401 || this.status === 403));
  }
}

export function isCloudConnectionError(error) {
  if (!error) return false;
  if (error.isAuth) return false;
  const status = Number(error.status);
  if (status === 401 || status === 403) return false;
  const code = String(error.code || "").toUpperCase();
  if (code === "42501" || code === "PGRST301" || code === "FORBIDDEN" || code === "UNAUTHORIZED") {
    return false;
  }
  return Boolean(error.isNetwork || error.isTimeout || RETRYABLE_STATUS.has(status) || status === 0);
}

let tokenProvider = () => null;

export function setAccessTokenProvider(fn) {
  tokenProvider = typeof fn === "function" ? fn : () => null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cacheKeyFor(url, headers) {
  const auth = headers.Authorization || "";
  const range = headers.Range || "";
  return `${url}|${range}|${auth ? "auth" : "anon"}`;
}

export function invalidateCache(prefix = "") {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.includes(prefix)) cache.delete(key);
  }
}

export function clearCache() {
  cache.clear();
}

/**
 * Builds PostgREST query string parameters cleanly.
 */
export function buildPostgrestQuery(options = {}) {
  const params = new URLSearchParams();
  if (options.select) params.set("select", String(options.select));
  if (options.onConflict) params.set("on_conflict", String(options.onConflict));
  if (options.eq && typeof options.eq === "object") {
    for (const [col, val] of Object.entries(options.eq)) {
      if (val !== undefined && val !== null && val !== "") {
        params.set(col, `eq.${val}`);
      }
    }
  }
  if (options.neq && typeof options.neq === "object") {
    for (const [col, val] of Object.entries(options.neq)) {
      if (val !== undefined && val !== null) params.set(col, `neq.${val}`);
    }
  }
  if (options.in && typeof options.in === "object") {
    for (const [col, list] of Object.entries(options.in)) {
      if (Array.isArray(list) && list.length) {
        const encoded = list.map((item) => String(item).replace(/,/g, "\\,")).join(",");
        params.set(col, `in.(${encoded})`);
      }
    }
  }
  if (options.ilike && typeof options.ilike === "object") {
    for (const [col, pattern] of Object.entries(options.ilike)) {
      if (pattern !== undefined && pattern !== null && String(pattern).trim()) {
        params.set(col, `ilike.*${String(pattern).trim()}*`);
      }
    }
  }
  if (options.or) params.set("or", `(${options.or})`);
  if (options.order) {
    const orders = Array.isArray(options.order) ? options.order : [options.order];
    params.set("order", orders.filter(Boolean).join(","));
  }
  if (Number.isInteger(options.limit) && options.limit >= 0) {
    params.set("limit", String(options.limit));
  }
  if (Number.isInteger(options.offset) && options.offset >= 0) {
    params.set("offset", String(options.offset));
  }
  if (options.raw && typeof options.raw === "object") {
    for (const [k, v] of Object.entries(options.raw)) {
      if (v !== undefined && v !== null) params.set(k, String(v));
    }
  }
  return params;
}

function buildErrorFromResponse(status, payload) {
  const rawMessage =
    payload?.msg ||
    payload?.message ||
    payload?.error_description ||
    payload?.error ||
    `Yêu cầu máy chủ thất bại (HTTP ${status}).`;
  const code = payload?.error_code || payload?.code || payload?.error || `HTTP_${status}`;
  return new ApiError(String(rawMessage), {
    status,
    code: String(code),
    details: payload?.details || payload?.hint || null,
    isAuth: status === 401 || status === 403,
  });
}

async function parseResponseBody(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  try {
    const text = await response.text();
    return text || null;
  } catch {
    return null;
  }
}

export async function request(path, options = {}) {
  const cfg = options.config ?? getConfig();
  if (!isCloudConfigured(cfg)) {
    throw new ApiError("Chưa cấu hình kết nối Supabase Cloud.", {
      status: 0,
      code: "CLOUD_NOT_CONFIGURED",
      isNetwork: true,
    });
  }

  const method = String(options.method || "GET").toUpperCase();
  const isGet = method === "GET";
  const timeoutMs = options.timeoutMs ?? cfg.timeoutMs;
  const maxRetries = isGet ? (options.maxRetries ?? cfg.maxGetRetries) : 0;
  const baseUrl = cfg.supabaseUrl;
  const queryString = options.query ? `?${options.query.toString()}` : "";
  const url = `${baseUrl}${path}${queryString}`;

  const token = options.accessToken !== undefined ? options.accessToken : await tokenProvider(cfg);
  const headers = {
    apikey: cfg.supabasePublishableKey,
    Accept: "application/json",
    ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.prefer ? { Prefer: options.prefer } : {}),
    ...(options.range ? { Range: options.range } : {}),
    ...(options.headers || {}),
  };

  const ttlMs = isGet && options.useCache !== false ? (options.cacheTtlMs ?? cfg.cacheTtlMs) : 0;
  const key = ttlMs > 0 ? cacheKeyFor(url, headers) : "";
  if (key && cache.has(key)) {
    const cached = cache.get(key);
    if (cached.expiresAt > Date.now()) {
      return cached.data;
    }
    cache.delete(key);
  }

  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);

      const payload = await parseResponseBody(response);
      if (!response.ok) {
        if (isGet && RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          attempt += 1;
          await sleep(250 * 2 ** (attempt - 1));
          continue;
        }
        throw buildErrorFromResponse(response.status, payload);
      }

      if (key && ttlMs > 0) {
        cache.set(key, { data: payload, expiresAt: Date.now() + ttlMs });
      }
      return payload;
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof ApiError) throw error;

      const isTimeout = error?.name === "AbortError";
      const apiErr = new ApiError(
        isTimeout
          ? "Yêu cầu đến máy chủ vượt quá thời gian chờ."
          : "Không thể kết nối đến máy chủ Supabase.",
        {
          status: 0,
          code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
          isTimeout,
          isNetwork: true,
          details: error?.message || null,
        },
      );

      if (isGet && attempt < maxRetries) {
        attempt += 1;
        await sleep(250 * 2 ** (attempt - 1));
        continue;
      }
      throw apiErr;
    }
  }
}

export function restGet(table, queryOptions = {}, fetchOptions = {}) {
  const query = buildPostgrestQuery(queryOptions);
  const range =
    Number.isInteger(queryOptions.rangeStart) && Number.isInteger(queryOptions.rangeEnd)
      ? `${queryOptions.rangeStart}-${queryOptions.rangeEnd}`
      : undefined;
  return request(`/rest/v1/${table}`, {
    ...fetchOptions,
    method: "GET",
    query,
    range,
  });
}

export function restPost(table, body, options = {}) {
  return request(`/rest/v1/${table}`, {
    ...options,
    method: "POST",
    body,
    query: options.queryOptions ? buildPostgrestQuery(options.queryOptions) : options.query,
    prefer: options.prefer || "return=representation",
  });
}

export function restUpsert(table, body, onConflict = "", options = {}) {
  const queryOptions = { ...(options.queryOptions || {}) };
  if (onConflict) queryOptions.onConflict = onConflict;
  return request(`/rest/v1/${table}`, {
    ...options,
    method: "POST",
    query: buildPostgrestQuery(queryOptions),
    body,
    prefer: options.prefer || "resolution=merge-duplicates,return=representation",
  });
}

export function restPatch(table, queryOptions, body, options = {}) {
  return request(`/rest/v1/${table}`, {
    ...options,
    method: "PATCH",
    query: buildPostgrestQuery(queryOptions),
    body,
    prefer: options.prefer || "return=representation",
  });
}

export function restDelete(table, queryOptions, options = {}) {
  return request(`/rest/v1/${table}`, {
    ...options,
    method: "DELETE",
    query: buildPostgrestQuery(queryOptions),
    prefer: options.prefer || "return=minimal",
  });
}

export function authRequest(subPath, options = {}) {
  return request(`/auth/v1/${subPath}`, {
    ...options,
    useCache: false,
  });
}

export async function checkHealth(timeoutMs = 5000) {
  const cfg = getConfig();
  if (!isCloudConfigured(cfg)) {
    return { ok: false, configured: false, reason: "Chưa cấu hình URL hoặc khóa công khai Supabase." };
  }
  const startedAt = Date.now();
  try {
    await restGet("body_systems", { select: "id", limit: 1 }, { timeoutMs, maxRetries: 0, useCache: false });
    return { ok: true, configured: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - startedAt,
      reason: error?.message || "Không kiểm tra được kết nối Supabase.",
      code: error?.code || "HEALTH_FAILED",
      status: error?.status ?? 0,
    };
  }
}
