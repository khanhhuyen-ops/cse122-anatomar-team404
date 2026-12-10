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
  try {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    if (stored === null) return [];
    const users = JSON.parse(stored);
    return Array.isArray(users) ? users : [];
  } catch {
    localStorage.removeItem(USERS_STORAGE_KEY);
    return [];
  }
}

function writeStoredUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function readStoredObject(key) {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return {};
    const value = JSON.parse(stored);
    if (!value || Array.isArray(value) || typeof value !== "object") {
      localStorage.removeItem(key);
      return {};
    }
    return value;
  } catch {
    localStorage.removeItem(key);
    return {};
  }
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
  const records = new Map((Array.isArray(base) ? base : []).map((item) => [item?.id, item]).filter(([id]) => id));
  for (const item of Array.isArray(saved) ? saved : []) {
    if (item?.id) records.set(item.id, item);
  }
  return Array.from(records.values());
}

function reconcileSharedKnowledge(seed, saved) {
  const db = { ...structuredClone(seed || {}), ...structuredClone(saved || {}) };
  const arraySeed = seed && typeof seed === "object" ? seed : {};
  const arraySaved = saved && typeof saved === "object" ? saved : {};
  for (const [key, base] of Object.entries(arraySeed)) {
    if (Array.isArray(base)) {
      db[key] = mergeRecords(structuredClone(base), Array.isArray(arraySaved[key]) ? arraySaved[key] : []);
    }
  }
  for (const [key, value] of Object.entries(arraySaved)) {
    if (Array.isArray(value) && !Array.isArray(db[key])) db[key] = structuredClone(value);
  }

  const assets = new Map((db.organModels || []).map((asset) => [asset.id, asset]));
  const syncResource = (resource) => {
    if (!resource || typeof resource !== "object") return;
    const asset = assets.get(resource.assetId);
    if (!asset) return;
    const localUrl = /^assets\/(?:[\w-]+\/)*[\w.-]+$/i.test(asset.path || "");
    Object.assign(resource, {
      kind: asset.kind,
      title: asset.title,
      url: localUrl ? `../${asset.path}` : asset.path,
      path: asset.path,
      sourceUrl: asset.sourceUrl,
      author: asset.author,
      license: asset.license,
      altText: asset.altText,
      meshName: asset.meshName,
      publicUseAllowed: asset.publicUseAllowed,
      status: asset.status,
    });
  };

  for (const version of (Array.isArray(db.contentVersions) ? db.contentVersions : [])) {
    if (!version || typeof version !== "object") continue;
    (Array.isArray(version.resources) ? version.resources : []).forEach(syncResource);
    syncResource(version.svg);
  }
  for (const lesson of (Array.isArray(db.visualLessons) ? db.visualLessons : [])) {
    const published = (db.contentVersions || []).find((version) => version.id === lesson.publishedVersionId);
    if (published) syncResource(published.svg);
  }
  return db;
}

function readRoleDatabase(seed) {
  const saved = readStoredObject(ROLE_DATABASE_KEY);
  // Older mock snapshots include copies of both the library model and its seeded lesson link.
  const previousUrl = "https://raw.githubusercontent.com/MervinR07/open-anatomy-3d/c050aa7b1bc56ceed668199b01ea017341928d7b/packages/open-anatomy-3d/models/anatomy-male.glb";
  const previousLocalPath = "assets/models/human-heart-cross-section-3d-model-glb-2k.glb";
  const cachedModel = (Array.isArray(saved.organModels) ? saved.organModels : [])
    .find((entry) => entry?.id === "asset.heart-model");
  const cachedLink = (Array.isArray(saved.contentVersions) ? saved.contentVersions : [])
    .find((entry) => entry?.id === "lesson.heart.v1")
    ?.resources?.find((entry) => entry?.id === "asset.heart-model.link");
  const model = (Array.isArray(seed?.organModels) ? seed.organModels : [])
    .find((entry) => entry?.id === "asset.heart-model");
  if (!model) return saved;

  const { title, sourceUrl, author, license, altText, meshName } = model;
  const metadata = { title, sourceUrl, author, license, altText, meshName };
  if ((cachedModel?.path === previousUrl && cachedModel.meshName === "heart") ||
      (cachedModel?.path === previousLocalPath && !cachedModel.meshName)) {
    Object.assign(cachedModel, metadata, { path: model.path, organId: model.organId });
  }
  if ((cachedLink?.url === previousUrl && cachedLink.meshName === "heart") ||
      (cachedLink?.url === `../${previousLocalPath}` && !cachedLink.meshName)) {
    Object.assign(cachedLink, metadata, { url: `../${model.path}` });
  }

  // Add the model links to unedited copies of the original seeded versions.
  for (const id of ["lesson.brain.v1", "lesson.lung.v1", "lesson.stomach.v1"]) {
    const cached = (Array.isArray(saved.contentVersions) ? saved.contentVersions : [])
      .find((entry) => entry?.id === id);
    const version = (Array.isArray(seed?.contentVersions) ? seed.contentVersions : [])
      .find((entry) => entry?.id === id);
    if (cached && version?.resources.length && cached.updatedAt === version.updatedAt &&
        cached.state === version.state && cached.resources?.length === 0) {
      cached.resources = version.resources;
    }
  }

  const oldSettings = {
    featuredSystemIds: ["circulatory", "skeletal", "respiratory", "nervous", "digestive"],
    featuredOrganIds: ["organ.heart", "bone.cranium"],
    featuredAssetIds: ["asset.heart-model", "asset.heart-image"],
  };
  const hasNewAssets = saved.organModels?.some((entry) => entry.id === "asset.lung-model");
  if (!hasNewAssets && saved.publicSettings && Object.entries(oldSettings).every(([key, values]) =>
    JSON.stringify(saved.publicSettings[key]) === JSON.stringify(values))) {
    saved.publicSettings = { ...saved.publicSettings, ...seed.publicSettings };
  }
  return saved;
}

export async function getUsers() {
  return mergeRecords((await getDatabase()).users, readStoredUsers());
}

export async function createManagedUser({ name, email, role, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  check(name.trim().length >= 2, 422, "Họ và tên cần có ít nhất 2 ký tự.");
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail), 422, "Email không hợp lệ.");
  check(["student", "teacher"].includes(role), 422, "Chỉ có thể tạo tài khoản Sinh viên hoặc Giảng viên.");
  check(password.length >= 8, 422, "Mật khẩu cần có ít nhất 8 ký tự.");
  const users = await getUsers();
  check(!users.some((user) => user.email.toLowerCase() === normalizedEmail), 409, "Email này đã được sử dụng.");

  const timestamp = now();
  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    role,
    isActive: true,
    passwordHash: await hashPassword(password),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  writeStoredUsers([...readStoredUsers(), user]);
  return user;
}

export async function updateManagedUser(userId, { name, role, isActive }) {
  const users = await getUsers();
  const user = users.find((entry) => entry.id === userId);
  check(user && user.role !== "admin", 404, "Không thể chỉnh sửa tài khoản quản trị mẫu.");
  check(name.trim().length >= 2, 422, "Họ và tên cần có ít nhất 2 ký tự.");
  check(["student", "teacher"].includes(role), 422, "Vai trò không hợp lệ.");

  const stored = readStoredObject(ROLE_DATABASE_KEY);
  const database = await getDatabase();
  const classes = mergeRecords(database.classes || [], stored.classes || []);
  const changingTeacher = user.role === "teacher" && (role !== "teacher" || !isActive);
  check(!changingTeacher || !classes.some((entry) =>
    entry.teacherId === user.id && entry.status === "open"),
  409, "Hãy bàn giao hoặc lưu trữ các lớp đang mở do giảng viên phụ trách trước.");

  const updatedUser = {
    ...user,
    name: name.trim(),
    role,
    isActive: Boolean(isActive),
    updatedAt: now(),
  };
  writeUser(updatedUser);
  return updatedUser;
}

function publicDatabase() {
  return getDatabase().then((seed) => {
    const saved = readRoleDatabase(seed);
    return reconcileSharedKnowledge(seed, saved);
  });
}

export async function getPublicCatalog() {
  const db = await publicDatabase();
  const settings = db.publicSettings || {
    featuredSystemIds: db.bodySystems.map((entry) => entry.id),
    featuredOrganIds: ["organ.heart", "bone.cranium"],
    featuredAssetIds: ["asset.heart-model"],
  };
  const featuredSystemIds = Array.isArray(settings.featuredSystemIds)
    ? settings.featuredSystemIds : db.bodySystems.map((entry) => entry.id);
  const systems = db.bodySystems
    .filter((entry) => !entry.archivedAt && entry.isPublic !== false &&
      featuredSystemIds.includes(entry.id))
    .sort((left, right) => {
      const leftOrder = featuredSystemIds.indexOf(left.id);
      const rightOrder = featuredSystemIds.indexOf(right.id);
      return leftOrder - rightOrder || (left.order || 0) - (right.order || 0);
    });
  const systemIds = new Set(systems.map((entry) => entry.id));
  const organs = db.organs.filter((entry) => !entry.archivedAt &&
    (entry.systemIds || [entry.systemId]).some((id) => systemIds.has(id)));
  const featuredOrganIds = (settings.featuredOrganIds || [])
    .filter((id) => organs.some((entry) => entry.id === id));
  const featuredAssetIds = settings.featuredAssetIds || [];
  const featuredAssets = db.organModels.filter((entry) => featuredAssetIds.includes(entry.id) &&
    entry.status === "ready" && entry.publicUseAllowed);
  const publicAssets = db.organModels.filter((entry) => entry.status === "ready" && entry.publicUseAllowed);
  const publishedLessons = db.organLessons
    .filter((entry) => entry.publishedVersionId && !entry.archivedAt)
    .map((entry) => ({
      ...entry,
      version: db.contentVersions.find((version) => version.id === entry.publishedVersionId),
    }))
    .filter((entry) => entry.version?.visibility === "public");
  return {
    systems,
    organs,
    subdivisions: db.systemSubdivisions.filter((entry) => systemIds.has(entry.systemId)),
    featuredSystemIds: (settings.featuredSystemIds || []).filter((id) => systemIds.has(id)),
    featuredOrganIds,
    featuredAssetIds,
    assets: publicAssets,
    featuredAssets,
    publishedLessons,
  };
}

export async function submitPublicSuggestion({ topicType, systemId, organId, requestedName, note }) {
  const db = await publicDatabase();
  check(["system", "organ"].includes(topicType), 422, "Chọn loại chủ đề đề xuất.");
  const system = db.bodySystems.find((entry) => entry.id === systemId && !entry.archivedAt);
  const publicSystems = db.publicSettings?.featuredSystemIds;
  check(system && system.isPublic !== false &&
    (!Array.isArray(publicSystems) || publicSystems.includes(systemId)),
  422, "Chọn một hệ cơ quan đang được công khai.");
  const organ = organId && db.organs.find((entry) => entry.id === organId && !entry.archivedAt);
  check(topicType !== "organ" || (organ && (organ.systemIds || [organ.systemId]).includes(systemId)),
    422, "Chọn cơ quan thuộc hệ đã chọn.");
  const name = String(requestedName || (topicType === "system" ? system.nameVi : organ?.nameVi) || "").trim();
  const detail = String(note || "").trim();
  check(name.length >= 2, 422, "Tên chủ đề cần có ít nhất 2 ký tự.");
  check(detail.length >= 10, 422, "Lý do đề xuất cần có ít nhất 10 ký tự.");

  const saved = readStoredObject(ROLE_DATABASE_KEY);
  let trackingCode;
  do {
    trackingCode = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  } while (db.topicSuggestions.some((entry) => entry.trackingCode === trackingCode));
  const suggestion = record({
    source: "visitor",
    topicType,
    requesterId: null,
    trackingCode,
    status: "pending",
    systemId,
    organId: topicType === "organ" ? organId : null,
    requestedName: name,
    note: detail,
    responseVi: "",
  });
  saved.topicSuggestions = [...(saved.topicSuggestions || []), suggestion];
  localStorage.setItem(ROLE_DATABASE_KEY, JSON.stringify(saved));
  return { id: suggestion.id, trackingCode, status: suggestion.status };
}

export async function getPublicSuggestion(trackingCode) {
  const normalized = String(trackingCode || "").trim().toUpperCase();
  check(normalized, 422, "Nhập mã tra cứu.");
  const db = await publicDatabase();
  const suggestion = db.topicSuggestions.find((entry) => entry.trackingCode === normalized);
  check(suggestion, 404, "Không tìm thấy đề xuất. Kiểm tra lại mã tra cứu.");
  return {
    requestedName: suggestion.requestedName,
    status: suggestion.status,
    responseVi: suggestion.responseVi || "",
    createdAt: suggestion.createdAt,
  };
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
  const saved = readRoleDatabase(seed);
  const users = mergeRecords(seed.users, readStoredUsers());
  const user = authenticate(users, role);
  const db = reconcileSharedKnowledge(seed, saved);
  db.users = users.map(roleUser);
  db.notifications = mergeRecords(structuredClone(seed.notifications), saved.notifications || []);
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
