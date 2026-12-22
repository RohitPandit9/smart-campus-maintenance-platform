import { TOKEN_STORAGE_KEY } from "../../config";
import { DEFAULT_NOTIFICATION_PREFERENCES, ROLES } from "../../constants";
import {
  delay,
  getDb,
  getCurrentMockUser,
  refreshDb,
  saveDb,
  uid,
} from "./mockStore";

function sanitize(user) {
  const { password, ...rest } = user;
  const department = user.departmentId
    ? getDb().departments.find((entry) => entry.id === user.departmentId)
    : null;
  return {
    ...rest,
    departmentName: department?.name || "",
    notificationPreferences: {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...user.notificationPreferences,
    },
  };
}

async function login({ email, password }) {
  await delay();
  refreshDb();
  const user = getDb().users.find(
    (u) => u.email.toLowerCase() === String(email).toLowerCase().trim(),
  );
  if (!user || user.password !== password) {
    throw new Error("Invalid email or password.");
  }
  if (!user.active) {
    throw new Error(
      "This account has been deactivated. Please contact the administrator.",
    );
  }
  window.localStorage.setItem(TOKEN_STORAGE_KEY, `mock-token:${user.id}`);
  return { token: `mock-token:${user.id}`, user: sanitize(user) };
}

async function register(payload) {
  await delay();
  const db = getDb();
  const email = String(payload.email).toLowerCase().trim();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists.");
  }
  const user = {
    id: uid("u"),
    name: String(payload.name).trim(),
    email,
    password: payload.password,
    // Demo allows Student or Staff self-registration; admins are managed only.
    role: payload.role === ROLES.STAFF ? ROLES.STAFF : ROLES.STUDENT,
    course: payload.course || "",
    departmentId: payload.departmentId || null,
    phone: payload.phone || "",
    createdAt: new Date().toISOString(),
    active: true,
  };
  db.users.push(user);
  saveDb();
  window.localStorage.setItem(TOKEN_STORAGE_KEY, `mock-token:${user.id}`);
  return { token: `mock-token:${user.id}`, user: sanitize(user) };
}

async function getCurrentUser() {
  refreshDb();
  const user = getCurrentMockUser();
  if (!user) return null;
  if (!user.active) {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
  return sanitize(user);
}

async function updateProfile(payload) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");

  const patch = {};
  if (Object.prototype.hasOwnProperty.call(payload, "name")) {
    const name = String(payload.name || "").trim();
    if (name.length < 2 || name.length > 80) {
      throw new Error("Name must be between 2 and 80 characters.");
    }
    patch.name = name;
  }
  if (Object.prototype.hasOwnProperty.call(payload, "phone")) {
    const phone = String(payload.phone || "").trim();
    if (
      phone &&
      (!/^\+?[0-9\s().-]{7,24}$/.test(phone) ||
        phone.replace(/\D/g, "").length < 7)
    ) {
      throw new Error("Enter a valid phone number.");
    }
    patch.phone = phone;
  }
  if (Object.prototype.hasOwnProperty.call(payload, "profilePhoto")) {
    const profilePhoto = payload.profilePhoto;
    if (profilePhoto !== null && profilePhoto !== "") {
      if (
        typeof profilePhoto !== "string" ||
        !/^data:image\/(?:jpeg|png|webp);base64,/.test(profilePhoto)
      ) {
        throw new Error("Choose a JPEG, PNG, or WebP profile image.");
      }
      const base64Length = profilePhoto.split(",")[1]?.length || 0;
      if (Math.ceil((base64Length * 3) / 4) > 1024 * 1024) {
        throw new Error("Profile images must be 1 MB or smaller.");
      }
      patch.profilePhoto = profilePhoto;
    } else {
      patch.profilePhoto = "";
    }
  }

  Object.assign(user, patch);
  saveDb();
  return sanitize(user);
}

async function getNotificationPreferences() {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");
  return {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...user.notificationPreferences,
  };
}

async function updateNotificationPreferences(preferences) {
  await delay();
  refreshDb();
  const user = getCurrentMockUser();
  if (!user) throw new Error("Not authenticated.");
  const allowedKeys = Object.keys(DEFAULT_NOTIFICATION_PREFERENCES);
  if (
    !preferences ||
    allowedKeys.some((key) => typeof preferences[key] !== "boolean")
  ) {
    throw new Error("Notification preferences must be enabled or disabled.");
  }
  user.notificationPreferences = Object.fromEntries(
    allowedKeys.map((key) => [key, preferences[key]]),
  );
  saveDb();
  return { ...user.notificationPreferences };
}

async function logout() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

const mockAuthApi = {
  login,
  register,
  getCurrentUser,
  updateProfile,
  getNotificationPreferences,
  updateNotificationPreferences,
  logout,
};
export default mockAuthApi;
