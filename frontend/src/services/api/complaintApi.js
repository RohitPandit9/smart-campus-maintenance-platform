import { USE_MOCK_API } from "../../config";
import apiClient from "./apiClient";

// P7-003: dynamic import so mock code is eliminated from production builds.
const mockComplaintApi = USE_MOCK_API
  ? (await import("../mock/mockComplaintApi")).default
  : null;

/**
 * Complaint service — identical signatures in mock and API mode.
 *
 * Mock mode → local store. API mode → Spring Boot:
 *   GET    /complaints/my
 *   GET    /complaints
 *   GET    /complaints/{id}
 *   POST   /complaints
 *   PATCH  /complaints/{id}/status
 *   POST   /complaints/{id}/comments
 *   POST   /complaints/{id}/assignments
 *   POST   /complaints/{id}/feedback
 */
const complaintApi = mockComplaintApi ?? {
  getMyComplaints: async () => (await apiClient.get("/complaints/my")).data,
  getComplaintPage: async (params, { mine = false, signal } = {}) =>
    (
      await apiClient.get(mine ? "/complaints/my" : "/complaints", {
        params,
        signal,
      })
    ).data,
  getAllComplaints: async () => (await apiClient.get("/complaints")).data,
  getComplaintById: async (id) =>
    (await apiClient.get(`/complaints/${id}`)).data,
  createComplaint: async (payload) =>
    (await apiClient.post("/complaints", payload)).data,
  updateStatus: async (id, status, note) =>
    (await apiClient.patch(`/complaints/${id}/status`, { status, note })).data,
  addComment: async (id, text) =>
    (await apiClient.post(`/complaints/${id}/comments`, { text })).data,
  assignComplaint: async (id, staffId, departmentId) =>
    (
      await apiClient.post(`/complaints/${id}/assignments`, {
        staffId,
        departmentId,
      })
    ).data,
  claimComplaint: async (id) =>
    (await apiClient.post(`/complaints/${id}/claim`)).data,
  withdrawComplaint: async (id, payload) =>
    (
      await apiClient.post(
        "/complaints/" + encodeURIComponent(id) + "/withdraw",
        payload,
      )
    ).data,
  verifyResolution: async (id) =>
    (await apiClient.post(`/complaints/${id}/verify`)).data,
  updatePriority: async (id, priority) =>
    (await apiClient.patch(`/complaints/${id}`, { priority })).data,
  // Backend DTO for single-image resolution: Resolve(note, image:String, evidenceImages:List<String>).
  // Preserve the array contract with at most one image.
  addResolution: async (id, note, evidenceImages) => {
    const images = Array.isArray(evidenceImages)
      ? evidenceImages
      : evidenceImages
        ? [evidenceImages]
        : [];
    if (images.length > 1) throw new Error("Choose one resolution image.");
    const payload = images.length ? { note, evidenceImages: images } : { note };
    return (await apiClient.post(`/complaints/${id}/resolution`, payload)).data;
  },
  reopenComplaint: async (id, reason) =>
    (await apiClient.post(`/complaints/${id}/reopen`, { reason })).data,
  addFeedback: async (id, rating, comment) =>
    (await apiClient.post(`/complaints/${id}/feedback`, { rating, comment }))
      .data,
};

export default complaintApi;
