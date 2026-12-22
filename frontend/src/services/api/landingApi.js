import { USE_MOCK_API } from "../../config";
import { OPEN_STATUSES } from "../../constants";

// P7-003: dynamic import so the mock store (and seed data) is eliminated from
// production builds; in real-API mode the stubs are never exercised because
// every consumer first checks hasPreviewData().
const { getDb, refreshDb } = USE_MOCK_API
  ? await import("../mock/mockStore")
  : {
      getDb: () => ({ complaints: [], users: [], departments: [] }),
      refreshDb: () => {},
    };

/**
 * Public data for the landing page product previews.
 * Reads from the mock store without requiring authentication.
 * There is no public preview endpoint on the backend, so in real API mode
 * `hasPreviewData()` is false and consumers hide the preview panels instead
 * of rendering misleading zero/empty statistics.
 */
export function hasPreviewData() {
  return USE_MOCK_API;
}

function getPreviewComplaints(limit = 5) {
  if (USE_MOCK_API) {
    refreshDb();
    const db = getDb();
    return [...db.complaints]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  }
  // Future: return (await apiClient.get('/preview/complaints')).data;
  return [];
}

function getPreviewStats() {
  if (USE_MOCK_API) {
    refreshDb();
    const db = getDb();
    const complaints = db.complaints;
    return {
      total: complaints.length,
      open: complaints.filter((c) => OPEN_STATUSES.includes(c.status)).length,
      pending: complaints.filter((c) =>
        ["SUBMITTED", "ASSIGNED", "REOPENED"].includes(c.status),
      ).length,
      resolved: complaints.filter((c) =>
        ["RESOLVED", "VERIFIED"].includes(c.status),
      ).length,
      inProgress: complaints.filter((c) => c.status === "IN_PROGRESS").length,
    };
  }
  return { total: 0, open: 0, pending: 0, resolved: 0, inProgress: 0 };
}

function getPreviewUsers() {
  if (USE_MOCK_API) {
    const db = getDb();
    return db.users.map(({ password, ...rest }) => rest);
  }
  return [];
}

function getPreviewDepartments() {
  if (USE_MOCK_API) {
    return getDb().departments;
  }
  return [];
}

/** Daily submitted/resolved counts for the last `days` days (hero trend chart). */
function getPreviewTrend(days = 7) {
  if (!USE_MOCK_API) return [];
  refreshDb();
  const complaints = getDb().complaints;
  const DAY = 86400000;
  const resolvedAt = (c) =>
    c.resolution?.at ||
    (["RESOLVED", "VERIFIED"].includes(c.status) ? c.updatedAt : null);
  const buckets = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const start = new Date(Date.now() - i * DAY);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + DAY);
    buckets.push({
      date: start.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      }),
      submitted: complaints.filter(
        (c) => new Date(c.createdAt) >= start && new Date(c.createdAt) < end,
      ).length,
      resolved: complaints.filter((c) => {
        const at = resolvedAt(c);
        return at && new Date(at) >= start && new Date(at) < end;
      }).length,
    });
  }
  return buckets;
}

const landingApi = {
  hasPreviewData,
  getPreviewComplaints,
  getPreviewStats,
  getPreviewTrend,
  getPreviewUsers,
  getPreviewDepartments,
};
export default landingApi;
