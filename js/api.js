const DATABASE_URL = new URL("../db.json", import.meta.url);
const USERS_STORAGE_KEY = "anatomar.users.v1";
const SESSION_STORAGE_KEY = "anatomar.session.v1";
const REGISTERED_EMAIL_KEY = "anatomar.registeredEmail.v1";
const NOTICE_KEY = "anatomar.authNotice.v1";
const SETTINGS_STORAGE_KEY = "anatomar.settings.v1";
const NOTIFICATIONS_STORAGE_KEY = "anatomar.notifications.v1";
const ROLE_DATABASE_KEY = "anatomar.mock.v1";
let databaseRequest;

export class MockError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function check(condition, status, message) {
  if (!condition) throw new MockError(status, message);
}

export const now = () => new Date().toISOString();
export const record = (values) => ({ id: crypto.randomUUID(), createdAt: now(), updatedAt: now(), ...values });

async function hashPassword(password) {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error("Trình duyệt không hỗ trợ mã hóa mật khẩu cho bản demo.");
  }

  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function readStoredUsers() {
  const stored = localStorage.getItem(USERS_STORAGE_KEY);
  if (stored === null) return [];

  const users = JSON.parse(stored);
  if (!Array.isArray(users)) {
    throw new Error("Dữ liệu tài khoản đã lưu không hợp lệ. Hãy xóa dữ liệu demo và thử lại.");
  }
  return users;
}

function writeStoredUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function readStoredObject(key) {
  const stored = localStorage.getItem(key);
  if (stored === null) return {};

  const value = JSON.parse(stored);
  if (!value || Array.isArray(value) || typeof value !== "object") {
    throw new Error("Dữ liệu tùy chọn đã lưu không hợp lệ. Hãy xóa dữ liệu demo và thử lại.");
  }
  return value;
}

function writeUser(user) {
  const storedUsers = readStoredUsers();
  const nextUsers = storedUsers.filter((item) => item.id !== user.id);
  nextUsers.push(user);
  writeStoredUsers(nextUsers);
}

function getDatabase() {
  if (!databaseRequest) {
    databaseRequest = fetch(DATABASE_URL, { cache: "no-store" }).then(async (response) => {
      check(response.ok, 503, "Không tải được dữ liệu AnatomAR. Hãy chạy ứng dụng qua máy chủ web cục bộ rồi thử lại.");
      const database = await response.json();
      check(database && Array.isArray(database.users) && Array.isArray(database.notifications),
        503, "Dữ liệu db.json không hợp lệ.");
      return database;
    }).catch((error) => {
      databaseRequest = undefined;
      throw error;
    });
  }
  return databaseRequest;
}

function mergeRecords(base, saved) {
  const records = new Map(base.map((item) => [item.id, item]));
  for (const item of saved) records.set(item.id, item);
  return Array.from(records.values());
}

export async function getUsers() {
  return mergeRecords((await getDatabase()).users, readStoredUsers());
}

export async function signIn(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = (await getUsers()).find(
    (item) => item.email.toLowerCase() === normalizedEmail,
  );
  check(user && (await hashPassword(password)) === user.passwordHash, 401, "Email hoặc mật khẩu chưa chính xác.");
  check(user.isActive, 401, "Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
  return user;
}

export async function registerStudent({ name, email, password }) {
  const users = await getUsers();
  const normalizedEmail = email.trim().toLowerCase();
  if (users.some((user) => user.email.toLowerCase() === normalizedEmail)) {
    throw new Error("Email này đã được đăng ký. Hãy đăng nhập bằng tài khoản hiện có.");
  }

  const timestamp = new Date().toISOString();
  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    role: "student",
    isActive: true,
    passwordHash: await hashPassword(password),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  writeStoredUsers([...readStoredUsers(), user]);
  return user;
}

export async function updatePassword(email, password) {
  const users = await getUsers();
  const normalizedEmail = email.trim().toLowerCase();
  const user = users.find((item) => item.email.toLowerCase() === normalizedEmail);
  if (!user) throw new Error("Không tìm thấy tài khoản để cập nhật mật khẩu.");

  const updatedUser = {
    ...user,
    passwordHash: await hashPassword(password),
    updatedAt: new Date().toISOString(),
  };
  writeUser(updatedUser);
}

export async function updateUserProfile(userId, { name }) {
  const normalizedName = name.trim();
  if (normalizedName.length < 2) {
    throw new Error("Họ và tên cần có ít nhất 2 ký tự.");
  }

  const user = (await getUsers()).find((item) => item.id === userId);
  if (!user || !user.isActive) {
    clearSession();
    throw new Error("Tài khoản không còn hoạt động. Hãy đăng nhập lại.");
  }

  const updatedUser = {
    ...user,
    name: normalizedName,
    updatedAt: new Date().toISOString(),
  };
  writeUser(updatedUser);
  return updatedUser;
}

export function getUserSettings(userId) {
  const settings = readStoredObject(SETTINGS_STORAGE_KEY);
  return settings[userId] || null;
}

export function saveUserSettings(userId, { reduceMotion }) {
  const settings = readStoredObject(SETTINGS_STORAGE_KEY);
  settings[userId] = { reduceMotion: Boolean(reduceMotion) };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  return settings[userId];
}

export async function getNotifications(userId) {
  const database = await getDatabase();
  const saved = readStoredObject(ROLE_DATABASE_KEY);
  const notificationState = readStoredObject(NOTIFICATIONS_STORAGE_KEY);
  const readIds = new Set(notificationState[userId] || []);
  return mergeRecords(database.notifications, saved.notifications || [])
    .filter((notification) => (notification.recipientId ?? notification.userId) === userId)
    .map((notification) => ({
      ...notification,
      ...notificationPreview(notification),
      isRead: Boolean(notification.isRead || notification.readAt || readIds.has(notification.id)),
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

const notificationMessages = {
  "suggestion-accept": "Đề xuất học liệu đã được tiếp nhận.",
  "suggestion-reject": "Đề xuất học liệu đã bị từ chối.",
  "suggestion-fulfilled": "Học liệu bạn đề xuất đã được xuất bản.",
  "moderation-published": "Học liệu của bạn đã được duyệt.",
  "moderation-rejected": "Học liệu của bạn cần chỉnh sửa trước khi xuất bản.",
};

function notificationPreview(notification) {
  if (!notification.event) return {};
  const suggestion = notification.event.startsWith("suggestion-");
  return {
    title: suggestion ? "Đề xuất học liệu" : "Duyệt học liệu",
    message: notificationMessages[notification.event] ?? "Có cập nhật mới về học liệu.",
    href: suggestion ? "student-dashboard.html" : "teacher-dashboard.html",
  };
}

export async function markNotificationRead(userId, notificationId) {
  const notifications = await getNotifications(userId);
  if (!notifications.some((notification) => notification.id === notificationId)) {
    throw new Error("Không tìm thấy thông báo trong tài khoản này.");
  }

  const notificationState = readStoredObject(NOTIFICATIONS_STORAGE_KEY);
  const readIds = new Set(notificationState[userId] || []);
  readIds.add(notificationId);
  notificationState[userId] = Array.from(readIds);
  localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notificationState));
}

export async function markAllNotificationsRead(userId) {
  const notifications = await getNotifications(userId);
  const notificationState = readStoredObject(NOTIFICATIONS_STORAGE_KEY);
  const readIds = new Set(notificationState[userId] || []);
  notifications.forEach((notification) => readIds.add(notification.id));
  notificationState[userId] = Array.from(readIds);
  localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notificationState));
}

export function saveSession(user) {
  sessionStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({ userId: user.id, createdAt: now(), expiresAt: Date.now() + 8 * 3600_000 }),
  );
}

function currentUser(users) {
  const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) return null;

  let session;
  try {
    session = JSON.parse(saved);
  } catch {
    clearSession();
    return null;
  }
  const user = users.find((item) => item.id === session?.userId);
  const expired = session?.expiresAt !== undefined && !(session.expiresAt > Date.now());
  if (!user?.isActive || expired) {
    clearSession();
    return null;
  }
  return user;
}

export async function getCurrentSession() {
  return sessionStorage.getItem(SESSION_STORAGE_KEY) ? currentUser(await getUsers()) : null;
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

export { clearSession as logout };

function roleUser({ id, name, email, role, isActive, reducedMotion }) {
  return {
    id, displayName: name, email, role,
    status: isActive ? "active" : "disabled",
    reducedMotion,
  };
}

function authenticate(users, role) {
  const user = currentUser(users);
  check(user, 401, "Phiên đã hết hạn. Vui lòng đăng nhập.");
  check(!role || user.role === role, 403, "Tài khoản hiện tại không có quyền vào khu vực này.");
  const account = roleUser(user);
  account.reducedMotion = getUserSettings(user.id)?.reduceMotion ?? account.reducedMotion;
  return account;
}

export async function login(email, password) {
  const user = await signIn(email, password);
  saveSession(user);
  return roleUser(user);
}

export async function getSession(role) {
  return authenticate(await getUsers(), role);
}

// Read the latest browser data after the seed loads. Callbacks commit only on success.
export async function withRole(role, operation, write = false) {
  const seed = await getDatabase();
  const saved = readStoredObject(ROLE_DATABASE_KEY);
  const users = mergeRecords(seed.users, readStoredUsers());
  const user = authenticate(users, role);
  const db = {
    ...structuredClone(seed), ...saved,
    users: users.map(roleUser),
    notifications: mergeRecords(structuredClone(seed.notifications), saved.notifications || []),
  };
  const result = operation(db, user);
  if (write) {
    const { users: accountData, anatomySources, anatomicalRelationships, visualLayers,
      anatomyReferenceAssets, anatomyReferenceAuditPath, anatomyPrototypeBindings, ...mutable } = db;
    localStorage.setItem(ROLE_DATABASE_KEY, JSON.stringify(mutable));
  }
  return result;
}

export function saveRegisteredEmail(email) {
  sessionStorage.setItem(REGISTERED_EMAIL_KEY, email);
}

export function takeRegisteredEmail() {
  const email = sessionStorage.getItem(REGISTERED_EMAIL_KEY);
  sessionStorage.removeItem(REGISTERED_EMAIL_KEY);
  return email;
}

export function saveAuthNotice(message) {
  sessionStorage.setItem(NOTICE_KEY, message);
}

export function takeAuthNotice() {
  const message = sessionStorage.getItem(NOTICE_KEY);
  sessionStorage.removeItem(NOTICE_KEY);
  return message;
}
