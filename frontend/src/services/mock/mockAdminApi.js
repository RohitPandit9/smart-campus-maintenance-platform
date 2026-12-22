import { OPEN_STATUSES, ROLES } from "../../constants";
import { getSlaNotificationEvents, validateSlaRules } from "../../utils/sla";
import {
  delay,
  getDb,
  getCurrentMockUser,
  queueNotifications,
  refreshDb,
  saveDb,
  uid,
} from "./mockStore";

// ─── Users ──────────────────────────────────────────────────────────────────

function normalizedEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function validateUserFields(db, payload, currentUser = null) {
  if (!payload || typeof payload !== "object")
    throw new Error("Provide valid user details.");
  const name = Object.prototype.hasOwnProperty.call(payload, "name")
    ? String(payload.name || "").trim()
    : currentUser?.name || "";
  const email = Object.prototype.hasOwnProperty.call(payload, "email")
    ? normalizedEmail(payload.email)
    : normalizedEmail(currentUser?.email);
  const role = Object.prototype.hasOwnProperty.call(payload, "role")
    ? payload.role
    : currentUser?.role;
  const studentId = Object.prototype.hasOwnProperty.call(payload, "studentId")
    ? String(payload.studentId || "").trim()
    : String(currentUser?.studentId || "").trim();
  const departmentId = Object.prototype.hasOwnProperty.call(
    payload,
    "departmentId",
  )
    ? String(payload.departmentId || "")
    : currentUser?.departmentId || "";

  if (!name) throw new Error("Name is required.");
  if (!email) throw new Error("Email is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  if (!Object.values(ROLES).includes(role))
    throw new Error("Select a valid user role.");
  if (
    db.users.some(
      (user) =>
        user.id !== currentUser?.id && normalizedEmail(user.email) === email,
    )
  ) {
    throw new Error("A user with this email already exists.");
  }
  if (
    role === ROLES.STUDENT &&
    studentId &&
    db.users.some(
      (user) =>
        user.id !== currentUser?.id &&
        user.role === ROLES.STUDENT &&
        String(user.studentId || "")
          .trim()
          .toLowerCase() === studentId.toLowerCase(),
    )
  ) {
    throw new Error("This Student ID is already in use.");
  }
  if (
    role === ROLES.STAFF &&
    (!departmentId ||
      !db.departments.some(
        (department) => department.id === departmentId && department.active,
      ))
  ) {
    throw new Error("Staff must be assigned to an active department.");
  }

  return { name, email, role, studentId, departmentId };
}

function notifyUsersUpdated() {
  window.dispatchEvent(new Event("campuscare:users-updated"));
}

async function getUsers() {
  await delay();
  refreshDb();
  return getDb().users.map(({ password, ...rest }) => rest);
}

async function createUser(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const fields = validateUserFields(db, payload);
  const user = {
    id: uid("u"),
    name: fields.name,
    email: fields.email,
    password: payload.password || "welcome123",
    role: fields.role,
    studentId: fields.role === ROLES.STUDENT ? fields.studentId : "",
    course:
      fields.role === ROLES.STUDENT ? String(payload.course || "").trim() : "",
    departmentId: fields.role === ROLES.STAFF ? fields.departmentId : null,
    designation:
      fields.role === ROLES.STAFF
        ? String(payload.designation || "").trim()
        : "",
    phone: String(payload.phone || "").trim(),
    createdAt: new Date().toISOString(),
    active: true,
  };
  db.users.push(user);
  saveDb();
  notifyUsersUpdated();
  const { password, ...rest } = user;
  return rest;
}

async function updateUser(id, patch) {
  await delay();
  refreshDb();
  const db = getDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Error("User not found.");
  const fields = validateUserFields(db, patch, user);
  const roleChanged = fields.role !== user.role;

  user.name = fields.name;
  user.email = fields.email;
  user.role = fields.role;
  if (Object.prototype.hasOwnProperty.call(patch, "phone")) {
    user.phone = String(patch.phone || "").trim();
  }
  if (fields.role === ROLES.STUDENT) {
    user.studentId = fields.studentId;
    user.course = String(patch.course ?? user.course ?? "").trim();
    user.departmentId = null;
    user.designation = "";
  } else if (fields.role === ROLES.STAFF) {
    user.departmentId = fields.departmentId;
    user.designation = String(
      patch.designation ?? user.designation ?? "",
    ).trim();
    user.studentId = "";
    user.course = "";
  } else {
    user.departmentId = null;
    user.studentId = "";
    user.course = "";
    if (roleChanged) user.designation = "";
  }
  saveDb();
  notifyUsersUpdated();
  const { password, ...rest } = user;
  return rest;
}

async function toggleUserActive(id) {
  await delay();
  refreshDb();
  const db = getDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Error("User not found.");
  const actor = getCurrentMockUser();
  if (user.active && actor?.role === ROLES.ADMIN && actor.id === user.id) {
    throw new Error("You cannot deactivate your own administrator account.");
  }
  user.active = !user.active;
  saveDb();
  notifyUsersUpdated();
  const { password, ...rest } = user;
  return rest;
}

// ─── Departments ────────────────────────────────────────────────────────────

async function getDepartments() {
  await delay();
  refreshDb();
  const db = getDb();
  return db.departments.map((department) => {
    const impact = departmentImpact(db, department.id);
    return { ...department, ...impact };
  });
}

async function createDepartment(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const name = String(payload?.name || "").trim();
  if (!name) throw new Error("Department name is required.");
  if (
    db.departments.some(
      (department) =>
        department.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error("A department with this name already exists.");
  }
  const now = new Date().toISOString();
  const dept = {
    id: uid("dept"),
    name,
    description: String(payload.description || "").trim(),
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  db.departments.push(dept);
  saveDb();
  notifyUsersUpdated();
  return { ...dept, ...departmentImpact(db, dept.id) };
}

async function updateDepartment(id, patch) {
  await delay();
  refreshDb();
  const db = getDb();
  const dept = db.departments.find((d) => d.id === id);
  if (!dept) throw new Error("Department not found.");
  if (Object.prototype.hasOwnProperty.call(patch || {}, "name")) {
    const name = String(patch.name || "").trim();
    if (!name) throw new Error("Department name is required.");
    if (
      db.departments.some(
        (department) =>
          department.id !== id &&
          department.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      throw new Error("A department with this name already exists.");
    }
    dept.name = name;
  }
  if (Object.prototype.hasOwnProperty.call(patch || {}, "description")) {
    dept.description = String(patch.description || "").trim();
  }
  dept.updatedAt = new Date().toISOString();
  saveDb();
  notifyUsersUpdated();
  return { ...dept, ...departmentImpact(db, id) };
}

function departmentImpact(db, departmentId) {
  const department = db.departments.find((entry) => entry.id === departmentId);
  const complaints = db.complaints.filter(
    (complaint) => complaint.departmentId === departmentId,
  );
  return {
    staffCount: db.users.filter(
      (user) => user.departmentId === departmentId && user.role === ROLES.STAFF,
    ).length,
    categoryCount: db.categories.filter(
      (category) => category.departmentId === departmentId,
    ).length,
    activeCategoryCount: db.categories.filter(
      (category) => category.departmentId === departmentId && category.active,
    ).length,
    complaintCount: complaints.length,
    openComplaintCount: complaints.filter((complaint) =>
      OPEN_STATUSES.includes(complaint.status),
    ).length,
    activeCategoryNames: db.categories
      .filter(
        (category) => category.departmentId === departmentId && category.active,
      )
      .map((category) => category.name),
    departmentActive: Boolean(department?.active),
  };
}

async function toggleDepartmentActive(id) {
  await delay();
  refreshDb();
  const db = getDb();
  const department = db.departments.find((entry) => entry.id === id);
  if (!department) throw new Error("Department not found.");

  const impact = departmentImpact(db, id);
  const now = new Date().toISOString();
  let deactivatedCategoryCount = 0;
  department.active = !department.active;
  department.updatedAt = now;
  if (!department.active) {
    db.categories.forEach((category) => {
      if (category.active && category.departmentId === id) {
        category.active = false;
        category.updatedAt = now;
        deactivatedCategoryCount += 1;
      }
    });
  }
  saveDb();
  notifyUsersUpdated();
  return { ...department, ...impact, deactivatedCategoryCount };
}

async function getCategories() {
  await delay();
  refreshDb();
  const db = getDb();
  const departmentsById = new Map(
    db.departments.map((department) => [department.id, department]),
  );
  return db.categories.map((category) => {
    const linkedComplaints = db.complaints.filter(
      (complaint) =>
        complaint.categoryId === category.id ||
        (!complaint.categoryId && complaint.category === category.name),
    );
    const department = departmentsById.get(category.departmentId);
    return {
      ...category,
      departmentName: department?.name || "",
      departmentActive: Boolean(department?.active),
      complaintCount: linkedComplaints.length,
    };
  });
}

async function createCategory(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const name = String(payload?.name || "").trim();
  const departmentId = String(payload?.departmentId || "");
  if (!name) throw new Error("Category name is required.");
  if (
    db.categories.some(
      (category) => category.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error("A category with this name already exists.");
  }
  const department = db.departments.find((entry) => entry.id === departmentId);
  if (!department || !department.active) {
    throw new Error("Select an active department for this category.");
  }
  const now = new Date().toISOString();
  const category = {
    id: uid("cat"),
    name,
    description: String(payload.description || "").trim(),
    departmentId,
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  db.categories.push(category);
  saveDb();
  return category;
}

async function updateCategory(id, patch) {
  await delay();
  refreshDb();
  const db = getDb();
  const category = db.categories.find((entry) => entry.id === id);
  if (!category) throw new Error("Category not found.");
  const name = Object.prototype.hasOwnProperty.call(patch || {}, "name")
    ? String(patch.name || "").trim()
    : category.name;
  const departmentId = Object.prototype.hasOwnProperty.call(
    patch || {},
    "departmentId",
  )
    ? String(patch.departmentId || "")
    : category.departmentId;
  if (!name) throw new Error("Category name is required.");
  if (
    db.categories.some(
      (entry) =>
        entry.id !== id &&
        entry.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error("A category with this name already exists.");
  }
  const department = db.departments.find((entry) => entry.id === departmentId);
  if (
    !department ||
    ((category.active || departmentId !== category.departmentId) &&
      !department.active)
  ) {
    throw new Error(
      "Active categories must be mapped to an active department.",
    );
  }
  category.name = name;
  category.departmentId = departmentId;
  if (Object.prototype.hasOwnProperty.call(patch || {}, "description")) {
    category.description = String(patch.description || "").trim();
  }
  category.updatedAt = new Date().toISOString();
  saveDb();
  return {
    ...category,
    departmentName: department.name,
    departmentActive: department.active,
    complaintCount: db.complaints.filter(
      (complaint) =>
        complaint.categoryId === category.id ||
        (!complaint.categoryId && complaint.category === category.name),
    ).length,
  };
}

async function toggleCategoryActive(id) {
  await delay();
  refreshDb();
  const db = getDb();
  const category = db.categories.find((entry) => entry.id === id);
  if (!category) throw new Error("Category not found.");
  if (!category.active) {
    const department = db.departments.find(
      (entry) => entry.id === category.departmentId,
    );
    if (!department || !department.active) {
      throw new Error(
        "Activate or select an active department before activating this category.",
      );
    }
  }
  category.active = !category.active;
  category.updatedAt = new Date().toISOString();
  saveDb();
  return category;
}

// ─── Locations ──────────────────────────────────────────────────────────────

async function getBuildings() {
  await delay();
  refreshDb();
  const db = getDb();
  return db.buildings.map((building) => ({
    ...building,
    complaintCount: db.complaints.filter(
      (complaint) => complaint.buildingId === building.id,
    ).length,
    activeLocationCount: db.locations.filter(
      (location) =>
        building.active &&
        location.buildingId === building.id &&
        location.active,
    ).length,
  }));
}

async function getLocations() {
  await delay();
  refreshDb();
  const db = getDb();
  return db.locations.map((location) => ({
    ...location,
    complaintCount: db.complaints.filter(
      (complaint) =>
        complaint.locationId === location.id ||
        (!complaint.locationId &&
          complaint.buildingId === location.buildingId &&
          complaint.location === location.label),
    ).length,
  }));
}

function normalizedLocationParts(payload) {
  const buildingId = String(payload.buildingId || "").trim();
  const block = String(payload.block || "").trim();
  const floor = String(payload.floor || "").trim();
  const room = String(payload.room || "").trim();
  const description = String(payload.description || "").trim();
  if (!buildingId || !block) {
    throw new Error("Building and block are required.");
  }
  return { buildingId, block, floor, room, description };
}

function locationLabel({ block, floor, room }) {
  const floorLabel = floor === "0" ? "Ground" : `Floor ${floor || "0"}`;
  return `${block} · ${floorLabel} · ${room || "General"}`;
}

function ensureUniqueLocation(db, parts, currentId = null) {
  const duplicate = db.locations.some(
    (location) =>
      location.id !== currentId &&
      location.buildingId === parts.buildingId &&
      location.block.trim().toLowerCase() === parts.block.toLowerCase() &&
      String(location.floor || "")
        .trim()
        .toLowerCase() === parts.floor.toLowerCase() &&
      String(location.room || "")
        .trim()
        .toLowerCase() === parts.room.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(
      "A location with this building, block, floor, and room already exists.",
    );
  }
}

function normalizedBuildingBlocks(value) {
  const values = Array.isArray(value) ? value : String(value || "").split(",");
  const blocks = [];
  values.forEach((value) => {
    const block = String(value).trim();
    if (
      block &&
      !blocks.some((existing) => existing.toLowerCase() === block.toLowerCase())
    ) {
      blocks.push(block);
    }
  });
  return blocks;
}

function normalizedBuildingPayload(db, payload, currentId = null) {
  const name = String(payload.name || "").trim();
  const blocks = normalizedBuildingBlocks(payload.blocks);
  const floors = Number(payload.floors);
  const usage = String(payload.usage || "").trim();
  if (!name) throw new Error("Building name is required.");
  if (!blocks.length) throw new Error("Add at least one block.");
  if (!Number.isInteger(floors) || floors < 1) {
    throw new Error("Enter a valid floor count of at least 1.");
  }
  if (
    db.buildings.some(
      (building) =>
        building.id !== currentId &&
        building.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error("A building with this name already exists.");
  }
  const removedBlock = db.locations.find(
    (location) =>
      location.buildingId === currentId &&
      !blocks.some(
        (block) => block.toLowerCase() === location.block.trim().toLowerCase(),
      ),
  );
  if (removedBlock) {
    throw new Error(
      `Block ${removedBlock.block} still contains locations and cannot be removed.`,
    );
  }
  return { name, blocks, floors, usage };
}

async function createBuilding(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const now = new Date().toISOString();
  const building = {
    id: uid("bld"),
    ...normalizedBuildingPayload(db, payload),
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  db.buildings.push(building);
  saveDb();
  return building;
}

async function updateBuilding(id, payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const building = db.buildings.find((entry) => entry.id === id);
  if (!building) throw new Error("Building not found.");
  Object.assign(building, normalizedBuildingPayload(db, payload, id), {
    updatedAt: new Date().toISOString(),
  });
  saveDb();
  return building;
}

async function toggleBuildingActive(id) {
  await delay();
  refreshDb();
  const db = getDb();
  const building = db.buildings.find((entry) => entry.id === id);
  if (!building) throw new Error("Building not found.");
  building.active = !building.active;
  building.updatedAt = new Date().toISOString();
  saveDb();
  return building;
}

async function createLocation(payload) {
  await delay();
  refreshDb();
  const db = getDb();
  const parts = normalizedLocationParts(payload);
  const building = db.buildings.find((entry) => entry.id === parts.buildingId);
  if (!building) throw new Error("Select a valid building.");
  if (!building.active)
    throw new Error("Locations can only be added to active buildings.");
  const block = building.blocks.find(
    (entry) => entry.toLowerCase() === parts.block.toLowerCase(),
  );
  if (!block) throw new Error("Select a block configured for this building.");
  parts.block = block;
  ensureUniqueLocation(db, parts);
  const now = new Date().toISOString();
  const loc = {
    id: uid("loc"),
    ...parts,
    label: locationLabel(parts),
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  db.locations.push(loc);
  saveDb();
  return loc;
}

async function updateLocation(id, patch) {
  await delay();
  refreshDb();
  const db = getDb();
  const loc = db.locations.find((l) => l.id === id);
  if (!loc) throw new Error("Location not found.");
  const parts = normalizedLocationParts({ ...loc, ...patch });
  const building = db.buildings.find((entry) => entry.id === parts.buildingId);
  if (!building) throw new Error("Select a valid building.");
  if (!building.active && loc.buildingId !== parts.buildingId) {
    throw new Error("Locations can only be moved to active buildings.");
  }
  const block = building.blocks.find(
    (entry) => entry.toLowerCase() === parts.block.toLowerCase(),
  );
  if (!block) throw new Error("Select a block configured for this building.");
  parts.block = block;
  ensureUniqueLocation(db, parts, id);
  Object.assign(loc, parts, {
    label: locationLabel(parts),
    updatedAt: new Date().toISOString(),
  });
  saveDb();
  return loc;
}

async function toggleLocationActive(id) {
  await delay();
  refreshDb();
  const db = getDb();
  const location = db.locations.find((entry) => entry.id === id);
  if (!location) throw new Error("Location not found.");
  if (!location.active) {
    const building = db.buildings.find(
      (entry) => entry.id === location.buildingId,
    );
    if (!building || !building.active) {
      throw new Error(
        "Reactivate the building before activating this location.",
      );
    }
  }
  location.active = !location.active;
  location.updatedAt = new Date().toISOString();
  saveDb();
  return location;
}

// ─── SLA ────────────────────────────────────────────────────────────────────

async function getSlaRules() {
  await delay();
  refreshDb();
  return getDb().slaRules;
}

async function updateSlaRules(rules) {
  await delay();
  refreshDb();
  const db = getDb();
  db.slaRules = validateSlaRules(rules);
  saveDb();
  return db.slaRules;
}

// ─── Staff list (for assignment dropdowns) ──────────────────────────────────

async function getStaff() {
  await delay();
  refreshDb();
  return getDb()
    .users.filter((u) => u.role === ROLES.STAFF)
    .map(({ password, ...rest }) => rest);
}

// ─── Notifications ──────────────────────────────────────────────────────────

async function getNotifications() {
  await delay();
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");

  const slaNotifications = [];
  db.complaints.forEach((complaint) => {
    const departmentId =
      complaint.departmentId ||
      db.categories.find((category) => category.id === complaint.categoryId)
        ?.departmentId;
    const assignedStaff = db.users.find(
      (candidate) =>
        candidate.id === complaint.assignedTo &&
        candidate.role === ROLES.STAFF &&
        candidate.active,
    );
    const staffRecipients = assignedStaff
      ? [assignedStaff]
      : db.users.filter(
          (candidate) =>
            candidate.role === ROLES.STAFF &&
            candidate.active &&
            departmentId &&
            candidate.departmentId === departmentId,
        );
    const recipients = [
      ...db.users.filter(
        (candidate) => candidate.role === ROLES.ADMIN && candidate.active,
      ),
      ...staffRecipients,
    ];
    const recipientIds = [
      ...new Set(recipients.map((candidate) => candidate.id)),
    ];
    getSlaNotificationEvents(complaint, db.slaRules).forEach((event) => {
      recipientIds.forEach((recipientUserId) => {
        slaNotifications.push({ ...event, recipientUserId });
      });
    });
  });
  if (queueNotifications(slaNotifications).length) saveDb();

  return db.notifications
    .filter((n) => n.recipientUserId === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function markNotificationRead(id) {
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");
  const n = db.notifications.find((x) => x.id === id);
  if (!n || n.recipientUserId !== user.id)
    throw new Error("Notification not found.");
  if (!n.isRead) {
    n.isRead = true;
    saveDb();
  }
  return n;
}

async function markAllNotificationsRead() {
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");
  const unread = db.notifications.filter(
    (notification) =>
      notification.recipientUserId === user.id && !notification.isRead,
  );
  unread.forEach((notification) => {
    notification.isRead = true;
  });
  if (unread.length) saveDb();
}

async function deleteNotification(id) {
  refreshDb();
  const db = getDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");
  const index = db.notifications.findIndex(
    (notification) =>
      notification.id === id && notification.recipientUserId === user.id,
  );
  if (index < 0) throw new Error("Notification not found.");
  const [deleted] = db.notifications.splice(index, 1);
  saveDb();
  return deleted;
}

const mockAdminApi = {
  getUsers,
  createUser,
  updateUser,
  toggleUserActive,
  getDepartments,
  createDepartment,
  updateDepartment,
  toggleDepartmentActive,
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryActive,
  getBuildings,
  createBuilding,
  updateBuilding,
  toggleBuildingActive,
  getLocations,
  createLocation,
  updateLocation,
  toggleLocationActive,
  getSlaRules,
  updateSlaRules,
  getStaff,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
};
export default mockAdminApi;
