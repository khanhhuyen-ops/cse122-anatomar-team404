const DATABASE_URL = new URL("../db.json", import.meta.url);
const USERS_STORAGE_KEY = "anatomar.users.v1";
const SESSION_STORAGE_KEY = "anatomar.session.v1";
const REGISTERED_EMAIL_KEY = "anatomar.registeredEmail.v1";
const NOTICE_KEY = "anatomar.authNotice.v1";
const SETTINGS_STORAGE_KEY = "anatomar.settings.v1";
const NOTIFICATIONS_STORAGE_KEY = "anatomar.notifications.v1";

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

async function getDatabase() {
  const response = await fetch(DATABASE_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Không tải được dữ liệu AnatomAR. Hãy chạy ứng dụng qua máy chủ web cục bộ rồi thử lại.");
  }

  const database = await response.json();
  if (!database || typeof database !== "object") {
    throw new Error("Dữ liệu db.json không hợp lệ.");
  }
  return database;
}

export async function getUsers() {
  const database = await getDatabase();
  if (!Array.isArray(database.users)) {
    throw new Error("Dữ liệu db.json thiếu danh sách users hợp lệ.");
  }

  const usersById = new Map(database.users.map((user) => [user.id, user]));
  for (const user of readStoredUsers()) usersById.set(user.id, user);
  return Array.from(usersById.values());
}

export async function signIn(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = (await getUsers()).find(
    (item) => item.email.toLowerCase() === normalizedEmail,
  );
  if (!user || (await hashPassword(password)) !== user.passwordHash) {
    throw new Error("Email hoặc mật khẩu chưa chính xác.");
  }
  if (!user.isActive) {
    throw new Error("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
  }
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
  if (!Array.isArray(database.notifications)) {
    throw new Error("Dữ liệu db.json thiếu danh sách notifications hợp lệ.");
  }

  const notificationState = readStoredObject(NOTIFICATIONS_STORAGE_KEY);
  const readIds = new Set(notificationState[userId] || []);
  return database.notifications
    .filter((notification) => notification.userId === userId)
    .map((notification) => ({
      ...notification,
      isRead: notification.isRead || readIds.has(notification.id),
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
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
    JSON.stringify({ userId: user.id, createdAt: new Date().toISOString() }),
  );
}

export async function getCurrentSession() {
  const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) return null;

  const session = JSON.parse(saved);
  const user = (await getUsers()).find((item) => item.id === session.userId);
  if (!user || !user.isActive) {
    clearSession();
    return null;
  }
  return user;
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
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
