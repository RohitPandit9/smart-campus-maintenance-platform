import { OPEN_STATUSES, ROLES } from "../../constants";
import { buildAnalyticsReport } from "../../utils/analytics";
import { delay, getDb, refreshDb, getCurrentMockUser } from "./mockStore";

async function getStudentDashboard() {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.STUDENT) {
    throw new Error(
      "An active student account is required to view this dashboard.",
    );
  }
  const mine = getDb()
    .complaints.filter((complaint) => complaint.reportedBy === user.id)
    .sort(
      (left, right) => new Date(right.createdAt) - new Date(left.createdAt),
    );
  const counts = {
    total: mine.length,
    pending: mine.filter((complaint) =>
      ["SUBMITTED", "ASSIGNED", "REOPENED"].includes(complaint.status),
    ).length,
    inProgress: mine.filter((complaint) => complaint.status === "IN_PROGRESS")
      .length,
    resolved: mine.filter((complaint) =>
      ["RESOLVED", "VERIFIED"].includes(complaint.status),
    ).length,
  };
  return {
    counts,
    recent: mine.slice(0, 5),
    activity: buildActivity(mine.slice(0, 6)),
  };
}

async function getStaffDashboard() {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.STAFF) {
    throw new Error(
      "An active staff account is required to view this dashboard.",
    );
  }
  const db = getDb();
  const all = db.complaints;
  const withDepartmentName = (complaint) => ({
    ...complaint,
    departmentName:
      db.departments.find(
        (department) => department.id === complaint.departmentId,
      )?.name || "Not mapped",
  });
  const assigned = all
    .filter(
      (complaint) =>
        complaint.assignedTo === user.id && complaint.status !== "WITHDRAWN",
    )
    .map(withDepartmentName);
  const unassigned = all
    .filter((complaint) => {
      const category = db.categories.find(
        (entry) => entry.id === complaint.categoryId,
      );
      const departmentId = complaint.departmentId || category?.departmentId;
      const department = db.departments.find(
        (entry) => entry.id === departmentId,
      );
      return (
        !complaint.assignedTo &&
        OPEN_STATUSES.includes(complaint.status) &&
        department?.active &&
        departmentId === user.departmentId
      );
    })
    .map(withDepartmentName);
  const counts = {
    assigned: assigned.length,
    inProgress: assigned.filter(
      (complaint) => complaint.status === "IN_PROGRESS",
    ).length,
    pending: assigned.filter((complaint) => complaint.status === "ASSIGNED")
      .length,
    resolved: assigned.filter((complaint) =>
      ["RESOLVED", "VERIFIED"].includes(complaint.status),
    ).length,
    unassigned: unassigned.length,
  };
  const priorityDistribution = ["CRITICAL", "HIGH", "MEDIUM", "LOW"].map(
    (priority) => ({
      priority,
      count: assigned.filter((complaint) => complaint.priority === priority)
        .length,
    }),
  );
  return {
    counts,
    assigned: assigned.sort(
      (left, right) => new Date(right.updatedAt) - new Date(left.updatedAt),
    ),
    unassigned,
    slaRules: db.slaRules,
    priorityDistribution,
  };
}

function getReport(db, filters = {}) {
  return buildAnalyticsReport({
    complaints: db.complaints,
    departments: db.departments,
    categories: db.categories,
    locations: db.locations,
    slaRules: db.slaRules,
    filters,
  });
}

async function getAdminDashboard(filters = {}) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.ADMIN) {
    throw new Error(
      "An active admin account is required to view this dashboard.",
    );
  }
  const report = getReport(getDb(), filters);
  return {
    ...report,
    avgResolutionHours: report.metrics.averageResolutionHours,
    counts: {
      ...report.counts,
      assignedToStaff: getDb().complaints.filter((complaint) =>
        Boolean(complaint.assignedTo),
      ).length,
      unassigned: report.complaints.filter(
        (complaint) =>
          !complaint.assignedTo && OPEN_STATUSES.includes(complaint.status),
      ).length,
    },
  };
}

async function getAnalytics(filters = {}) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.ADMIN) {
    throw new Error("An active admin account is required to view analytics.");
  }
  return getReport(getDb(), filters);
}

function buildActivity(complaints) {
  const events = [];
  complaints.forEach((complaint) => {
    (Array.isArray(complaint.statusHistory)
      ? complaint.statusHistory
      : []
    ).forEach((history) => {
      events.push({
        id: `${complaint.id}-${history.status}-${history.at}`,
        complaintId: complaint.id,
        title: complaint.title,
        status: history.status,
        note: history.note,
        at: history.at,
      });
    });
  });
  return events.sort((left, right) => new Date(right.at) - new Date(left.at));
}

const mockDashboardApi = {
  getStudentDashboard,
  getStaffDashboard,
  getAdminDashboard,
  getAnalytics,
};
export default mockDashboardApi;
