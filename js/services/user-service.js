/** Supabase profile, preferences and notifications. */
import { ApiError, restGet, restPatch, restUpsert } from "./http-client.js";

export async function getProfile(userId) {
  const [profile] = await restGet("profiles", {
    select: "id,name,email,role,is_active,created_at,updated_at", eq: { id: userId }, limit: 1,
  }, { useCache: false });
  return profile || null;
}

export async function updateProfile(userId, input = {}) {
  const name = String(input.name ?? "").trim();
  const [profile] = await restPatch("profiles", { eq: { id: userId } }, { name });
  if (!profile) throw new ApiError("Chưa lưu được hồ sơ.", { status: 403 });
  return profile;
}

export async function getPreferences(userId) {
  const [preferences] = await restGet("user_preferences", { eq: { user_id: userId }, limit: 1 }, { useCache: false });
  return preferences || null;
}

export async function updatePreferences(userId, prefs = {}) {
  const [saved] = await restUpsert("user_preferences", {
    user_id: userId, reduced_motion: Boolean(prefs.reduceMotion),
    ...(["light", "dark", "system"].includes(prefs.theme) ? { theme: prefs.theme } : {}),
  }, "user_id");
  if (!saved) throw new ApiError("Chưa lưu được cài đặt.", { status: 403 });
  return { reduceMotion: saved.reduced_motion, theme: saved.theme };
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
