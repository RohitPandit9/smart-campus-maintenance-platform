import {
  OPEN_STATUSES,
  PRIORITIES,
  ROLES,
  STATUS_TRANSITIONS,
} from "../../constants";
import {
  delay,
  getDb,
  refreshDb,
  saveDb,
  uid,
  nextComplaintId,
  getCurrentMockUser,
  queueNotifications,
} from "./mockStore";

const MAX_RESOLUTION_EVIDENCE_BYTES = 5 * 1024 * 1024;
const MIN_REOPEN_REASON_LENGTH = 10;

function findComplaint(id) {
  const complaint = getDb().complaints.find((c) => c.id === id);
  if (!complaint) throw new Error(`Complaint ${id} not found.`);
  return complaint;
}

function canAccessComplaint(user, complaint) {
  if (!user || !user.active) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.role === ROLES.STUDENT) return complaint.reportedBy === user.id;
  if (user.role !== ROLES.STAFF) return false;
  if (complaint.assignedTo === user.id) return true;
  if (complaint.assignedTo || !OPEN_STATUSES.includes(complaint.status))
    return false;

  const db = getDb();
  const category = db.categories.find(
    (entry) => entry.id === complaint.categoryId,
  );
  const departmentId = complaint.departmentId || category?.departmentId;
  const department = db.departments.find((entry) => entry.id === departmentId);
  return Boolean(
    department?.active &&
    user.departmentId &&
    departmentId === user.departmentId,
  );
}

function requireComplaintAccess(user, complaint) {
  if (!canAccessComplaint(user, complaint)) {
    throw new Error("You are not authorized to access this complaint.");
  }
}

function withDepartmentName(complaint) {
  const db = getDb();
  const department = db.departments.find(
    (entry) => entry.id === complaint.departmentId,
  );
  const building = db.buildings.find(
    (entry) => entry.id === complaint.buildingId,
  );
  const reporter = db.users.find((entry) => entry.id === complaint.reportedBy);
  const suggestedDepartment = db.departments.find(
    (entry) => entry.id === complaint.aiAnalysis?.suggestedDepartment,
  );
  return {
    ...complaint,
    departmentName: department?.name || "Not mapped",
    buildingName:
      complaint.buildingName || building?.name || complaint.buildingId || "—",
    reportedByName: reporter?.name || complaint.reportedBy,
    aiAnalysis: complaint.aiAnalysis
      ? {
          ...complaint.aiAnalysis,
          suggestedDepartment:
            suggestedDepartment?.name ||
            complaint.aiAnalysis.suggestedDepartment,
        }
      : complaint.aiAnalysis,
    comments: (Array.isArray(complaint.comments) ? complaint.comments : []).map(
      (comment) => ({
        ...comment,
        userName:
          db.users.find((entry) => entry.id === comment.userId)?.name ||
          comment.userId,
      }),
    ),
  };
}

function touch(complaint) {
  complaint.updatedAt = new Date().toISOString();
}

function notificationsFor(userIds, notification) {
  return userIds.filter(Boolean).map((recipientUserId) => ({
    ...notification,
    recipientUserId,
  }));
}

function usersWithRole(db, role) {
  return db.users.filter(
    (candidate) => candidate.role === role && candidate.active,
  );
}

function notifyStudent(complaint, title, message, type, eventKey, createdAt) {
  queueNotifications(
    notificationsFor([complaint.reportedBy], {
      title,
      message,
      type,
      relatedComplaintId: complaint.id,
      eventKey,
      createdAt,
    }),
  );
}

function notifyAdmins(
  db,
  complaint,
  title,
  message,
  type,
  eventKey,
  createdAt,
) {
  queueNotifications(
    notificationsFor(
      usersWithRole(db, ROLES.ADMIN).map((admin) => admin.id),
      {
        title,
        message,
        type,
        relatedComplaintId: complaint.id,
        eventKey,
        createdAt,
      },
    ),
  );
}

function notifyStatusChange(complaint, status, at, note) {
  notifyStudent(
    complaint,
    `Complaint ${status === "RESOLVED" ? "resolved" : "status updated"}`,
    `${complaint.id} is now ${status.replace(/_/g, " ").toLowerCase()}${note ? `: ${note}` : "."}`,
    status === "RESOLVED" ? "RESOLUTION" : "STATUS_UPDATE",
    `status:${complaint.id}:${status}:${at}`,
    at,
  );
}

async function getMyComplaints() {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.STUDENT) {
    throw new Error(
      "An active student account is required to view personal complaints.",
    );
  }
  return getDb()
    .complaints.filter((c) => c.reportedBy === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(withDepartmentName);
}

async function getComplaintPage(params, { mine = false } = {}) {
  const all = await (mine ? getMyComplaints() : getAllComplaints());
  const assignmentCounts = {};
  for (const row of all) {
    if (row.assignedTo && row.status !== "WITHDRAWN") {
      assignmentCounts[row.assignedTo] =
        (assignmentCounts[row.assignedTo] || 0) + 1;
    }
  }
  const names = new Map(getDb().users.map((user) => [user.id, user.name]));
  const rows = all.filter(
    (row) =>
      ["status", "categoryId", "departmentId", "buildingId", "priority"].every(
        (k) => !params[k] || params[k] === row[k],
      ) &&
      (!params.search ||
        [
          row.title,
          row.id,
          ...(mine ? [] : [row.reportedBy, names.get(row.reportedBy)]),
        ].some((value) =>
          value?.toLowerCase().includes(params.search.toLowerCase()),
        )),
  );
  const direction = params.sortDir === "asc" ? 1 : -1;
  const order = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
  rows.sort((a, b) =>
    params.sortBy === "priority"
      ? direction * (order.indexOf(a.priority) - order.indexOf(b.priority)) ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt)
      : direction * (Date.parse(a.createdAt) - Date.parse(b.createdAt)),
  );
  const { page, size } = params;
  return {
    content: rows.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: rows.length,
    totalPages: Math.ceil(rows.length / size),
    assignmentCounts,
  };
}

async function getAllComplaints() {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.ADMIN) {
    throw new Error(
      "An active admin account is required to view all complaints.",
    );
  }
  return [...getDb().complaints]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(withDepartmentName);
}

async function getComplaintById(id) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  const complaint = findComplaint(id);
  requireComplaintAccess(user, complaint);
  return withDepartmentName(complaint);
}

async function createComplaint(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user || !user.active || user.role !== ROLES.STUDENT) {
    throw new Error(
      "An active student account is required to submit complaints.",
    );
  }
  const category = db.categories.find(
    (candidate) =>
      candidate.active &&
      (candidate.id === payload.categoryId ||
        (!payload.categoryId && candidate.name === payload.category)),
  );
  if (!category) {
    throw new Error("Select an active complaint category.");
  }
  const department = db.departments.find(
    (candidate) => candidate.id === category.departmentId,
  );
  if (!department || !department.active) {
    throw new Error(
      "This category has no active department mapping. Select another category.",
    );
  }
  const location = db.locations.find(
    (entry) => entry.id === payload.locationId,
  );
  if (!location || !location.active) {
    throw new Error("Select an active campus location.");
  }
  const building = db.buildings.find(
    (entry) => entry.id === location.buildingId,
  );
  if (!building || !building.active) {
    throw new Error(
      "The selected location belongs to an inactive building. Select another location.",
    );
  }
  if (payload.buildingId && payload.buildingId !== location.buildingId) {
    throw new Error(
      "The selected location does not belong to the selected building.",
    );
  }
  const now = new Date().toISOString();
  const complaint = {
    id: nextComplaintId(),
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: category.name,
    categoryId: category.id,
    priority: payload.priority || "MEDIUM",
    status: "SUBMITTED",
    buildingId: location.buildingId,
    buildingName: building.name,
    locationId: location.id,
    location: location.label,
    reportedBy: user.id,
    assignedTo: null,
    departmentId: department.id,
    createdAt: now,
    updatedAt: now,
    image: payload.image || null,
    aiAnalysis: payload.aiAnalysis || null,
    statusHistory: [
      {
        status: "SUBMITTED",
        at: now,
        by: user.id,
        note: "Complaint submitted.",
      },
    ],
    assignmentHistory: [],
    comments: [],
    resolution: null,
  };
  db.complaints.unshift(complaint);
  notifyStudent(
    complaint,
    "Complaint submitted",
    `${complaint.id} was submitted successfully and is awaiting review.`,
    "COMPLAINT",
    `submitted:${complaint.id}`,
    now,
  );
  notifyAdmins(
    db,
    complaint,
    "New complaint submitted",
    `${complaint.id}: ${complaint.title}`,
    "COMPLAINT",
    `submitted:${complaint.id}`,
    now,
  );
  saveDb();
  return complaint;
}

async function updateStatus(id, status, note) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  if (
    !user ||
    user.role !== ROLES.STAFF ||
    !user.active ||
    complaint.assignedTo !== user.id
  ) {
    throw new Error(
      "Only the assigned active staff member can update this complaint.",
    );
  }
  if (
    status !== "IN_PROGRESS" ||
    !STATUS_TRANSITIONS[complaint.status]?.includes(status)
  ) {
    throw new Error(
      `Cannot change complaint status from ${complaint.status} to ${status}.`,
    );
  }
  complaint.status = status;
  const at = new Date().toISOString();
  complaint.updatedAt = at;
  complaint.statusHistory.push({
    status,
    at,
    by: user.id,
    note: note || `Status changed to ${status}.`,
  });
  notifyStatusChange(complaint, status, at, note);
  saveDb();
  return complaint;
}

async function addComment(id, text) {
  await delay();
  refreshDb();
  const db = getDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  requireComplaintAccess(user, complaint);
  const comment = {
    id: uid("cmt"),
    userId: user.id,
    text: String(text).trim(),
    at: new Date().toISOString(),
  };
  complaint.comments.push(comment);
  touch(complaint);
  if (user?.role === ROLES.STAFF || user?.role === ROLES.ADMIN) {
    notifyStudent(
      complaint,
      "New complaint update",
      `${user.name} added an update to ${complaint.id}: ${comment.text}`,
      "COMMENT",
      `comment:${comment.id}`,
      comment.at,
    );
  }
  if (complaint.assignedTo && complaint.assignedTo !== user?.id) {
    queueNotifications(
      notificationsFor([complaint.assignedTo], {
        title: "New complaint comment",
        message: `${user?.name || "A user"} commented on ${complaint.id}: ${comment.text}`,
        type: "COMMENT",
        relatedComplaintId: complaint.id,
        eventKey: `comment:${comment.id}:staff`,
        createdAt: comment.at,
      }),
    );
  }
  saveDb();
  return comment;
}

function withAssignmentLock(id, operation) {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(`campuscare-assignment-${id}`, operation);
  }
  return operation();
}

function assignComplaintInStore(id, staffId, departmentId) {
  refreshDb();
  const db = getDb();
  const admin = getCurrentMockUser();
  if (!admin || admin.role !== ROLES.ADMIN || !admin.active) {
    throw new Error(
      "An active admin account is required to assign complaints.",
    );
  }

  const complaint = findComplaint(id);
  const previousStatus = complaint.status;
  if (!OPEN_STATUSES.includes(complaint.status)) {
    throw new Error("Only open complaints can be assigned.");
  }
  const staff = db.users.find(
    (candidate) => candidate.id === staffId && candidate.role === ROLES.STAFF,
  );
  if (!staff) throw new Error("Select a valid staff member.");
  if (!staff.active)
    throw new Error("Inactive staff cannot be assigned complaints.");

  const category = db.categories.find(
    (entry) => entry.id === complaint.categoryId,
  );
  const expectedDepartmentId =
    complaint.departmentId || category?.departmentId || null;
  if (!expectedDepartmentId) {
    throw new Error(
      "This complaint has no department mapping and cannot be assigned.",
    );
  }
  const department = db.departments.find(
    (entry) => entry.id === expectedDepartmentId,
  );
  if (!department || !department.active) {
    throw new Error(
      "The complaint department is inactive and cannot receive assignments.",
    );
  }
  if (departmentId && expectedDepartmentId !== departmentId) {
    throw new Error("The selected department does not match this complaint.");
  }
  if (expectedDepartmentId && staff.departmentId !== expectedDepartmentId) {
    throw new Error("Select a staff member from the complaint department.");
  }
  if (complaint.assignedTo === staff.id) return complaint;

  const previousStaff = db.users.find(
    (candidate) => candidate.id === complaint.assignedTo,
  );
  const now = new Date().toISOString();
  complaint.assignmentHistory = Array.isArray(complaint.assignmentHistory)
    ? complaint.assignmentHistory
    : [];
  complaint.assignmentHistory.push({
    previousStaff: previousStaff
      ? { id: previousStaff.id, name: previousStaff.name }
      : null,
    newStaff: { id: staff.id, name: staff.name },
    assignedBy: { id: admin.id, name: admin.name, role: admin.role },
    assignedAt: now,
  });
  complaint.assignedTo = staff.id;
  if (!complaint.departmentId && expectedDepartmentId)
    complaint.departmentId = expectedDepartmentId;
  if (complaint.status === "SUBMITTED") complaint.status = "ASSIGNED";
  complaint.updatedAt = now;
  complaint.statusHistory.push({
    status: complaint.status,
    at: now,
    by: admin.id,
    note: previousStaff
      ? "Complaint reassigned to staff."
      : "Complaint assigned to staff.",
  });
  notifyStudent(
    complaint,
    previousStaff ? "Complaint reassigned" : "Staff assigned",
    previousStaff
      ? `${complaint.id} has been reassigned to ${staff.name}.`
      : `${staff.name} has been assigned to ${complaint.id}.`,
    "ASSIGNMENT",
    `assignment:${complaint.id}:${now}`,
    now,
  );
  if (previousStatus !== complaint.status) {
    notifyStatusChange(
      complaint,
      complaint.status,
      now,
      "A staff member has been assigned.",
    );
  }
  queueNotifications(
    notificationsFor([staff.id], {
      title: previousStaff
        ? "Complaint reassigned to you"
        : "New complaint assigned",
      message: `${complaint.id}: ${complaint.title}`,
      type: "ASSIGNMENT",
      relatedComplaintId: complaint.id,
      eventKey: `assignment:${complaint.id}:${now}:staff:${staff.id}`,
      createdAt: now,
    }),
  );
  if (previousStaff && previousStaff.id !== staff.id) {
    queueNotifications(
      notificationsFor([previousStaff.id], {
        title: "Complaint reassigned",
        message: `${complaint.id} has been reassigned to ${staff.name}.`,
        type: "ASSIGNMENT",
        relatedComplaintId: complaint.id,
        eventKey: `assignment:${complaint.id}:${now}:staff:${previousStaff.id}`,
        createdAt: now,
      }),
    );
  }
  saveDb();
  return complaint;
}

async function assignComplaint(id, staffId, departmentId) {
  await delay();
  return withAssignmentLock(id, () =>
    assignComplaintInStore(id, staffId, departmentId),
  );
}

function claimComplaintFromLatestStore(id) {
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user || user.role !== ROLES.STAFF || !user.active) {
    throw new Error("An active staff account is required to claim complaints.");
  }

  const complaint = findComplaint(id);
  const previousStatus = complaint.status;
  if (complaint.assignedTo) {
    throw new Error(
      "This complaint has already been claimed. Refresh the list to see its latest status.",
    );
  }
  if (!OPEN_STATUSES.includes(complaint.status)) {
    throw new Error("This complaint is no longer available to claim.");
  }
  const category = db.categories.find(
    (entry) => entry.id === complaint.categoryId,
  );
  const complaintDepartmentId =
    complaint.departmentId || category?.departmentId || null;
  const department = db.departments.find(
    (entry) => entry.id === complaintDepartmentId,
  );
  if (!department || !department.active) {
    throw new Error(
      "This complaint has no active department mapping and cannot be claimed.",
    );
  }
  if (complaintDepartmentId && complaintDepartmentId !== user.departmentId) {
    throw new Error("This complaint belongs to another department.");
  }

  const now = new Date().toISOString();
  const previousStaff = db.users.find(
    (candidate) => candidate.id === complaint.assignedTo,
  );
  complaint.assignmentHistory = Array.isArray(complaint.assignmentHistory)
    ? complaint.assignmentHistory
    : [];
  complaint.assignmentHistory.push({
    previousStaff: previousStaff
      ? { id: previousStaff.id, name: previousStaff.name }
      : null,
    newStaff: { id: user.id, name: user.name },
    assignedBy: { id: user.id, name: user.name, role: user.role },
    assignedAt: now,
  });
  complaint.assignedTo = user.id;
  if (complaint.status === "SUBMITTED") complaint.status = "ASSIGNED";
  complaint.updatedAt = now;
  complaint.statusHistory.push({
    status: complaint.status,
    at: now,
    by: user.id,
    note: "Complaint claimed by staff.",
  });
  notifyStudent(
    complaint,
    "Staff assigned",
    `${user.name} claimed ${complaint.id} and will handle the issue.`,
    "ASSIGNMENT",
    `assignment:${complaint.id}:${now}`,
    now,
  );
  if (previousStatus !== complaint.status) {
    notifyStatusChange(
      complaint,
      complaint.status,
      now,
      "A staff member claimed this complaint.",
    );
  }
  queueNotifications(
    notificationsFor([user.id], {
      title: "Complaint claimed",
      message: `${complaint.id}: ${complaint.title}`,
      type: "ASSIGNMENT",
      relatedComplaintId: complaint.id,
      eventKey: `assignment:${complaint.id}:${now}:staff:${user.id}`,
      createdAt: now,
    }),
  );
  saveDb();
  return complaint;
}

async function claimComplaint(id) {
  await delay();
  return withAssignmentLock(id, () => claimComplaintFromLatestStore(id));
}

async function updatePriority(id, priority) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user || user.role !== ROLES.ADMIN || !user.active) {
    throw new Error(
      "An active admin account is required to update complaint priority.",
    );
  }
  if (!PRIORITIES.includes(priority)) {
    throw new Error("Select a valid complaint priority.");
  }
  const complaint = findComplaint(id);
  if (complaint.priority === priority) return complaint;
  if (complaint.status === "WITHDRAWN")
    throw new Error("This complaint has been withdrawn.");
  const previousPriority = complaint.priority;
  complaint.priority = priority;
  const at = new Date().toISOString();
  complaint.updatedAt = at;
  if (complaint.assignedTo) {
    queueNotifications(
      notificationsFor([complaint.assignedTo], {
        title: "Complaint priority changed",
        message: `${complaint.id} priority changed from ${previousPriority} to ${priority}.`,
        type: "STATUS_UPDATE",
        relatedComplaintId: complaint.id,
        eventKey: `priority:${complaint.id}:${at}`,
        createdAt: at,
      }),
    );
  }
  saveDb();
  return complaint;
}

function dataUrlBytes(value) {
  const base64 = value.slice(value.indexOf(",") + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

async function addResolution(id, note, evidenceImages = []) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  const resolutionNote = String(note || "").trim();
  if (!resolutionNote) throw new Error("A resolution note is required.");
  if (
    !user ||
    user.role !== ROLES.STAFF ||
    !user.active ||
    complaint.assignedTo !== user.id
  ) {
    throw new Error(
      "Only the assigned active staff member can resolve this complaint.",
    );
  }
  if (!STATUS_TRANSITIONS[complaint.status]?.includes("RESOLVED")) {
    throw new Error(`Cannot resolve a complaint from ${complaint.status}.`);
  }

  const images = Array.isArray(evidenceImages)
    ? evidenceImages
    : typeof evidenceImages === "string" && evidenceImages
      ? [evidenceImages]
      : [];
  if (
    images.some(
      (image) =>
        typeof image !== "string" || !/^data:image\/[^;]+;base64,/i.test(image),
    )
  ) {
    throw new Error("Resolution evidence must contain valid image files.");
  }
  if (images.length === 0) {
    throw new Error("At least one resolution evidence image is required.");
  }
  if (
    images.reduce((total, image) => total + dataUrlBytes(image), 0) >
    MAX_RESOLUTION_EVIDENCE_BYTES
  ) {
    throw new Error("Resolution evidence must total 5 MB or less.");
  }

  complaint.resolutionHistory = Array.isArray(complaint.resolutionHistory)
    ? complaint.resolutionHistory
    : [];
  if (complaint.resolution) {
    complaint.resolutionHistory.push(complaint.resolution);
  }
  const at = new Date().toISOString();
  complaint.resolution = {
    id: uid("resolution"),
    note: resolutionNote,
    evidenceImages: images,
    by: user.id,
    at,
    verificationStatus: "PENDING",
    verifiedAt: null,
    feedback: null,
  };
  complaint.feedback = null;
  complaint.status = "RESOLVED";
  complaint.updatedAt = at;
  complaint.statusHistory.push({
    status: "RESOLVED",
    at,
    by: user.id,
    note: "Marked as resolved.",
  });
  notifyStudent(
    complaint,
    "Complaint resolved",
    `${complaint.id} was resolved. Review the resolution details and confirm or reopen it.`,
    "RESOLUTION",
    `status:${complaint.id}:RESOLVED:${at}`,
    at,
  );
  saveDb();
  return complaint;
}

async function reopenComplaint(id, reason) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  const reopenReason = String(reason || "").trim();
  if (reopenReason.length < MIN_REOPEN_REASON_LENGTH) {
    throw new Error(
      `Please provide a reason of at least ${MIN_REOPEN_REASON_LENGTH} characters.`,
    );
  }
  if (
    !user ||
    user.role !== ROLES.STUDENT ||
    !user.active ||
    complaint.reportedBy !== user.id
  ) {
    throw new Error("Only the reporting student can reopen this complaint.");
  }
  if (
    !["RESOLVED", "VERIFIED"].includes(complaint.status) ||
    !complaint.resolution
  ) {
    throw new Error("Only a resolved complaint can be reopened.");
  }
  const at = new Date().toISOString();
  complaint.reopenHistory = Array.isArray(complaint.reopenHistory)
    ? complaint.reopenHistory
    : [];
  complaint.reopenHistory.push({ reason: reopenReason, at, by: user.id });
  complaint.reopenReason = reopenReason;
  complaint.lastReopenedAt = at;
  complaint.status = "REOPENED";
  complaint.updatedAt = at;
  complaint.statusHistory.push({
    status: "REOPENED",
    at,
    by: user.id,
    note: reopenReason,
  });
  notifyStudent(
    complaint,
    "Complaint reopened",
    `${complaint.id} was reopened: ${reopenReason}`,
    "REOPENED",
    `reopened:${complaint.id}:${at}:student`,
    at,
  );
  if (complaint.assignedTo) {
    queueNotifications(
      notificationsFor([complaint.assignedTo], {
        title: "Student reopened a complaint",
        message: `${complaint.id} was reopened: ${reopenReason}`,
        type: "REOPENED",
        relatedComplaintId: complaint.id,
        eventKey: `reopened:${complaint.id}:${at}:staff`,
        createdAt: at,
      }),
    );
  }
  notifyAdmins(
    getDb(),
    complaint,
    "Complaint reopened",
    `${complaint.id} was reopened: ${reopenReason}`,
    "REOPENED",
    `reopened:${complaint.id}:${at}:admin`,
    at,
  );
  saveDb();
  return complaint;
}

async function withdrawComplaint(id, { reason, details }) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  if (
    !user?.active ||
    user.role !== ROLES.STUDENT ||
    complaint.reportedBy !== user.id
  ) {
    throw new Error("Only the reporting student can withdraw this complaint.");
  }
  const previousStatus = complaint.status;
  if (!["SUBMITTED", "ASSIGNED"].includes(previousStatus)) {
    throw new Error("Only submitted or assigned complaints can be withdrawn.");
  }
  const note = new Map([
    ["MISTAKE", "Submitted by mistake"],
    ["RESOLVED", "Issue already resolved"],
    ["DUPLICATE", "Duplicate complaint"],
    [
      "OTHER",
      details?.trim().length >= 5 &&
        details.length <= 490 &&
        "Other: " + details.trim(),
    ],
  ]).get(reason);
  if (!note) throw new Error("Choose a valid withdrawal reason.");
  const at = new Date().toISOString();
  complaint.status = "WITHDRAWN";
  complaint.updatedAt = at;
  complaint.statusHistory.push({
    previousStatus,
    status: "WITHDRAWN",
    at,
    by: user.id,
    note,
  });
  const title = "Complaint withdrawn";
  const message = id + " was withdrawn by the reporting student.";
  notifyAdmins(
    getDb(),
    complaint,
    title,
    message,
    "STATUS_UPDATE",
    id + ":withdrawn:admin",
    at,
  );
  if (complaint.assignedTo) {
    queueNotifications(
      notificationsFor([complaint.assignedTo], {
        title,
        message,
        type: "STATUS_UPDATE",
        relatedComplaintId: id,
        eventKey: id + ":withdrawn:staff",
        createdAt: at,
      }),
    );
  }
  saveDb();
  return complaint;
}

async function verifyResolution(id) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  if (
    !user ||
    user.role !== ROLES.STUDENT ||
    !user.active ||
    complaint.reportedBy !== user.id
  ) {
    throw new Error("Only the reporting student can verify this resolution.");
  }
  if (complaint.status !== "RESOLVED" || !complaint.resolution) {
    throw new Error("Only a resolved complaint can be verified.");
  }
  if (complaint.resolution.verificationStatus === "VERIFIED") {
    throw new Error("This resolution has already been verified.");
  }
  if (!STATUS_TRANSITIONS[complaint.status]?.includes("VERIFIED")) {
    throw new Error(`Cannot verify a complaint from ${complaint.status}.`);
  }

  const at = new Date().toISOString();
  complaint.status = "VERIFIED";
  complaint.resolution.verificationStatus = "VERIFIED";
  complaint.resolution.verifiedAt = at;
  complaint.resolution.verifiedBy = user.id;
  complaint.updatedAt = at;
  complaint.statusHistory.push({
    status: "VERIFIED",
    at,
    by: user.id,
    note: "Student confirmed the resolution.",
  });
  notifyStudent(
    complaint,
    "Resolution verified",
    `You confirmed the resolution for ${complaint.id}.`,
    "RESOLUTION",
    `verified:${complaint.id}:${complaint.resolution.id}`,
    at,
  );
  saveDb();
  return complaint;
}

async function addFeedback(id, rating, comment) {
  await delay();
  refreshDb();
  const complaint = findComplaint(id);
  const user = getCurrentMockUser();
  if (
    !user ||
    user.role !== ROLES.STUDENT ||
    !user.active ||
    complaint.reportedBy !== user.id
  ) {
    throw new Error("Only the reporting student can submit feedback.");
  }
  if (
    complaint.status !== "VERIFIED" ||
    complaint.resolution?.verificationStatus !== "VERIFIED"
  ) {
    throw new Error("Confirm the resolution before submitting feedback.");
  }
  if (complaint.resolution.feedback) {
    throw new Error("Feedback has already been submitted for this resolution.");
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating must be between 1 and 5 stars.");
  }
  const feedbackComment = String(comment || "").trim();
  if (feedbackComment.length > 1000)
    throw new Error("Feedback must be 1000 characters or fewer.");
  const feedback = {
    rating,
    comment: feedbackComment,
    at: new Date().toISOString(),
    by: user.id,
  };
  complaint.resolution.feedback = feedback;
  complaint.feedback = feedback;
  touch(complaint);
  notifyAdmins(
    getDb(),
    complaint,
    "Student feedback received",
    `${complaint.id} received a ${rating}-star rating${feedbackComment ? `: ${feedbackComment}` : "."}`,
    "FEEDBACK",
    `feedback:${complaint.id}:${complaint.resolution.id}`,
    feedback.at,
  );
  saveDb();
  return complaint;
}

const mockComplaintApi = {
  getMyComplaints,
  getComplaintPage,
  getAllComplaints,
  getComplaintById,
  createComplaint,
  updateStatus,
  addComment,
  assignComplaint,
  claimComplaint,
  updatePriority,
  addResolution,
  reopenComplaint,
  verifyResolution,
  withdrawComplaint,
  addFeedback,
};
export default mockComplaintApi;
