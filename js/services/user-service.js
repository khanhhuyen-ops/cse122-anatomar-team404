/**
 * AnatomAR — User Profile, Preferences & Managed Users Service.
 * Enforces role checks and rejects privilege escalation attempts.
 */

import { getConfig, isCloudConfigured } from "./config.js";
import { ApiError, restGet, restPatch, restPost, restUpsert } from "./http-client.js";
import { localAdapter } from "./local-adapter.js";
import { DATA_MODES, recordUnsyncedChange, setDataMode } from "./mode-state.js";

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

async function withCloudWrite(cloudFn, localFn) {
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
      recordUnsyncedChange(1);
      return localFn();
    }
    throw error;
  }
}

export function getProfile(userId) {
  return withCloudRead(
    async () => {
      const rows = await restGet("profiles", { select: "id,name,email,role,is_active,created_at,updated_at", eq: { id: userId }, limit: 1 }, { useCache: false });
      return Array.isArray(rows) ? rows[0] || null : null;
    },
    () => localAdapter.getProfile(userId),
  );
}

export function updateProfile(userId, input = {}) {
  const name = String(input?.name ?? "").trim();
  return withCloudWrite(
    async () => {
      const [profile] = await restPatch("profiles", { eq: { id: userId } }, { name });
      if (!profile) throw new ApiError("Chưa lưu được hồ sơ.", { status: 403 });
      return profile;
    },
    () => localAdapter.updateProfile(userId, { name }),
  );
}

export function getPreferences(userId) {
  return withCloudRead(
    async () => {
      const rows = await restGet("user_preferences", { select: "*", eq: { user_id: userId }, limit: 1 }, { useCache: false });
      return Array.isArray(rows) ? rows[0] || null : null;
    },
    () => localAdapter.getPreferences(userId),
  );
}

export function updatePreferences(userId, prefs = {}) {
  return withCloudWrite(
    async () => {
      const [saved] = await restUpsert("user_preferences", {
        user_id: userId,
        reduced_motion: Boolean(prefs?.reduceMotion),
      }, "user_id");
      if (!saved) throw new ApiError("Chưa lưu được cài đặt.", { status: 403 });
      return { reduceMotion: saved.reduced_motion };
    },
    () => localAdapter.updatePreferences(userId, prefs),
  );
}

export function listManagedUsers() {
  return withCloudRead(
    () => restGet("profiles", { select: "id,name,email,role,is_active,created_at,updated_at", order: "created_at.desc" }, { useCache: false }),
    () => localAdapter.listManagedUsers(),
  );
}

export function createManagedUser(input) {
  if (!["student", "teacher"].includes(input?.role)) {
    throw new ApiError("Chỉ có thể tạo tài khoản Sinh viên hoặc Giảng viên.", { status: 422, code: "INVALID_ROLE" });
  }
  return withCloudWrite(
    () => restPost("profiles", {
      display_name: String(input?.name || "").trim(),
      email: String(input?.email || "").trim().toLowerCase(),
      role: input.role,
      is_active: true,
    }),
    () => localAdapter.createManagedUser(input),
  );
}

export function updateManagedUser(userId, input) {
  if (input?.role !== undefined && !["student", "teacher"].includes(input.role)) {
    throw new ApiError("Vai trò không hợp lệ.", { status: 422, code: "INVALID_ROLE" });
  }
  return withCloudWrite(
    () => restPatch("profiles", { eq: { id: userId } }, {
      ...(input?.name !== undefined ? { display_name: String(input.name).trim() } : {}),
      ...(input?.role !== undefined ? { role: input.role } : {}),
      ...(input?.isActive !== undefined ? { is_active: Boolean(input.isActive) } : {}),
      updated_at: new Date().toISOString(),
    }),
    () => localAdapter.updateManagedUser(userId, input),
  );
}

export async function listCloudNotifications(userId) {
  const rows = await restGet("notifications", {
    select: "id,title,message,href,is_read,created_at",
    eq: { recipient_id: userId },
    order: "created_at.desc",
  }, { useCache: false });
  return rows.map((row) => ({ ...row, isRead: row.is_read, createdAt: row.created_at }));
}

export async function markCloudNotificationsRead(userId, id) {
  const rows = await restPatch("notifications", {
    eq: { recipient_id: userId, is_read: false, ...(id ? { id } : {}) },
  }, { is_read: true, read_at: new Date().toISOString() });
  if (id && !rows.length) {
    const current = await listCloudNotifications(userId);
    if (!current.some((row) => row.id === id && row.isRead)) {
      throw new ApiError("Chưa cập nhật được thông báo.", { status: 404 });
    }
  }
}
