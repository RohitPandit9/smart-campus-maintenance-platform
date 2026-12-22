/**
 * Central application configuration.
 *
 * VITE_USE_MOCK_API  – "true" uses the local mock data layer (development only).
 *                      "false" hits the real Spring Boot backend via Axios.
 * VITE_API_BASE_URL  – Base URL of the Java Spring Boot REST API.
 */

export const USE_MOCK_API =
  (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API) === "true";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

/** localStorage key where the access token is stored. */
export const TOKEN_STORAGE_KEY = "campuscare_auth_token";

/** localStorage keys for the rotating refresh token issued by the backend. */
export const REFRESH_TOKEN_STORAGE_KEY = "campuscare_refresh_token";
export const REFRESH_TOKEN_EXPIRES_KEY = "campuscare_refresh_token_expires_at";

/** Simulated network latency range (ms) for mock API calls. */
export const MOCK_LATENCY_MIN = 300;
export const MOCK_LATENCY_MAX = 700;
