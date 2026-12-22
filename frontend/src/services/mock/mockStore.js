/**
 * Browser-side persistence for the mock data layer.
 *
 * The seed data lives in src/data/*.js. On first load it is copied into
 * localStorage so demo changes (new complaints, status updates, admin edits)
 * survive page refreshes. This module is the ONLY place that touches
 * localStorage for demo data — the service layer never persists anything.
 */
import { seedUsers } from "../../data/users";
import { seedDepartments } from "../../data/departments";
import { seedCategories } from "../../data/categories";
import { seedBuildings, seedLocations } from "../../data/locations";
import { seedComplaints } from "../../data/complaints";
import { seedNotifications } from "../../data/notifications";
import { seedSlaRules } from "../../data/sla";
import { TOKEN_STORAGE_KEY } from "../../config";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "../../constants";

const STORAGE_KEY = "campuscare_mock_db_v1";
const SCHEMA_VERSION = 1;
const RECOVERY_STORAGE_KEY = `${STORAGE_KEY}_recovery`;
const TABLE_KEYS = [
  "users",
  "departments",
  "categories",
  "buildings",
  "locations",
  "complaints",
  "notifications",
  "slaRules",
];
let persistenceBlocked = false;

function buildSeed() {
  // JSON round-trip = deep copy of the seed modules.
  const seed = JSON.parse(
    JSON.stringify({
      users: seedUsers,
      departments: seedDepartments,
      categories: seedCategories,
      buildings: seedBuildings,
      locations: seedLocations,
      complaints: seedComplaints,
      notifications: seedNotifications,
      slaRules: seedSlaRules,
    }),
  );
  normalizeDb(seed);
  return seed;
}

function normalizeDb(snapshot) {
  let changed = false;
  const initializedAt = snapshot.seededAt || new Date().toISOString();

  (snapshot.departments || []).forEach((department) => {
    if (typeof department.active !== "boolean") {
      department.active = true;
      changed = true;
    }
    if (!department.createdAt) {
      department.createdAt = initializedAt;
      changed = true;
    }
    if (!department.updatedAt) {
      department.updatedAt = department.createdAt;
      changed = true;
    }
  });

  if (!Array.isArray(snapshot.categories)) {
    snapshot.categories = JSON.parse(JSON.stringify(seedCategories));
    changed = true;
  }
  snapshot.categories.forEach((category) => {
    if (typeof category.active !== "boolean") {
      category.active = true;
      changed = true;
    }
    if (!category.createdAt) {
      category.createdAt = initializedAt;
      changed = true;
    }
    if (!category.updatedAt) {
      category.updatedAt = category.createdAt;
      changed = true;
    }
  });

  (snapshot.buildings || []).forEach((building) => {
    if (typeof building.active !== "boolean") {
      building.active = true;
      changed = true;
    }
    if (!building.createdAt) {
      building.createdAt = initializedAt;
      changed = true;
    }
    if (!building.updatedAt) {
      building.updatedAt = building.createdAt;
      changed = true;
    }
  });

  (snapshot.locations || []).forEach((location) => {
    if (typeof location.active !== "boolean") {
      location.active = true;
      changed = true;
    }
    if (typeof location.description !== "string") {
      location.description = "";
      changed = true;
    }
    if (!location.createdAt) {
      location.createdAt = initializedAt;
      changed = true;
    }
    if (!location.updatedAt) {
      location.updatedAt = location.createdAt;
      changed = true;
    }
  });

  (snapshot.complaints || []).forEach((complaint) => {
    if (!complaint.buildingName && complaint.buildingId) {
      const building = (snapshot.buildings || []).find(
        (candidate) => candidate.id === complaint.buildingId,
      );
      if (building) {
        complaint.buildingName = building.name;
        changed = true;
      }
    }
    if (!complaint.categoryId) {
      const category = snapshot.categories.find(
        (candidate) =>
          candidate.name.toLowerCase() ===
          String(complaint.category || "").toLowerCase(),
      );
      if (category) {
        complaint.categoryId = category.id;
        changed = true;
        if (!complaint.departmentId && category.departmentId) {
          complaint.departmentId = category.departmentId;
          changed = true;
        }
      }
    }
    if (!Array.isArray(complaint.assignmentHistory)) {
      complaint.assignmentHistory = [];
      changed = true;
    }
    if (!Array.isArray(complaint.resolutionHistory)) {
      complaint.resolutionHistory = [];
      changed = true;
    }
    if (!Array.isArray(complaint.reopenHistory)) {
      complaint.reopenHistory = [];
      changed = true;
    }
    if (!Array.isArray(complaint.feedbackHistory)) {
      complaint.feedbackHistory = [];
      changed = true;
    }
    if (complaint.status === "ACKNOWLEDGED") {
      complaint.status = "ASSIGNED";
      changed = true;
    }
    (complaint.statusHistory || []).forEach((entry) => {
      if (entry.status === "ACKNOWLEDGED") {
        entry.status = "ASSIGNED";
        changed = true;
      }
    });
    if (complaint.priority === "URGENT") {
      complaint.priority = "CRITICAL";
      changed = true;
    }
    if (complaint.aiAnalysis?.suggestedPriority === "URGENT") {
      complaint.aiAnalysis.suggestedPriority = "CRITICAL";
      changed = true;
    }
    if (complaint.resolution) {
      if (!Array.isArray(complaint.resolution.evidenceImages)) {
        complaint.resolution.evidenceImages = complaint.resolution.image
          ? [complaint.resolution.image]
          : [];
        changed = true;
      }
      if (!complaint.resolution.verificationStatus) {
        complaint.resolution.verificationStatus =
          complaint.status === "VERIFIED" ? "VERIFIED" : "PENDING";
        changed = true;
      }
      if (
        !Object.prototype.hasOwnProperty.call(
          complaint.resolution,
          "verifiedAt",
        )
      ) {
        complaint.resolution.verifiedAt = null;
        changed = true;
      }
      if (!complaint.resolution.feedback && complaint.feedback) {
        complaint.resolution.feedback = complaint.feedback;
        changed = true;
      }
    } else if (complaint.feedback && complaint.feedbackHistory.length === 0) {
      complaint.feedbackHistory.push({
        feedback: complaint.feedback,
        resolutionAt: null,
        legacy: true,
      });
      changed = true;
    }
  });
  (snapshot.slaRules || []).forEach((rule) => {
    if (rule.priority === "URGENT") {
      rule.priority = "CRITICAL";
      changed = true;
    }
  });
  (snapshot.notifications || []).forEach((notification) => {
    if (!notification.recipientUserId && notification.userId) {
      notification.recipientUserId = notification.userId;
      delete notification.userId;
      changed = true;
    }
    if (typeof notification.isRead !== "boolean") {
      notification.isRead = Boolean(notification.read);
      changed = true;
    }
    if (!notification.createdAt && notification.at) {
      notification.createdAt = notification.at;
      changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(notification, "read")) {
      delete notification.read;
      changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(notification, "at")) {
      delete notification.at;
      changed = true;
    }
    const typeMap = {
      assignment: "ASSIGNMENT",
      status: "STATUS_UPDATE",
      comment: "COMMENT",
      sla: "SLA",
      complaint: "COMPLAINT",
      resolution: "RESOLUTION",
      reopened: "REOPENED",
      feedback: "FEEDBACK",
      summary: "STATUS_UPDATE",
    };
    const canonicalType =
      typeMap[String(notification.type || "").toLowerCase()];
    if (canonicalType && notification.type !== canonicalType) {
      notification.type = canonicalType;
      changed = true;
    }
    if (!notification.relatedComplaintId) {
      const complaintId =
        `${notification.title || ""} ${notification.message || ""}`.match(
          /CMP-\d+/i,
        )?.[0];
      if (complaintId) {
        notification.relatedComplaintId = complaintId.toUpperCase();
        changed = true;
      }
    }
    if (notification.message?.includes("(URGENT)")) {
      notification.message = notification.message.replace(
        "(URGENT)",
        "(CRITICAL)",
      );
      changed = true;
    }
  });
  return changed;
}

function persist(snapshot) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch (error) {
    console.warn("[mockStore] Could not persist demo data.", error);
    return false;
  }
}

function preserveStoredData(raw) {
  try {
    let recoveryKey = RECOVERY_STORAGE_KEY;
    let suffix = 1;
    while (window.sessionStorage.getItem(recoveryKey)) {
      recoveryKey = `${RECOVERY_STORAGE_KEY}_${suffix}`;
      suffix += 1;
    }
    window.sessionStorage.setItem(recoveryKey, raw);
    return recoveryKey;
  } catch (error) {
    console.error(
      "[mockStore] Could not preserve invalid demo data in session storage.",
      error,
    );
    return null;
  }
}

function recoverStoredData(raw, parsed, reason) {
  const recoveryKey = preserveStoredData(raw);
  let recovered = {
    version: SCHEMA_VERSION,
    seededAt: parsed?.seededAt || new Date().toISOString(),
    ...buildSeed(),
  };
  TABLE_KEYS.forEach((key) => {
    if (Array.isArray(parsed?.[key])) recovered[key] = parsed[key];
  });
  try {
    normalizeDb(recovered);
  } catch (error) {
    console.error(
      "[mockStore] Stored records could not be normalized; using seed records.",
      error,
    );
    recovered = {
      version: SCHEMA_VERSION,
      seededAt: new Date().toISOString(),
      ...buildSeed(),
    };
  }

  if (!recoveryKey || !persist(recovered)) {
    persistenceBlocked = true;
  }
  console.error(
    `[mockStore] Invalid demo data was found. ${
      recoveryKey
        ? `The original data was preserved in session storage under "${recoveryKey}".`
        : "The original data could not be preserved, so browser storage will not be overwritten."
    }`,
    reason,
  );
  return recovered;
}

function load() {
  persistenceBlocked = false;
  let raw;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    persistenceBlocked = true;
    console.error(
      "[mockStore] Could not read demo data from browser storage.",
      error,
    );
    return {
      version: SCHEMA_VERSION,
      seededAt: new Date().toISOString(),
      ...buildSeed(),
    };
  }

  if (raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return recoverStoredData(raw, null, error);
    }
    if (
      parsed &&
      parsed.version === SCHEMA_VERSION &&
      TABLE_KEYS.every((key) => Array.isArray(parsed[key]))
    ) {
      try {
        if (normalizeDb(parsed) && !persist(parsed)) persistenceBlocked = true;
        return parsed;
      } catch (error) {
        return recoverStoredData(raw, parsed, error);
      }
    }
    return recoverStoredData(
      raw,
      parsed,
      new Error("Stored demo data has an unsupported or incomplete schema."),
    );
  }

  const fresh = {
    version: SCHEMA_VERSION,
    seededAt: new Date().toISOString(),
    ...buildSeed(),
  };
  if (!persist(fresh)) persistenceBlocked = true;
  return fresh;
}

let db = load();

export function getDb() {
  return db;
}

export function refreshDb() {
  db = load();
  return db;
}

export function saveDb() {
  if (persistenceBlocked) {
    throw new Error(
      "Demo data is read-only because browser storage could not be safely recovered.",
    );
  }
  if (!persist(db)) {
    db = load();
    throw new Error(
      "Could not save demo data to browser storage. Check local storage availability.",
    );
  }
  window.dispatchEvent(new CustomEvent("campuscare:mock-store"));
}

export function resetDb() {
  const fresh = {
    version: SCHEMA_VERSION,
    seededAt: new Date().toISOString(),
    ...buildSeed(),
  };
  if (!persist(fresh)) {
    throw new Error("Could not reset demo data in browser storage.");
  }
  db = fresh;
  persistenceBlocked = false;
  return db;
}

/** Small artificial latency so loading skeletons are visible in the demo. */
export function delay(ms) {
  const wait = ms ?? 200 + Math.random() * 300;
  return new Promise((resolve) => setTimeout(resolve, wait));
}

let counter = 0;
export function uid(prefix = "id") {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

export function nextComplaintId() {
  const highest = db.complaints.reduce((max, c) => {
    const n = Number(String(c.id).replace(/\D/g, ""));
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 1000);
  return `CMP-${highest + 1}`;
}

/** The user encoded in the mock token, or null when logged out. */
export function getCurrentMockUser() {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  const prefix = "mock-token:";
  if (!token.startsWith(prefix)) return null;
  const userId = token.slice(prefix.length);
  return db.users.find((u) => u.id === userId) || null;
}

/** Queue notifications in the current transaction; callers persist with saveDb(). */
export function queueNotifications(entries) {
  const snapshot = getDb();
  const notifications = snapshot.notifications;
  const created = [];
  entries.forEach((entry) => {
    if (!entry.recipientUserId) return;
    const recipient = snapshot.users.find(
      (user) => user.id === entry.recipientUserId,
    );
    if (!recipient) return;
    const preferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...recipient.notificationPreferences,
    };
    const preferenceKey =
      {
        ASSIGNMENT: "assignments",
        COMMENT: "comments",
        SLA: "slaAlerts",
      }[entry.type] || "complaintUpdates";
    if (!preferences[preferenceKey]) return;
    if (
      entry.eventKey &&
      notifications.some(
        (notification) =>
          notification.recipientUserId === entry.recipientUserId &&
          notification.eventKey === entry.eventKey,
      )
    ) {
      return;
    }
    const notification = {
      id: uid("ntf"),
      recipientUserId: entry.recipientUserId,
      title: entry.title,
      message: entry.message,
      type: entry.type,
      relatedComplaintId: entry.relatedComplaintId || null,
      isRead: false,
      createdAt: entry.createdAt || new Date().toISOString(),
      ...(entry.eventKey ? { eventKey: entry.eventKey } : {}),
    };
    notifications.unshift(notification);
    created.push(notification);
  });
  return created;
}
