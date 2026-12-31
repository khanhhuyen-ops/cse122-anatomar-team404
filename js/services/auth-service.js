/** Supabase Auth session and profile services. */
import { CLOUD_PUBLIC_CONFIG, getConfig } from "./config.js";
import { ApiError, authRequest, clearCache, isCloudConnectionError, restGet, setAccessTokenProvider } from "./http-client.js";
import { DATA_MODES, markCloudOffline, markCloudVerified } from "./mode-state.js";

const AUTH_PAGES = "https://vtkh.cloud/cse122-anatomar-team404/pages/";
const emailRedirect = (page) => new URLSearchParams({ redirect_to: new URL(page, AUTH_PAGES).href });

const CLOUD_SESSION_KEY = "anatomar.cloudSession.v1";
let pendingRefresh;

function belongsToProject(session, config) {
  return Boolean(session && (session.projectUrl || CLOUD_PUBLIC_CONFIG.supabaseUrl) === config.supabaseUrl);
}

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
    return parsed;
  } catch {
    return null;
  }
}

function saveCloudSession(session, config = getConfig()) {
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
        projectUrl: config.supabaseUrl,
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

export async function getCloudAccessToken(config = getConfig()) {
  const session = readCloudSession();
  if (!belongsToProject(session, config)) return null;
  if (!session.expires_at || Number(session.expires_at) * 1000 > Date.now() + 45000) {
    return session.access_token;
  }
  if (!session.refresh_token) {
    if (Number(session.expires_at) * 1000 > Date.now()) return session.access_token;
    clearCloudSession();
    return null;
  }
  if (pendingRefresh?.token === session.refresh_token && pendingRefresh.url === config.supabaseUrl) {
    return pendingRefresh.promise;
  }
  const refresh = { token: session.refresh_token, url: config.supabaseUrl };
  pendingRefresh = refresh;
  refresh.promise = authRequest("token?grant_type=refresh_token", {
    config, method: "POST", body: { refresh_token: refresh.token }, accessToken: null,
  }).then((next) => {
    if (readCloudSession()?.refresh_token !== refresh.token) return null;
    if (!next?.access_token || !next.user) {
      throw new ApiError("Supabase không trả về phiên đăng nhập hợp lệ.", { status: 502 });
    }
    saveCloudSession(next, config);
    return next.access_token;
  }).catch((error) => {
    const isExpired = ["refresh_token_not_found", "refresh_token_already_used",
      "session_not_found", "session_expired", "user_banned"].includes(error.code) || error.status === 401;
    if (!isExpired) throw error;
    if (readCloudSession()?.refresh_token === refresh.token) clearCloudSession();
    return null;
  }).finally(() => {
    if (pendingRefresh === refresh) pendingRefresh = undefined;
  });
  return refresh.promise;
}

setAccessTokenProvider(getCloudAccessToken);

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
  return belongsToProject(session, getConfig()) ? normalizeCloudUser(session.user) : null;
}

export const signIn = (email, password) => signInCloud(email, password);

export async function signInCloud(email, password, config = getConfig()) {
  try {
    const data = await authRequest("token?grant_type=password", {
      config,
      method: "POST",
      body: { email: String(email).trim(), password: String(password) },
      accessToken: null,
    });
    saveCloudSession(data, config);
    markCloudVerified();
    return {
      user: normalizeCloudUser(data?.user),
      session: { expiresAt: data?.expires_at || null, mode: DATA_MODES.CLOUD },
    };
  } catch (error) {
    if (isCloudConnectionError(error)) {
      markCloudOffline(error);
    }
    throw error;
  }
}

export async function signUp({ name, email, password }) {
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
  if (!belongsToProject(session, config)) return;
  try {
    await authRequest("logout", { config, method: "POST", accessToken: session.access_token });
  } catch {
    // The local Cloud session has already been cleared.
  }
}

export const signOut = () => signOutCloud();

export async function getSession(role) {
  const accessToken = await getCloudAccessToken();
  const cloudSession = readCloudSession();
  if (!accessToken || !cloudSession?.user) return null;
  const [profile] = await restGet("profiles", {
    select: "id,name,email,role,is_active",
    eq: { auth_user_id: cloudSession.user.id, is_active: true },
    limit: 1,
  }, { useCache: false, accessToken });
  if (!profile || (role && profile.role !== role)) {
    throw new ApiError("Tài khoản hiện tại chưa có hồ sơ hoạt động hoặc không có quyền vào khu vực này.", {
      status: 403,
      code: "FORBIDDEN",
    });
  }
  markCloudVerified();
  return { ...profile, displayName: profile.name, isActive: profile.is_active };
}

export async function requestPasswordReset(email) {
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
