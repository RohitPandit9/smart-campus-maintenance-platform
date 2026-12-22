import { USE_MOCK_API } from "../../config";
import apiClient from "./apiClient";

// P7-003: dynamic import so mock code is eliminated from production builds.
const mockAdminApi = USE_MOCK_API
  ? (await import("../mock/mockAdminApi")).default
  : null;

/**
 * Admin service — users, departments, categories, locations, SLA, staff, notifications.
 * Identical signatures in mock and API mode.
 *
 * API mode endpoints:
 *   GET  /admin/users          POST /admin/users
 *   PATCH /admin/users/{id}
 *   GET  /admin/departments    POST /admin/departments
 *   PATCH /admin/departments/{id}
 *   GET  /admin/categories    POST /admin/categories
 *   PATCH /admin/categories/{id}
 *   GET  /admin/locations      POST /admin/locations
 *   PATCH /admin/locations/{id}
 *   GET  /admin/sla            PUT  /admin/sla
 *   GET  /admin/staff
 *   GET  /notifications         PATCH /notifications/{id}/read
 *   POST /notifications/read-all  DELETE /notifications/{id}
 */
const adminApi = mockAdminApi ?? {
  getUsers: async () => (await apiClient.get("/admin/users")).data,
  createUser: async (payload) =>
    (await apiClient.post("/admin/users", payload)).data,
  updateUser: async (id, patch) =>
    (await apiClient.patch(`/admin/users/${id}`, patch)).data,
  toggleUserActive: async (id) =>
    (await apiClient.patch(`/admin/users/${id}/toggle-active`)).data,
  getDepartment: async (id) =>
    (await apiClient.get(`/admin/departments/${encodeURIComponent(id)}`)).data,
  getDepartments: async () => (await apiClient.get("/admin/departments")).data,
  createDepartment: async (payload) =>
    (await apiClient.post("/admin/departments", payload)).data,
  updateDepartment: async (id, patch) =>
    (await apiClient.patch(`/admin/departments/${id}`, patch)).data,
  toggleDepartmentActive: async (id) =>
    (await apiClient.patch(`/admin/departments/${id}/toggle-active`)).data,
  getCategories: async () => (await apiClient.get("/admin/categories")).data,
  createCategory: async (payload) =>
    (await apiClient.post("/admin/categories", payload)).data,
  updateCategory: async (id, patch) =>
    (await apiClient.patch(`/admin/categories/${id}`, patch)).data,
  toggleCategoryActive: async (id) =>
    (await apiClient.patch(`/admin/categories/${id}/toggle-active`)).data,
  getBuildings: async () =>
    (await apiClient.get("/admin/locations/buildings")).data,
  createBuilding: async (payload) =>
    (await apiClient.post("/admin/locations/buildings", payload)).data,
  updateBuilding: async (id, patch) =>
    (await apiClient.patch(`/admin/locations/buildings/${id}`, patch)).data,
  toggleBuildingActive: async (id) =>
    (await apiClient.patch(`/admin/locations/buildings/${id}/toggle-active`))
      .data,
  getLocations: async () => (await apiClient.get("/admin/locations")).data,
  createLocation: async (payload) =>
    (await apiClient.post("/admin/locations", payload)).data,
  updateLocation: async (id, patch) =>
    (await apiClient.patch(`/admin/locations/${id}`, patch)).data,
  toggleLocationActive: async (id) =>
    (await apiClient.patch(`/admin/locations/${id}/toggle-active`)).data,
  getSlaRules: async () => (await apiClient.get("/admin/sla")).data,
  updateSlaRules: async (rules) =>
    (await apiClient.put("/admin/sla", { rules })).data,
  getStaff: async () => (await apiClient.get("/admin/staff")).data,
  getNotifications: async () => (await apiClient.get("/notifications")).data,
  markNotificationRead: async (id) =>
    (await apiClient.patch(`/notifications/${id}/read`)).data,
  markAllNotificationsRead: async () =>
    (await apiClient.post("/notifications/read-all")).data,
  deleteNotification: async (id) =>
    (await apiClient.delete(`/notifications/${id}`)).data,
};

export default adminApi;
