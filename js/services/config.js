import "../config.js";

/**
 * AnatomAR — Runtime Data Service Configuration.
 * Resolves safely from `CLOUD_PUBLIC_CONFIG`,
 * `window.__ANATOMAR_CONFIG__`, and optional dev override in localStorage
 * (`anatomar.dataConfig.v1`).
 */

export const CLOUD_PUBLIC_CONFIG = Object.freeze({
  supabaseUrl: "https://zqxwkgvnrnyigdegsqsn.supabase.co",
  supabasePublishableKey: "sb_publishable_7dw4EwNLXYQPkd7XIHwwtQ_Q3H4ou_v",
  mode: "local-demo",
  timeoutMs: 10000,
  cacheTtlMs: 300000,
  maxGetRetries: 2,
});

export const DATA_CONFIG_STORAGE_KEY = "anatomar.dataConfig.v1";

export const DEFAULT_DATA_CONFIG = Object.freeze({
  supabaseUrl: CLOUD_PUBLIC_CONFIG.supabaseUrl,
  supabasePublishableKey: CLOUD_PUBLIC_CONFIG.supabasePublishableKey,
  mode: CLOUD_PUBLIC_CONFIG.mode, // "cloud" | "auto" | "local-demo"
  timeoutMs: CLOUD_PUBLIC_CONFIG.timeoutMs,
  cacheTtlMs: CLOUD_PUBLIC_CONFIG.cacheTtlMs,
  maxGetRetries: CLOUD_PUBLIC_CONFIG.maxGetRetries,
});

const VALID_MODES = new Set(["auto", "cloud", "local-demo"]);
const FORBIDDEN_KEY_PREFIXES = ["sbp_", "sk_", "sb_secret_", "secret_"];

function safeReadLocalStorage(key) {
  try {
    if (typeof globalThis.localStorage === "undefined") return null;
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function decodeJwtRole(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = typeof globalThis.atob === "function"
      ? globalThis.atob(padded)
      : Buffer.from(padded, "base64").toString("utf8");
    const payload = JSON.parse(json);
    return typeof payload?.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

/**
 * Validates that a Supabase URL uses HTTPS or localhost/127.0.0.1 HTTP.
 * Returns normalized origin/URL without trailing slash, or empty string if invalid.
 */
export function validateSupabaseUrl(rawUrl) {
  const value = String(rawUrl ?? "").trim();
  if (!value) return { valid: false, value: "", reason: "URL trống." };
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { valid: false, value: "", reason: "URL Supabase không hợp lệ." };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, value: "", reason: "URL Supabase không được chứa thông tin đăng nhập." };
  }
  const isHttps = parsed.protocol === "https:";
  const isLocalHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (!isHttps && !isLocalHttp) {
    return {
      valid: false,
      value: "",
      reason: "URL Supabase phải dùng HTTPS (hoặc HTTP với localhost / 127.0.0.1).",
    };
  }
  const normalized = parsed.href.replace(/\/+$/, "");
  return { valid: true, value: normalized, reason: "" };
}

/**
 * Rejects service_role keys and non-client secret prefixes.
 */
export function validatePublishableKey(rawKey) {
  const value = String(rawKey ?? "").trim();
  if (!value) return { valid: false, value: "", reason: "Khóa công khai trống." };
  const lower = value.toLowerCase();
  if (lower.includes("service_role")) {
    return {
      valid: false,
      value: "",
      reason: "Bị từ chối: không được dùng khóa service_role ở phía trình duyệt.",
    };
  }
  if (FORBIDDEN_KEY_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return {
      valid: false,
      value: "",
      reason: "Bị từ chối: khóa có tiền tố bí mật không được dùng ở phía trình duyệt.",
    };
  }
  const jwtRole = decodeJwtRole(value);
  if (jwtRole && jwtRole.toLowerCase() === "service_role") {
    return {
      valid: false,
      value: "",
      reason: "Bị từ chối: JWT có vai trò service_role không được dùng ở phía trình duyệt.",
    };
  }
  return { valid: true, value, reason: "" };
}

function clampPositiveInt(value, fallback, min = 1000, max = 3600000) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeConfig(raw = {}) {
  const warnings = [];
  const rawMode = String(raw.mode ?? DEFAULT_DATA_CONFIG.mode).trim().toLowerCase();
  const mode = VALID_MODES.has(rawMode) ? rawMode : DEFAULT_DATA_CONFIG.mode;

  let supabaseUrl = "";
  if (raw.supabaseUrl) {
    const urlCheck = validateSupabaseUrl(raw.supabaseUrl);
    if (urlCheck.valid) supabaseUrl = urlCheck.value;
    else warnings.push(urlCheck.reason);
  }

  let supabasePublishableKey = "";
  if (raw.supabasePublishableKey) {
    const keyCheck = validatePublishableKey(raw.supabasePublishableKey);
    if (keyCheck.valid) supabasePublishableKey = keyCheck.value;
    else warnings.push(keyCheck.reason);
  }

  const maxRetriesRaw = Number(raw.maxGetRetries);
  const maxGetRetries = Number.isFinite(maxRetriesRaw)
    ? Math.max(0, Math.min(4, Math.round(maxRetriesRaw)))
    : DEFAULT_DATA_CONFIG.maxGetRetries;

  return {
    supabaseUrl,
    supabasePublishableKey,
    mode,
    timeoutMs: clampPositiveInt(raw.timeoutMs, DEFAULT_DATA_CONFIG.timeoutMs, 500, 120000),
    cacheTtlMs: clampPositiveInt(raw.cacheTtlMs, DEFAULT_DATA_CONFIG.cacheTtlMs, 0, 3600000),
    maxGetRetries,
    warnings,
  };
}

export function getConfig() {
  const globalCfg =
    (typeof globalThis.window !== "undefined" && globalThis.window?.__ANATOMAR_CONFIG__) ||
    globalThis.__ANATOMAR_CONFIG__ ||
    {};
  const localCfg = safeReadLocalStorage(DATA_CONFIG_STORAGE_KEY) || {};
  const merged = {
    ...DEFAULT_DATA_CONFIG,
    ...(typeof globalCfg === "object" && globalCfg ? globalCfg : {}),
    ...localCfg,
  };
  const source = new URLSearchParams(globalThis.location?.search || "").get("source");
  if (source === "demo") merged.mode = "local-demo";
  if (source === "cloud") merged.mode = "cloud";
  return normalizeConfig(merged);
}

export function isCloudConfigured(config = getConfig()) {
  if (!config || config.mode === "local-demo") return false;
  return Boolean(config.supabaseUrl && config.supabasePublishableKey);
}

export function saveLocalConfigOverride(partial = {}) {
  if (typeof globalThis.localStorage === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ lưu cấu hình cục bộ.");
  }
  const current = safeReadLocalStorage(DATA_CONFIG_STORAGE_KEY) || {};
  const next = { ...current, ...partial };
  if (next.supabaseUrl) {
    const urlCheck = validateSupabaseUrl(next.supabaseUrl);
    if (!urlCheck.valid) throw new Error(urlCheck.reason);
    next.supabaseUrl = urlCheck.value;
  }
  if (next.supabasePublishableKey) {
    const keyCheck = validatePublishableKey(next.supabasePublishableKey);
    if (!keyCheck.valid) throw new Error(keyCheck.reason);
    next.supabasePublishableKey = keyCheck.value;
  }
  globalThis.localStorage.setItem(DATA_CONFIG_STORAGE_KEY, JSON.stringify(next));
  return getConfig();
}

export function clearLocalConfigOverride() {
  try {
    globalThis.localStorage?.removeItem(DATA_CONFIG_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return getConfig();
}
