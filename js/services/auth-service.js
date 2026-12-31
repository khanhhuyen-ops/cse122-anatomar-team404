/**
 * AnatomAR — Authentication Service.
 * Cloud mode: Supabase GoTrue `/auth/v1/*` (ZERO silent fallback to Local Demo).
 * Local Demo mode: `local-adapter` (`js/api.js`) only when explicitly selected.
 * Session tokens are never logged or placed in URLs.
 */

import { getConfig, isCloudConfigured } from "./config.js";
import { ApiError, authRequest, clearCache, isCloudConnectionError, restGet, setAccessTokenProvider } from "./http-client.js";
import { localAdapter } from "./local-adapter.js";
import { DATA_MODES, markCloudOffline, markCloudVerified, setDataMode } from "./mode-state.js";

const AUTH_PAGES = "https://vtkh.cloud/cse122-anatomar-team404/pages/";
const emailRedirect = (page) => new URLSearchParams({ redirect_to: new URL(page, AUTH_PAGES).href });

const CLOUD_SESSION_KEY = "anatomar.cloudSession.v1";

function readCloudSession() {
  try {
    if (typeof globalThis.sessionStorage === "undefined") return null;
    const raw = globalThis.sessionStorage.getItem(CLOUD_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token || !parsed?.user) {
      globalThis.sessionStorage.removeItem(CLOUD_SESSION_KEY);
      return null;
    }
    if (parsed.expires_at && Number(parsed.expires_at) * 1000 <= Date.now()) {
      globalThis.sessionStorage.removeItem(CLOUD_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveCloudSession(session) {
  clearCache();
  try {
    if (typeof globalThis.sessionStorage === "undefined") return;
    if (!session?.access_token) {
      globalThis.sessionStorage.removeItem(CLOUD_SESSION_KEY);
      return;
    }
    globalThis.sessionStorage.setItem(
      CLOUD_SESSION_KEY,
      JSON.stringify({
        access_token: session.access_token,
        refresh_token: session.refresh_token || null,
        expires_at: session.expires_at || null,
        token_type: session.token_type || "bearer",
        user: session.user,
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

function clearCloudSession() {
  clearCache();
  try {
    globalThis.sessionStorage?.removeItem(CLOUD_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getCloudAccessToken() {
  return readCloudSession()?.access_token || null;
}

setAccessTokenProvider(getCloudAccessToken);

function isExplicitLocalDemo() {
  return getConfig().mode === "local-demo";
}

function shouldUseCloud() {
  const cfg = getConfig();
  return cfg.mode !== "local-demo" && isCloudConfigured(cfg);
}

function normalizeCloudUser(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email || "",
    name: meta.full_name || meta.name || user.email || "Người dùng",
    displayName: meta.full_name || meta.name || user.email || "Người dùng",
    role: "student",
    isActive: true,
  };
}

export function getCloudSessionUser() {
  const session = readCloudSession();
  return session?.user ? normalizeCloudUser(session.user) : null;
}

export async function signIn(email, password) {
  if (isExplicitLocalDemo()) {
    setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
    return localAdapter.signIn(email, password);
  }
  return signInCloud(email, password);
}

// An explicit Cloud screen can authenticate without changing the site's Local Demo mode.
export async function signInCloud(email, password, config = getConfig()) {
  try {
    const data = await authRequest("token?grant_type=password", {
      config,
      method: "POST",
      body: { email: String(email).trim(), password: String(password) },
      accessToken: null,
    });
    saveCloudSession(data);
    if (shouldUseCloud()) markCloudVerified();
    return {
      user: normalizeCloudUser(data?.user),
      session: { expiresAt: data?.expires_at || null, mode: DATA_MODES.CLOUD },
    };
  } catch (error) {
    if (shouldUseCloud() && isCloudConnectionError(error)) {
      markCloudOffline(error);
    }
    throw error;
  }
}

export async function signUp({ name, email, password }) {
  if (isExplicitLocalDemo()) {
    setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
    return localAdapter.signUp({ name, email, password });
  }
  if (!shouldUseCloud()) {
    throw new ApiError("Chưa cấu hình kết nối Supabase Cloud.", {
      status: 0,
      code: "CLOUD_NOT_CONFIGURED",
      isNetwork: true,
    });
  }
  try {
    const data = await authRequest("signup", {
      method: "POST",
      query: emailRedirect("login.html"),
      body: {
        email: String(email).trim(),
        password: String(password),
        data: { name: String(name || "").trim() },
      },
      accessToken: null,
    });
    if (data?.access_token) saveCloudSession(data);
    markCloudVerified();
    return {
      user: normalizeCloudUser(data?.user || data),
      session: data?.access_token
        ? { expiresAt: data?.expires_at || null, mode: DATA_MODES.CLOUD }
        : null,
    };
  } catch (error) {
    if (isCloudConnectionError(error)) {
      markCloudOffline(error);
    }
    throw error;
  }
}

export async function signOutCloud(config = getConfig()) {
  const session = readCloudSession();
  clearCloudSession();
  if (!session) return;
  try {
    await authRequest("logout", { config, method: "POST", accessToken: session.access_token });
  } catch {
    // The local Cloud session has already been cleared.
  }
}

export async function signOut() {
  if (shouldUseCloud()) await signOutCloud();
  if (isExplicitLocalDemo()) await localAdapter.signOut();
}

export async function getSession(role) {
  if (shouldUseCloud()) {
    const cloudSession = readCloudSession();
    if (!cloudSession?.user) return null;
    const [profile] = await restGet("profiles", {
      select: "id,name,email,role,is_active",
      eq: { auth_user_id: cloudSession.user.id, is_active: true },
      limit: 1,
    }, { useCache: false });
    if (!profile || (role && profile.role !== role)) {
      throw new ApiError("Tài khoản hiện tại chưa có hồ sơ hoạt động hoặc không có quyền vào khu vực này.", {
        status: 403,
        code: "FORBIDDEN",
      });
    }
    markCloudVerified();
    return { ...profile, displayName: profile.name, isActive: profile.is_active };
  }
  return localAdapter.getSession(role);
}

export async function requestPasswordReset(email, newPassword) {
  if (isExplicitLocalDemo()) {
    setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
    return localAdapter.requestPasswordReset(email, newPassword);
  }
  if (!shouldUseCloud()) {
    throw new ApiError("Chưa cấu hình kết nối Supabase Cloud.", {
      status: 0,
      code: "CLOUD_NOT_CONFIGURED",
      isNetwork: true,
    });
  }
  try {
    await authRequest("recover", {
      method: "POST",
      query: emailRedirect("forgot-password.html"),
      body: { email: String(email).trim() },
      accessToken: null,
    });
    markCloudVerified();
    return { ok: true, mode: DATA_MODES.CLOUD, message: "Đã gửi yêu cầu khôi phục mật khẩu qua email." };
  } catch (error) {
    if (isCloudConnectionError(error)) {
      markCloudOffline(error);
    }
    throw error;
  }
}

export function resendCloudSignup(email) {
  return authRequest("resend", {
    method: "POST",
    query: emailRedirect("login.html"),
    body: { type: "signup", email: String(email).trim() },
    accessToken: null,
  });
}

export async function finishCloudPasswordReset(password, accessToken) {
  await authRequest("user", { method: "PUT", body: { password }, accessToken });
  clearCloudSession();
}
