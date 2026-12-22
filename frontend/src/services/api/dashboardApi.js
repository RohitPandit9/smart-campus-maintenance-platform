import { USE_MOCK_API } from "../../config";
import apiClient from "./apiClient";

// P7-003: dynamic import so mock code is eliminated from production builds.
const mockDashboardApi = USE_MOCK_API
  ? (await import("../mock/mockDashboardApi")).default
  : null;

/**
 * Dashboard & analytics service — identical signatures in both modes.
 *
 * API mode endpoints:
 *   GET /dashboard/student
 *   GET /dashboard/staff
 *   GET /dashboard/admin
 *   GET /admin/analytics
 */
const dashboardApi = mockDashboardApi ?? {
  getStudentDashboard: async () =>
    (await apiClient.get("/dashboard/student")).data,
  getStaffDashboard: async () => (await apiClient.get("/dashboard/staff")).data,
  getAdminDashboard: async (params) =>
    (await apiClient.get("/dashboard/admin", { params })).data,
  getAnalytics: async (params) =>
    (await apiClient.get("/admin/analytics", { params })).data,
};

export default dashboardApi;
