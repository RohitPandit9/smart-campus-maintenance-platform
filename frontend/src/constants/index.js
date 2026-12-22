/**
 * Application-wide constants — roles, statuses, priorities, categories, etc.
 */

// ─── User Roles ──────────────────────────────────────────────────────────────
export const ROLES = {
  STUDENT: "STUDENT",
  STAFF: "STAFF",
  ADMIN: "ADMIN",
};

export const ROLE_BASE_PATHS = {
  [ROLES.STUDENT]: "/student",
  [ROLES.STAFF]: "/staff",
  [ROLES.ADMIN]: "/admin",
};

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  complaintUpdates: true,
  assignments: true,
  comments: true,
  slaAlerts: true,
};

// ─── Complaint Statuses ──────────────────────────────────────────────────────
export const COMPLAINT_STATUSES = [
  "SUBMITTED",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
  "VERIFIED",
  "WITHDRAWN",
  "REJECTED",
  "REOPENED",
];

export const STATUS_LABELS = {
  SUBMITTED: "Submitted",
  ASSIGNED: "Assigned",
  ACKNOWLEDGED: "Assigned",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  VERIFIED: "Verified",
  WITHDRAWN: "Withdrawn",
  REJECTED: "Rejected",
  REOPENED: "Reopened",
};

// Badge tones match the landing page's TinyBadge palette.
export const STATUS_COLORS = {
  SUBMITTED: "bg-slate-100 text-slate-600 border-slate-200",
  ASSIGNED: "bg-blue-50 text-blue-700 border-blue-200",
  ACKNOWLEDGED: "bg-blue-50 text-blue-700 border-blue-200",
  IN_PROGRESS: "bg-amber-50 text-amber-700 border-amber-200",
  RESOLVED: "bg-green-50 text-green-700 border-green-200",
  VERIFIED: "bg-green-100 text-green-800 border-green-200",
  WITHDRAWN: "bg-slate-100 text-slate-700 border-slate-200",
  REJECTED: "bg-red-50 text-red-600 border-red-200",
  REOPENED: "bg-purple-50 text-purple-700 border-purple-200",
};

export const STATUS_DOT_COLORS = {
  SUBMITTED: "bg-slate-400",
  ASSIGNED: "bg-blue-500",
  ACKNOWLEDGED: "bg-blue-500",
  IN_PROGRESS: "bg-amber-500",
  RESOLVED: "bg-green-500",
  VERIFIED: "bg-green-600",
  WITHDRAWN: "bg-slate-500",
  REJECTED: "bg-red-500",
  REOPENED: "bg-purple-500",
};

/** Which statuses count as "open" work. */
export const OPEN_STATUSES = [
  "SUBMITTED",
  "ASSIGNED",
  "IN_PROGRESS",
  "REOPENED",
];

export const STATUS_TRANSITIONS = {
  SUBMITTED: ["ASSIGNED"],
  ASSIGNED: ["IN_PROGRESS"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["VERIFIED", "REOPENED"],
  VERIFIED: ["REOPENED"],
  REOPENED: ["ASSIGNED", "IN_PROGRESS"],
  WITHDRAWN: [],
  REJECTED: [],
};

// ─── Priority Levels ─────────────────────────────────────────────────────────
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export const PRIORITY_LABELS = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

// Badge tones match the landing page's TinyBadge palette.
export const PRIORITY_COLORS = {
  LOW: "bg-green-50 text-green-700 border-green-200",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
  HIGH: "bg-red-50 text-red-600 border-red-200",
  CRITICAL: "bg-red-100 text-red-700 border-red-200",
};

// ─── Complaint Categories ────────────────────────────────────────────────────
// Must stay in sync with the keyword map in utils/mockAi.js.
export const CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Furniture",
  "Housekeeping",
  "Network & IT",
  "Lab Equipment",
  "Infrastructure",
  "HVAC",
];

/** Maps a complaint category to the department id that owns it. */
export const CATEGORY_DEPARTMENT = {
  Electrical: "dept-electrical",
  Plumbing: "dept-plumbing",
  Furniture: "dept-civil",
  Housekeeping: "dept-civil",
  "Network & IT": "dept-it",
  "Lab Equipment": "dept-it",
  Infrastructure: "dept-civil",
  HVAC: "dept-electrical",
};

// ─── Notification Types ──────────────────────────────────────────────────────
export const NOTIFICATION_TYPES = {
  COMPLAINT: "Complaint",
  ASSIGNMENT: "Assignment",
  STATUS_UPDATE: "Status update",
  COMMENT: "Comment",
  RESOLUTION: "Resolution",
  REOPENED: "Reopened",
  SLA: "SLA alert",
  FEEDBACK: "Feedback",
};

// ─── Pagination ──────────────────────────────────────────────────────────────
export const PAGE_SIZE = 8;
