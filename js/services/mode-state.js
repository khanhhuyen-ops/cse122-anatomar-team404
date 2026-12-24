/**
 * AnatomAR — Honest Data Mode State Tracker.
 * Initial state when Cloud is configured is ALWAYS `connecting` until a real HTTP 200 succeeds.
 * Never reports `Supabase Cloud` purely from config, never silently switches to Local Demo,
 * and never marks Cloud offline on 401/403/RLS authorization errors.
 */

import {
  clearLocalConfigOverride,
  getConfig,
  isCloudConfigured,
  saveLocalConfigOverride,
} from "./config.js";

export const DATA_MODES = Object.freeze({
  CONNECTING: "connecting",
  CLOUD: "cloud",
  LOCAL_DEMO: "local-demo",
  OFFLINE: "offline",
  OFFLINE_FALLBACK: "offline", // legacy alias for existing service imports
});

export const DATA_MODE_LABELS = Object.freeze({
  [DATA_MODES.CONNECTING]: "Đang kết nối…",
  [DATA_MODES.CLOUD]: "Supabase Cloud",
  [DATA_MODES.LOCAL_DEMO]: "Dữ liệu mẫu cục bộ",
  [DATA_MODES.OFFLINE]: "Mất kết nối",
});

const listeners = new Set();

function initialMode() {
  const cfg = getConfig();
  return isCloudConfigured(cfg) ? DATA_MODES.CONNECTING : DATA_MODES.LOCAL_DEMO;
}

const state = {
  mode: initialMode(),
  configured: isCloudConfigured(),
  lastCheckedAt: null,
  lastError: null,
  unsyncedChanges: 0,
};

function snapshot() {
  const cfg = getConfig();
  const configured = isCloudConfigured(cfg);
  return {
    mode: state.mode,
    label: DATA_MODE_LABELS[state.mode] || DATA_MODE_LABELS[DATA_MODES.LOCAL_DEMO],
    configured,
    requestedMode: cfg.mode,
    lastCheckedAt: state.lastCheckedAt,
    lastError: state.lastError,
    unsyncedChanges: state.unsyncedChanges,
    warnings: cfg.warnings || [],
  };
}

function emit() {
  const info = snapshot();
  for (const listener of listeners) {
    try {
      listener(info);
    } catch {
      // keep notifying other listeners
    }
  }
}

export function getDataMode() {
  return state.mode;
}

export function getDataModeInfo() {
  return snapshot();
}

export function setDataMode(nextMode, details = {}) {
  const allowed = new Set(Object.values(DATA_MODES));
  if (!allowed.has(nextMode)) {
    throw new Error(`Chế độ dữ liệu không hợp lệ: ${String(nextMode)}`);
  }
  state.mode = nextMode;
  state.configured = isCloudConfigured();
  if ("lastError" in details) state.lastError = details.lastError || null;
  if ("lastCheckedAt" in details) state.lastCheckedAt = details.lastCheckedAt;
  else state.lastCheckedAt = new Date().toISOString();
  emit();
  return snapshot();
}

function isAuthOrRlsError(error) {
  if (!error) return false;
  if (error.isAuth) return true;
  const status = Number(error.status);
  if (status === 401 || status === 403) return true;
  const code = String(error.code || "").toUpperCase();
  return code === "42501" || code === "PGRST301" || code === "FORBIDDEN" || code === "UNAUTHORIZED";
}

export function markCloudVerified() {
  return setDataMode(DATA_MODES.CLOUD, { lastError: null });
}

export function markCloudOffline(error = null) {
  // Never treat 401/403/RLS authorization errors as offline!
  if (isAuthOrRlsError(error)) return snapshot();
  const message =
    typeof error === "string"
      ? error
      : error?.message || "Không thể kết nối đến Supabase Cloud.";
  return setDataMode(DATA_MODES.OFFLINE, { lastError: message });
}

export function switchToLocalDemo() {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      saveLocalConfigOverride({ mode: "local-demo" });
    }
  } catch {
    // ignore storage errors in restricted environments
  }
  return setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
}

export function retryCloudConnection() {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      const cfg = getConfig();
      if (cfg.mode === "local-demo") {
        clearLocalConfigOverride();
      }
    }
  } catch {
    // ignore storage errors
  }
  const nextCfg = getConfig();
  if (!isCloudConfigured(nextCfg)) {
    return setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
  }
  return setDataMode(DATA_MODES.CONNECTING, { lastError: null });
}

export function recordUnsyncedChange(delta = 1) {
  const step = Number(delta);
  if (!Number.isFinite(step) || step === 0) return state.unsyncedChanges;
  state.unsyncedChanges = Math.max(0, state.unsyncedChanges + Math.round(step));
  emit();
  return state.unsyncedChanges;
}

export function resetUnsyncedChanges() {
  state.unsyncedChanges = 0;
  emit();
}

export function subscribeDataMode(listener) {
  if (typeof listener !== "function") return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
