/**
 * AnatomAR — Authentication Service.
 * Cloud mode: Supabase GoTrue `/auth/v1/*`.
 * Local Demo mode: `local-adapter` (`js/api.js`).
 * Session tokens are never logged or placed in URLs.
 */

import { getConfig, isCloudConfigured } from "./config.js";
import { ApiError, authRequest, setAccessTokenProvider } from "./http-client.js";
import { localAdapter } from "./local-adapter.js";
import { DATA_MODES, setDataMode } from "./mode-state.js";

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
  try {
    globalThis.sessionStorage?.removeItem(CLOUD_SESSION_KEY);
  } catch {
    // ignore
  }
}

setAccessTokenProvider(() => readCloudSession()?.access_token || null);

function shouldAttemptCloud() {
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
    role: meta.role || "student",
    isActive: true,
  };
}

export async function signIn(email, password) {
  const cfg = getConfig();
  if (!shouldAttemptCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localAdapter.signIn(email, password);
  }
  try {
    const data = await authRequest("token?grant_type=password", {
      method: "POST",
      body: { email: String(email).trim(), password: String(password) },
      accessToken: null,
    });
    saveCloudSession(data);
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
    return {
      user: normalizeCloudUser(data?.user),
      session: { expiresAt: data?.expires_at || null, mode: DATA_MODES.CLOUD },
    };
  } catch (error) {
    if (error instanceof ApiError && error.isNetwork && cfg.mode === "auto") {
      setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: error.message });
      return localAdapter.signIn(email, password);
    }
    throw error;
  }
}

export async function signUp({ name, email, password }) {
  const cfg = getConfig();
  if (!shouldAttemptCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localAdapter.signUp({ name, email, password });
  }
  try {
    const data = await authRequest("signup", {
      method: "POST",
      body: {
        email: String(email).trim(),
        password: String(password),
        data: { full_name: String(name || "").trim(), role: "student" },
      },
      accessToken: null,
    });
    if (data?.access_token) saveCloudSession(data);
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
    return {
      user: normalizeCloudUser(data?.user),
      session: data?.access_token
        ? { expiresAt: data?.expires_at || null, mode: DATA_MODES.CLOUD }
        : null,
    };
  } catch (error) {
    if (error instanceof ApiError && error.isNetwork && cfg.mode === "auto") {
      setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: error.message });
      return localAdapter.signUp({ name, email, password });
    }
    throw error;
  }
}

export async function signOut() {
  if (shouldAttemptCloud()) {
    const session = readCloudSession();
    if (session?.access_token) {
      try {
        await authRequest("logout", { method: "POST", accessToken: session.access_token });
      } catch {
        // Always clear local session even if remote logout fails.
      }
    }
    clearCloudSession();
  }
  await localAdapter.signOut();
}

export async function getSession(role) {
  if (shouldAttemptCloud()) {
    const cloudSession = readCloudSession();
    if (cloudSession?.user) {
      const user = normalizeCloudUser(cloudSession.user);
      if (role && user.role !== role) {
        throw new ApiError("Tài khoản hiện tại không có quyền vào khu vực này.", {
          status: 403,
          code: "FORBIDDEN",
          isAuth: true,
        });
      }
      return user;
    }
    if (getConfig().mode === "cloud") return null;
  }
  return localAdapter.getSession(role);
}

export async function requestPasswordReset(email, newPassword) {
  if (!shouldAttemptCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localAdapter.requestPasswordReset(email, newPassword);
  }
  await authRequest("recover", {
    method: "POST",
    body: { email: String(email).trim() },
    accessToken: null,
  });
  return { ok: true, mode: DATA_MODES.CLOUD, message: "Đã gửi yêu cầu khôi phục mật khẩu qua email." };
}
