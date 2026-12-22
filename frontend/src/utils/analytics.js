import {
  COMPLAINT_STATUSES,
  OPEN_STATUSES,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "../constants";
import { evaluateComplaintSla } from "./sla";

const COMPLETED_STATUSES = ["RESOLVED", "VERIFIED"];

export const EMPTY_ANALYTICS_FILTERS = {
  from: "",
  to: "",
  departmentId: "",
  buildingId: "",
  locationId: "",
  priority: "",
  categoryId: "",
};

export function getAnalyticsDateRangeError(filters) {
  return filters.from && filters.to && filters.from > filters.to
    ? "The start date must be on or before the end date."
    : "";
}

function parseDate(value, endOfDay = false) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  let date;
  if (match) {
    date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 999 : 0,
    );
    if (
      date.getFullYear() !== Number(match[1]) ||
      date.getMonth() !== Number(match[2]) - 1 ||
      date.getDate() !== Number(match[3])
    ) {
      return null;
    }
    return date;
  }
  date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function getDateBounds(filters) {
  const start = filters.from ? parseDate(filters.from) : null;
  const end = filters.to ? parseDate(filters.to, true) : null;
  if ((filters.from && !start) || (filters.to && !end)) {
    throw new Error("Enter valid start and end dates.");
  }
  if (start && end && start.getTime() > end.getTime()) {
    throw new Error("The start date must be on or before the end date.");
  }
  return { start, end };
}

function mapById(records = []) {
  return new Map(records.map((record) => [record.id, record]));
}

function categoryFor(complaint, categoriesById, categoriesByName) {
  return (
    categoriesById.get(complaint.categoryId) ||
    categoriesByName.get(String(complaint.category || "").toLowerCase()) ||
    null
  );
}

function departmentIdFor(complaint, categoriesById, categoriesByName) {
  return (
    complaint.departmentId ||
    categoryFor(complaint, categoriesById, categoriesByName)?.departmentId ||
    ""
  );
}

function locationFor(complaint, locationsById, locationsByLabel) {
  return (
    locationsById.get(complaint.locationId) ||
    locationsByLabel.get(String(complaint.location || "").toLowerCase()) ||
    null
  );
}

export function filterComplaints(complaints, filters = {}, lookups = {}) {
  const { start, end } = getDateBounds(filters);
  const selectedCategoryId = filters.categoryId || filters.category;
  const categoriesById = mapById(lookups.categories);
  const categoriesByName = new Map(
    (lookups.categories || []).map((category) => [
      String(category.name || "").toLowerCase(),
      category,
    ]),
  );
  const locationsById = mapById(lookups.locations);
  const locationsByLabel = new Map(
    (lookups.locations || []).map((location) => [
      String(location.name || location.label || "").toLowerCase(),
      location,
    ]),
  );

  return (complaints || []).filter((complaint) => {
    const submittedAt = parseDate(complaint.createdAt);
    if (start && (!submittedAt || submittedAt.getTime() < start.getTime()))
      return false;
    if (end && (!submittedAt || submittedAt.getTime() > end.getTime()))
      return false;
    if (filters.priority && complaint.priority !== filters.priority)
      return false;

    const category = categoryFor(complaint, categoriesById, categoriesByName);
    if (
      selectedCategoryId &&
      complaint.categoryId !== selectedCategoryId &&
      category?.id !== selectedCategoryId
    ) {
      return false;
    }

    const departmentId = departmentIdFor(
      complaint,
      categoriesById,
      categoriesByName,
    );
    if (filters.departmentId && departmentId !== filters.departmentId)
      return false;

    const location = locationFor(complaint, locationsById, locationsByLabel);
    if (
      filters.locationId &&
      complaint.locationId !== filters.locationId &&
      location?.id !== filters.locationId
    ) {
      return false;
    }
    if (
      filters.buildingId &&
      complaint.buildingId !== filters.buildingId &&
      location?.buildingId !== filters.buildingId
    ) {
      return false;
    }
    return true;
  });
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
  }).format(date);
}

function monthlyRange(filters, now) {
  const selectedStart = filters.from ? parseDate(filters.from) : null;
  const selectedEnd = filters.to ? parseDate(filters.to, true) : null;
  let start;
  let end;

  if (selectedStart) {
    start = new Date(selectedStart.getFullYear(), selectedStart.getMonth(), 1);
  } else if (selectedEnd) {
    start = new Date(selectedEnd.getFullYear(), selectedEnd.getMonth() - 11, 1);
  } else {
    start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  }

  if (selectedEnd) {
    end = new Date(selectedEnd.getFullYear(), selectedEnd.getMonth(), 1);
  } else {
    end = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  if (start > end) return { buckets: [], truncated: false };
  const earliest = new Date(end.getFullYear(), end.getMonth() - 119, 1);
  const truncated = start < earliest;
  if (start < earliest) start = earliest;

  const buckets = [];
  for (
    let cursor = new Date(start);
    cursor <= end;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  ) {
    buckets.push({
      key: monthKey(cursor),
      month: monthLabel(cursor),
      submitted: 0,
      resolved: 0,
    });
  }
  return { buckets, truncated };
}

function complaintDepartmentName(
  complaint,
  departmentsById,
  categoriesById,
  categoriesByName,
) {
  const departmentId = departmentIdFor(
    complaint,
    categoriesById,
    categoriesByName,
  );
  return departmentsById.get(departmentId)?.name || "Unassigned";
}

function resolutionEvents(complaint) {
  const statusEvents = (
    Array.isArray(complaint.statusHistory) ? complaint.statusHistory : []
  )
    .filter((entry) => entry.status === "RESOLVED" && entry.at)
    .map((entry) => entry.at);
  const fallbackEvents = statusEvents.length
    ? []
    : [
        ...(Array.isArray(complaint.resolutionHistory)
          ? complaint.resolutionHistory
          : []
        ).map((entry) => entry.at),
        complaint.resolution?.at,
      ];
  return [...new Set([...statusEvents, ...fallbackEvents].filter(Boolean))];
}

function average(values) {
  const valid = values.filter((value) => Number.isFinite(value) && value >= 0);
  return valid.length
    ? valid.reduce((total, value) => total + value, 0) / valid.length
    : null;
}

function percent(numerator, denominator) {
  return denominator ? (numerator / denominator) * 100 : null;
}

export function buildAnalyticsReport({
  complaints = [],
  departments = [],
  categories = [],
  locations = [],
  slaRules = [],
  filters = {},
  now = new Date(),
}) {
  const filtered = filterComplaints(complaints, filters, {
    categories,
    locations,
  });
  const departmentsById = mapById(departments);
  const categoriesById = mapById(categories);
  const categoriesByName = new Map(
    categories.map((category) => [
      String(category.name || "").toLowerCase(),
      category,
    ]),
  );
  const assessments = filtered.map((complaint) => ({
    complaint,
    assessment: evaluateComplaintSla(complaint, slaRules, now.getTime()),
  }));
  const completed = assessments.filter(({ complaint }) =>
    COMPLETED_STATUSES.includes(complaint.status),
  );
  const eligibleCompleted = completed.filter(
    ({ assessment }) => assessment.compliant != null,
  );
  const compliantCount = eligibleCompleted.filter(
    ({ assessment }) => assessment.compliant,
  ).length;
  const resolutionTimes = completed
    .map(({ assessment }) => assessment.resolutionTimeMs)
    .filter((value) => value != null)
    .map((value) => value / (60 * 60 * 1000));
  const statusCounts = new Map(
    COMPLAINT_STATUSES.map((status) => [
      status,
      filtered.filter((complaint) => complaint.status === status).length,
    ]),
  );

  const byPriority = PRIORITIES.map((priority) => {
    const group = assessments.filter(
      ({ complaint }) => complaint.priority === priority,
    );
    const groupCompleted = group.filter(({ complaint }) =>
      COMPLETED_STATUSES.includes(complaint.status),
    );
    const groupEligible = groupCompleted.filter(
      ({ assessment }) => assessment.compliant != null,
    );
    const within = groupEligible.filter(
      ({ assessment }) => assessment.compliant,
    ).length;
    const rule = slaRules.find((candidate) => candidate.priority === priority);
    return {
      name: priority,
      label: PRIORITY_LABELS[priority] || priority,
      count: group.length,
      total: group.length,
      resolved: groupCompleted.length,
      eligible: groupEligible.length,
      withinSla: within,
      compliance: percent(within, groupEligible.length),
      acknowledgeHours: rule?.acknowledgeHours ?? null,
      resolveHours: rule?.resolveHours ?? null,
    };
  });

  const byCategory = categories.map((category) => {
    const count = filtered.filter((complaint) => {
      const actual = categoryFor(complaint, categoriesById, categoriesByName);
      return actual?.id === category.id;
    }).length;
    return { name: category.name, categoryId: category.id, count };
  });
  filtered.forEach((complaint) => {
    if (!categoryFor(complaint, categoriesById, categoriesByName)) {
      const name = complaint.category || "Uncategorized";
      const existing = byCategory.find((entry) => entry.name === name);
      if (existing) existing.count += 1;
      else byCategory.push({ name, categoryId: "", count: 1 });
    }
  });

  const departmentGroups = new Map();
  departments.forEach((department) => {
    departmentGroups.set(department.id, {
      departmentId: department.id,
      department: department.name,
      complaints: [],
    });
  });
  filtered.forEach((complaint) => {
    const departmentId = departmentIdFor(
      complaint,
      categoriesById,
      categoriesByName,
    );
    const key = departmentsById.has(departmentId) ? departmentId : "";
    if (!departmentGroups.has(key)) {
      departmentGroups.set(key, {
        departmentId: key,
        department: key ? "Unassigned" : "Unassigned",
        complaints: [],
      });
    }
    departmentGroups.get(key).complaints.push(complaint);
  });

  const departmentPerformance = [...departmentGroups.values()]
    .filter(
      (group) =>
        group.complaints.length || departmentsById.has(group.departmentId),
    )
    .map((group) => {
      const groupAssessments = assessments.filter(({ complaint }) =>
        group.complaints.includes(complaint),
      );
      const groupCompleted = groupAssessments.filter(({ complaint }) =>
        COMPLETED_STATUSES.includes(complaint.status),
      );
      const groupEligible = groupCompleted.filter(
        ({ assessment }) => assessment.compliant != null,
      );
      const groupCompliant = groupEligible.filter(
        ({ assessment }) => assessment.compliant,
      ).length;
      const groupResolutionTimes = groupCompleted
        .map(({ assessment }) => assessment.resolutionTimeMs)
        .filter((value) => value != null)
        .map((value) => value / (60 * 60 * 1000));
      return {
        departmentId: group.departmentId,
        department: group.department,
        total: group.complaints.length,
        pending: group.complaints.filter((complaint) =>
          OPEN_STATUSES.includes(complaint.status),
        ).length,
        resolved: groupCompleted.length,
        averageResolutionHours: average(groupResolutionTimes),
        slaComplianceRate: percent(groupCompliant, groupEligible.length),
        slaEligible: groupEligible.length,
        slaIncomplete: groupCompleted.length - groupEligible.length,
        overdue: groupAssessments.filter(
          ({ complaint, assessment }) =>
            OPEN_STATUSES.includes(complaint.status) && assessment.overdue,
        ).length,
      };
    });

  const byDepartment = departmentPerformance.map((department) => ({
    name: department.department,
    departmentId: department.departmentId,
    count: department.total,
  }));

  const trendRange = monthlyRange(filters, now);
  const trend = trendRange.buckets;
  const trendByKey = new Map(trend.map((entry) => [entry.key, entry]));
  filtered.forEach((complaint) => {
    const createdAt = parseDate(complaint.createdAt);
    if (createdAt) {
      const bucket = trendByKey.get(monthKey(createdAt));
      if (bucket) bucket.submitted += 1;
    }
    resolutionEvents(complaint).forEach((value) => {
      const resolvedAt = parseDate(value);
      if (!resolvedAt) return;
      const bucket = trendByKey.get(monthKey(resolvedAt));
      if (bucket) bucket.resolved += 1;
    });
  });

  const counts = {
    total: filtered.length,
    submitted: statusCounts.get("SUBMITTED") || 0,
    assigned: statusCounts.get("ASSIGNED") || 0,
    inProgress: statusCounts.get("IN_PROGRESS") || 0,
    resolved: statusCounts.get("RESOLVED") || 0,
    verified: statusCounts.get("VERIFIED") || 0,
    reopened: statusCounts.get("REOPENED") || 0,
    overdue: assessments.filter(
      ({ complaint, assessment }) =>
        OPEN_STATUSES.includes(complaint.status) && assessment.overdue,
    ).length,
    open: filtered.filter((complaint) =>
      OPEN_STATUSES.includes(complaint.status),
    ).length,
    unassigned: filtered.filter((complaint) => !complaint.assignedTo).length,
  };

  const slaRecords = assessments
    .map(({ complaint, assessment }) => ({
      complaint,
      assessment,
      department: complaintDepartmentName(
        complaint,
        departmentsById,
        categoriesById,
        categoriesByName,
      ),
    }))
    .sort((left, right) => {
      if (left.assessment.overdue !== right.assessment.overdue) {
        return left.assessment.overdue ? -1 : 1;
      }
      return (
        new Date(right.complaint.createdAt || 0) -
        new Date(left.complaint.createdAt || 0)
      );
    });

  return {
    complaints: filtered,
    counts,
    metrics: {
      averageResolutionHours: average(resolutionTimes),
      slaComplianceRate: percent(compliantCount, eligibleCompleted.length),
      slaEligible: eligibleCompleted.length,
      slaIncomplete: completed.length - eligibleCompleted.length,
    },
    byStatus: COMPLAINT_STATUSES.map((status) => ({
      name: status,
      label: STATUS_LABELS[status] || status,
      count: statusCounts.get(status) || 0,
    })),
    byPriority,
    byCategory,
    byDepartment,
    monthlyTrend: trend,
    trendTruncated: trendRange.truncated,
    trend,
    slaPerformance: byPriority,
    departmentPerformance,
    slaRecords,
    activity: filtered
      .flatMap((complaint) =>
        (Array.isArray(complaint.statusHistory)
          ? complaint.statusHistory
          : []
        ).map((entry) => ({
          complaintId: complaint.id,
          title: complaint.title,
          status: entry.status,
          at: entry.at,
          user: entry.userName || entry.updatedByName || "System",
          id: `${complaint.id}-${entry.status}-${entry.at}`,
        })),
      )
      .filter((entry) => entry.at)
      .sort((left, right) => new Date(right.at) - new Date(left.at))
      .slice(0, 8),
    recent: [...filtered]
      .sort(
        (left, right) =>
          new Date(right.createdAt || 0) - new Date(left.createdAt || 0),
      )
      .slice(0, 8),
  };
}
