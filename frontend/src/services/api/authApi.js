import { USE_MOCK_API } from "../../config";
import apiClient from "./apiClient";

// P7-003: dynamic import so the mock layer (and its seed credentials) is
// eliminated from production builds where USE_MOCK_API is false.
const mockAuthApi = USE_MOCK_API
  ? (await import("../mock/mockAuthApi")).default
  : null;
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
  sessionLock,
  generation,
  notifyAuthExpired,
} from "./tokenStorage";

/**
 * Authentication service.
 *
 * Mock mode  → resolves against the local mock store (src/services/mock).
 * API mode   → calls the Spring Boot endpoints:
 *                POST /auth/login
 *                POST /auth/register
 *                POST /auth/refresh
 *                POST /auth/logout
 *                GET  /users/me
 *                PATCH /users/me
 *                GET  /users/me/notification-preferences
 *                PUT  /users/me/notification-preferences
 *
 * Function names and return shapes are identical in both modes:
 *   login/register(payload)         → { token, refreshToken, refreshTokenExpiresAt, user }
 *   getCurrentUser()                → user | null
 *   updateProfile(payload)          → user
 *   getNotificationPreferences()    → preferences
 *   updateNotificationPreferences() → preferences
 *   logout()                        → void (sends the refresh token for revocation)
 */
const authApi = mockAuthApi ?? {
  login: async (payload) => {
    const result = (await apiClient.post("/auth/login", payload)).data;
    await sessionLock(() => saveSession(result, true));
    return result;
  },
  register: async (payload) => {
    const result = (await apiClient.post("/auth/register", payload)).data;
    await sessionLock(() => saveSession(result, true));
    return result;
  },
  getCurrentUser: async () => {
    if (!getAccessToken()) return null;
    return (await apiClient.get("/users/me")).data;
  },
  updateProfile: async (payload) =>
    (await apiClient.patch("/users/me", payload)).data,
  getNotificationPreferences: async () =>
    (await apiClient.get("/users/me/notification-preferences")).data,
  updateNotificationPreferences: async (payload) =>
    (await apiClient.put("/users/me/notification-preferences", payload)).data,
  logout: async () => {
    const current = generation();
    let token;
    const detach = () => {
      if (generation() !== current) return;
      token = getRefreshToken();
      clearSession();
      notifyAuthExpired();
    };
    try {
      await sessionLock(detach);
    } catch {
      detach();
    }
    if (token) await apiClient.post("/auth/logout", { refreshToken: token });
  },
};

export default authApi;
