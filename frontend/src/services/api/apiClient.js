import axios from "axios";
import { API_BASE_URL } from "../../config";
import {
  clearSession,
  generation,
  getAccessToken,
  getRefreshToken,
  isRefreshTokenExpired,
  notifyAuthExpired,
  notifyAuthRefreshed,
  saveSession,
  sessionLock,
} from "./tokenStorage";

const AUTH_MS = 15000;
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

function authRequest(config) {
  return config.url?.startsWith("/auth/");
}

apiClient.interceptors.request.use((config) => {
  if (authRequest(config)) {
    config.timeout = AUTH_MS;
    return config;
  }
  if (config.timeout === 30000) {
    if (
      config.responseType === "blob" ||
      config.data?.image ||
      config.data?.evidenceImages ||
      config.data?.profilePhoto
    ) {
      config.timeout = 60000;
    } else if (
      config.method !== "get" ||
      ["/admin/analytics", "/dashboard/admin"].includes(config.url)
    ) {
      config.timeout = 45000;
    }
  }
  if (config._retry && config.session !== generation())
    throw new Error("Session changed. Reload the page.");
  config.session = generation();
  const token = getAccessToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  else delete config.headers.Authorization;
  return config;
});

const expired = () => new Error("Session expired. Please sign in again.");
function expire() {
  clearSession();
  notifyAuthExpired();
  throw expired();
}

function refreshSession(config) {
  return sessionLock(async () => {
    if (config.session !== generation() || !getAccessToken()) throw expired();
    // A previous request or a different tab may have rotated while we waited.
    if (config.headers.Authorization !== "Bearer " + getAccessToken()) return;
    const refreshToken = getRefreshToken();
    if (!refreshToken || isRefreshTokenExpired()) expire();
    const unchanged = () =>
      generation() === config.session && getRefreshToken() === refreshToken;
    let response;
    try {
      response = await axios.post(
        API_BASE_URL + "/auth/refresh",
        { refreshToken },
        { timeout: AUTH_MS },
      );
    } catch (err) {
      if (!unchanged()) throw expired();
      if (err.response?.status === 401) expire();
      const message = timedOut(err)
        ? "Session refresh timed out."
        : err.response
          ? "Session service temporarily unavailable."
          : "Network unavailable during session refresh.";
      throw new Error(message + " Please retry.");
    }
    if (!unchanged()) throw expired();
    const payload = response.data?.data ?? response.data;
    saveSession(payload);
    if (payload.user) notifyAuthRefreshed(payload.user);
  }, true);
}

function timedOut(error) {
  return ["ECONNABORTED", "ETIMEDOUT"].includes(error.code);
}

function errorMessage(error) {
  if (timedOut(error)) {
    if (error.config?.timeoutErrorMessage)
      return error.config.timeoutErrorMessage;
    return error.config?.method === "get" || authRequest(error.config || {})
      ? "Request timed out. Please try again."
      : "Request timed out. Check whether your change was saved before retrying.";
  }
  const data = error.response?.data;
  const first =
    data?.errors &&
    typeof data.errors === "object" &&
    Object.values(data.errors).find(Boolean);
  return (
    first ||
    data?.message ||
    data?.error ||
    "Unable to reach the service. Check your connection."
  );
}

apiClient.interceptors.response.use(
  (response) => {
    if (
      !authRequest(response.config) &&
      response.config.session !== generation()
    )
      throw expired();
    if (
      response.data &&
      Object.prototype.hasOwnProperty.call(response.data, "data")
    ) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error) => {
    const { config, response } = error;
    if (axios.isCancel(error) || config?.signal?.aborted)
      throw new Error("Request cancelled.");
    if (
      response?.status === 401 &&
      config &&
      !authRequest(config) &&
      !config._retry
    ) {
      config._retry = true;
      await refreshSession(config);
      if (config.signal?.aborted) throw new Error("Request cancelled.");
      return apiClient(config);
    }
    // Do not propagate Axios config, Authorization headers or request bodies.
    const clean = new Error(errorMessage(error));
    clean.status = response?.status;
    if (response) clean.response = { status: response.status };
    throw clean;
  },
);

export default apiClient;
