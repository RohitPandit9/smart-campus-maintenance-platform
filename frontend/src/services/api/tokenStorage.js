import {
  REFRESH_TOKEN_EXPIRES_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
} from "../../config";

/**
 * Session persistence helpers shared by the Axios client, the auth service and
 * the auth context. The backend rotates the refresh token on every refresh, so
 * all three values are replaced together.
 */
export const AUTH_EXPIRED_EVENT = "campuscare:auth-expired";
export const AUTH_REFRESHED_EVENT = "campuscare:auth-refreshed";

export function getAccessToken() {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getRefreshToken() {
  return window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
}

export const SESSION_KEY = "campuscare_session_generation";
export function generation() {
  return window.localStorage.getItem(SESSION_KEY);
}

// A bounded wait avoids leaving a second tab hanging behind a suspended owner.
// Without Web Locks we decline automatic rotation instead of racing the server.
export async function sessionLock(action, rotation = false) {
  if (!navigator.locks?.request) {
    if (rotation)
      throw new Error(
        "Automatic refresh requires a secure browser context. Sign in again.",
      );
    return action();
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    return await navigator.locks.request(
      "campuscare-session",
      { signal: controller.signal },
      () => {
        clearTimeout(timer);
        return action();
      },
    );
  } catch (err) {
    if (controller.signal.aborted)
      throw new Error("Session update is busy in another tab. Please retry.");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function saveSession(payload, fresh = false) {
  if (!payload) return;
  if (!payload.token || !payload.refreshToken || !payload.refreshTokenExpiresAt)
    throw new Error("Incomplete sign-in response.");
  if (payload.refreshToken) {
    window.localStorage.setItem(
      REFRESH_TOKEN_STORAGE_KEY,
      payload.refreshToken,
    );
  }
  if (payload.refreshTokenExpiresAt) {
    window.localStorage.setItem(
      REFRESH_TOKEN_EXPIRES_KEY,
      payload.refreshTokenExpiresAt,
    );
  }
  window.localStorage.setItem(TOKEN_STORAGE_KEY, payload.token);
  if (fresh) window.localStorage.setItem(SESSION_KEY, crypto.randomUUID());
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_EXPIRES_KEY);
}

export function isRefreshTokenExpired() {
  const expiresAt = window.localStorage.getItem(REFRESH_TOKEN_EXPIRES_KEY);
  if (!expiresAt) return false;
  const expiresAtMs = new Date(expiresAt).getTime();
  return Number.isFinite(expiresAtMs) && expiresAtMs <= Date.now();
}

export function notifyAuthExpired() {
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
}

export function notifyAuthRefreshed(user) {
  window.dispatchEvent(
    new CustomEvent(AUTH_REFRESHED_EVENT, { detail: { user } }),
  );
}
