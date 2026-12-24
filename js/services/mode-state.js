/**
 * AnatomAR — Honest Data Mode State Tracker.
 * Never silently pretends a local write went to Cloud.
 */

import { getConfig, isCloudConfigured } from "./config.js";

export const DATA_MODES = Object.freeze({
  CLOUD: "cloud",
  LOCAL_DEMO: "local-demo",
  OFFLINE_FALLBACK: "offline-fallback",
});

export const DATA_MODE_LABELS = Object.freeze({
  [DATA_MODES.CLOUD]: "Cloud · Supabase",
  [DATA_MODES.LOCAL_DEMO]: "Dữ liệu mẫu cục bộ",
  [DATA_MODES.OFFLINE_FALLBACK]: "Ngoại tuyến (Local Demo)",
});

const listeners = new Set();

function initialMode() {
  const cfg = getConfig();
  return isCloudConfigured(cfg) ? DATA_MODES.CLOUD : DATA_MODES.LOCAL_DEMO;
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
