/**
 * AnatomAR — Application data gateway.
 * The classroom demo reads `db.json`. Cloud catalog reads require an explicit configuration.
 * Preserves 100% of existing exported function names & contracts.
 */

import { textbookPracticeQuiz } from "./modules/textbook.js";
import { getConfig, isCloudConfigured } from "./services/config.js";
import { loadPublicCloudDatabase, loadVisitorCloudDatabase } from "./services/cloud-provider.js";

const DATABASE_URL = new URL("../db.json", import.meta.url);
const USERS_STORAGE_KEY = "anatomar.users.v1";
const SESSION_STORAGE_KEY = "anatomar.session.v1";
const REGISTERED_EMAIL_KEY = "anatomar.registeredEmail.v1";
const NOTICE_KEY = "anatomar.authNotice.v1";
const SETTINGS_STORAGE_KEY = "anatomar.settings.v1";
const NOTIFICATIONS_STORAGE_KEY = "anatomar.notifications.v1";
const ROLE_DATABASE_KEY = "anatomar.mock.v1";
const AUTH_ROLES = new Set(["student", "teacher", "admin"]);
const PUBLIC_SUGGESTION_KINDS = new Set(["theory", "model", "animation", "svg", "image", "pdf", "video"]);

let databaseRequest;
let databaseSourceKey = "";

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
export const record = (values) => ({ id: newId(), createdAt: now(), updatedAt: now(), ...values });

function isCloudActive() {
  const cfg = getConfig();
  return cfg.mode !== "local-demo" && isCloudConfigured(cfg);
}

function hex(bytes) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

export function newId() {
  const browserCrypto = globalThis.crypto;
  if (typeof browserCrypto?.randomUUID === "function") return browserCrypto.randomUUID();

  check(typeof browserCrypto?.getRandomValues === "function", 503, "Trình duyệt không hỗ trợ tạo mã cho bản demo.");
  const bytes = browserCrypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = hex(bytes);
  return [value.slice(0, 8), value.slice(8, 12), value.slice(12, 16), value.slice(16, 20), value.slice(20)].join("-");
}

async function hashPassword(password) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    const { default: Sha256 } = await import("./vendor/sha256.js");
    return Sha256.hash(password);
  }

  const bytes = new TextEncoder().encode(password);
  const digest = await subtle.digest("SHA-256", bytes);
  return hex(new Uint8Array(digest));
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

async function getLocalSeedDatabase() {
  const loadError = "Không tải được dữ liệu mẫu AnatomAR. Hãy thử lại.";
  const signal = AbortSignal.timeout(getConfig().timeoutMs);
  const response = await fetch(DATABASE_URL, { cache: "no-cache", signal }).catch(() => null);
  check(response?.ok, 503, loadError);
  const database = await response.json().catch(() => null);
  check(!signal.aborted, 503, loadError);
  check(
    database && Array.isArray(database.users) && Array.isArray(database.notifications),
    503,
    "Dữ liệu db.json không hợp lệ.",
  );
  return database;
}

function getDatabase() {
  const sourceKey = isCloudActive() ? "cloud" : "local-demo";
  if (!databaseRequest || databaseSourceKey !== sourceKey) {
    databaseSourceKey = sourceKey;
    databaseRequest = (sourceKey === "cloud" ? loadPublicCloudDatabase() : getLocalSeedDatabase()).catch(
      (error) => {
        databaseRequest = undefined;
        databaseSourceKey = "";
        throw error;
      },
    );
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
  const assetUrl = (path) => /^assets\/(?:[\w-]+\/)*[\w.-]+$/i.test(path || "") ? `../${path}` : path;
  const syncResource = (resource) => {
    if (!resource || typeof resource !== "object") return;
    const asset = assets.get(resource.assetId);
    if (!asset) return;
    Object.assign(resource, {
      kind: asset.kind,
      title: asset.title,
      url: assetUrl(asset.path),
      path: asset.path,
      sourceUrl: asset.sourceUrl,
      author: asset.author,
      license: asset.license,
      altText: asset.altText,
      meshName: asset.meshName,
      publicUseAllowed: asset.publicUseAllowed,
      status: asset.status,
    });
    if (asset.kind === "video") {
      Object.assign(resource, { poster: assetUrl(asset.poster), licenseUrl: asset.licenseUrl, changes: asset.changes });
    }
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
  const readingQuiz = (seed.quizzes || []).find((entry) => entry.id === textbookPracticeQuiz);
  const readingVersion = (seed.contentVersions || []).find((entry) => entry.id === readingQuiz?.publishedVersionId);
  for (const [entries, sample] of [[saved.quizzes, readingQuiz], [saved.contentVersions, readingVersion]]) {
    if (entries && sample && !entries.some((entry) => entry.id === sample.id)) entries.push(structuredClone(sample));
  }
  for (const key of ["classes", "quizzes", "flashcardGroups", "contentVersions", "assignments",
    "assignmentProgress", "quizAttempts", "flashcardReviews", "memorizedMarkers"]) {
    const records = saved[key];
    if (!Array.isArray(records)) continue;
    const knownIds = new Set(records.map(({ id }) => id));
    for (const fixture of (seed[key] || [])) {
      if (fixture.id.startsWith("demo.") && !knownIds.has(fixture.id)) records.push(structuredClone(fixture));
    }
  }
  const oldDiagram = (seed.organModels || []).find((entry) => entry.id === "asset.thorax");
  const cachedDiagram = saved.organModels?.find((entry) => entry.id === oldDiagram?.id);
  if (oldDiagram?.status === "archived" && cachedDiagram?.path === oldDiagram.path &&
      cachedDiagram.updatedAt === oldDiagram.updatedAt && !saved.contentVersions?.some((entry) =>
        entry.resources?.some((resource) => resource.assetId === oldDiagram.id))) {
    cachedDiagram.status = "archived";
  }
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

export async function createManagedUser(input = {}) {
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu tài khoản không hợp lệ.");
  const { name, email, role, password } = input;
  const users = await getUsers();
  authenticate(users, "admin");
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  check(normalizedName.length >= 2 && normalizedName.length <= 100, 422, "Họ và tên cần có từ 2 đến 100 ký tự.");
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail), 422, "Email không hợp lệ.");
  check(["student", "teacher"].includes(role), 422, "Chỉ có thể tạo tài khoản Sinh viên hoặc Giảng viên.");
  check(typeof password === "string" && password.length >= 8, 422, "Mật khẩu cần có ít nhất 8 ký tự.");
  check(!users.some((user) => typeof user?.email === "string" && user.email.toLowerCase() === normalizedEmail),
    409, "Email này đã được sử dụng.");

  const timestamp = now();
  const user = {
    id: `user-${newId()}`,
    name: normalizedName,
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

export async function updateManagedUser(userId, input = {}) {
  check(typeof userId === "string" && userId.trim(), 422, "Mã tài khoản không hợp lệ.");
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu tài khoản không hợp lệ.");
  const { name, role, isActive } = input;
  const users = await getUsers();
  authenticate(users, "admin");
  const user = users.find((entry) => entry.id === userId);
  check(user && user.role !== "admin", 404, "Không thể chỉnh sửa tài khoản quản trị mẫu.");
  const normalizedName = typeof name === "string" ? name.trim() : "";
  check(normalizedName.length >= 2 && normalizedName.length <= 100, 422, "Họ và tên cần có từ 2 đến 100 ký tự.");
  check(["student", "teacher"].includes(role), 422, "Vai trò không hợp lệ.");
  check(typeof isActive === "boolean", 422, "Trạng thái tài khoản không hợp lệ.");

  const stored = readStoredObject(ROLE_DATABASE_KEY);
  const database = await getDatabase();
  const classes = mergeRecords(database.classes || [], stored.classes || []);
  const changingTeacher = user.role === "teacher" && (role !== "teacher" || !isActive);
  check(!changingTeacher || !classes.some((entry) =>
    entry.teacherId === user.id && entry.status === "open"),
  409, "Hãy bàn giao hoặc lưu trữ các lớp đang mở do giảng viên phụ trách trước.");

  const updatedUser = {
    ...user,
    name: normalizedName,
    role,
    isActive,
    updatedAt: now(),
  };
  writeUser(updatedUser);
  return updatedUser;
}

function publicDatabase() {
  if (isCloudActive()) {
    return getDatabase();
  }
  return getDatabase().then((seed) => {
    const saved = readRoleDatabase(seed);
    return reconcileSharedKnowledge(seed, saved);
  });
}

export function getPublicSettings(db) {
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const bodySystems = Array.isArray(db?.bodySystems)
    ? db.bodySystems.filter((entry) => isRecord(entry) && typeof entry.id === "string" && entry.id.trim())
    : [];
  return isRecord(db?.publicSettings) ? db.publicSettings : {
    featuredSystemIds: bodySystems.map((entry) => entry.id),
    featuredOrganIds: ["organ.heart", "bone.cranium"],
    featuredAssetIds: ["asset.heart-model"],
  };
}

export async function getPublicCatalog({ cloud = false } = {}) {
  const db = await (cloud ? loadVisitorCloudDatabase() : publicDatabase());
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const records = (value) => Array.isArray(value) ? value.filter(isRecord) : [];
  const bodySystems = records(db.bodySystems).filter((entry) =>
    typeof entry.id === "string" && entry.id.trim() && typeof entry.nameVi === "string" && entry.nameVi.trim());
  const settings = getPublicSettings(db);
  const featuredSystemIds = Array.isArray(settings.featuredSystemIds)
    ? [...new Set(settings.featuredSystemIds.filter((id) => typeof id === "string"))]
    : bodySystems.map((entry) => entry.id);
  const systems = bodySystems
    .filter((entry) => !entry.archivedAt && entry.isPublic !== false &&
      featuredSystemIds.includes(entry.id))
    .sort((left, right) => {
      const leftOrder = featuredSystemIds.indexOf(left.id);
      const rightOrder = featuredSystemIds.indexOf(right.id);
      return leftOrder - rightOrder || (left.order || 0) - (right.order || 0);
    });
  const systemIds = new Set(systems.map((entry) => entry.id));
  const organs = records(db.organs).map((entry) => ({
    ...entry,
    systemIds: (Array.isArray(entry.systemIds) ? entry.systemIds : [entry.systemId])
      .filter((id) => typeof id === "string"),
  })).filter((entry) =>
    typeof entry.id === "string" && typeof entry.nameVi === "string" && !entry.archivedAt &&
    entry.systemIds.some((id) => systemIds.has(id)));
  const featuredOrganIds = (Array.isArray(settings.featuredOrganIds) ? settings.featuredOrganIds : [])
    .filter((id) => typeof id === "string")
    .filter((id) => organs.some((entry) => entry.id === id));
  const featuredAssetIds = (Array.isArray(settings.featuredAssetIds) ? settings.featuredAssetIds : [])
    .filter((id) => typeof id === "string");
  const organModels = records(db.organModels).filter((entry) => typeof entry.id === "string");
  const publicAssets = organModels.filter((entry) => entry.status === "ready" && entry.publicUseAllowed);
  const publicById = new Map(publicAssets.map((entry) => [entry.id, entry]));
  const featuredAssets = [...new Set(featuredAssetIds)].map((id) => publicById.get(id)).filter(Boolean);
  const versions = records(db.contentVersions).filter((entry) => typeof entry.id === "string");
  const publishedLessons = records(db.organLessons)
    .filter((entry) => entry.publishedVersionId && !entry.archivedAt)
    .map((entry) => ({
      ...entry,
      version: versions.find((version) => version.id === entry.publishedVersionId),
    }))
    .filter((entry) => entry.version?.visibility === "public")
    .map((entry) => ({ ...entry, version: { ...entry.version,
      resources: records(entry.version.resources).filter((resource) => resource.visibility === "public") } }));
  return {
    systems,
    organs,
    subdivisions: records(db.systemSubdivisions).filter((entry) => systemIds.has(entry.systemId)),
    featuredSystemIds: featuredSystemIds.filter((id) => systemIds.has(id)),
    featuredOrganIds,
    featuredAssetIds,
    assets: publicAssets,
    featuredAssets,
    publishedLessons,
  };
}

export async function getPublicSystemCatalog(systemId, { catalog: supplied, cloud = false } = {}) {
  const catalog = supplied || await getPublicCatalog({ cloud });
  const id = typeof systemId === "string" ? systemId.trim() : "";
  const system = catalog.systems.find((entry) => entry.id === id) || null;
  if (!system) return { system: null, organs: [], subdivisions: [], assets: [], publishedLessons: [], featuredOrganIds: [] };
  const organs = catalog.organs.filter((entry) => entry.systemIds.includes(id));
  const organIds = new Set(organs.map((entry) => entry.id));
  const subdivisions = catalog.subdivisions.filter((entry) => entry.systemId === id);
  const assets = catalog.assets.filter((entry) => entry.organId && organIds.has(entry.organId));
  const publishedLessons = catalog.publishedLessons.filter(
    (entry) => entry.version?.systemId === id || (entry.organId && organIds.has(entry.organId)),
  );
  return { system, organs, subdivisions, assets, publishedLessons,
    featuredOrganIds: catalog.featuredOrganIds.filter((organId) => organIds.has(organId)) };
}

export async function getPublicOrganModel(organId) {
  const catalog = await getPublicCatalog();
  const id = typeof organId === "string" ? organId.trim() : "";
  if (!id) return null;
  const models = catalog.assets.filter((entry) => entry.organId === id && entry.kind === "model");
  return models[0] || catalog.assets.find((entry) => entry.organId === id) || null;
}

export async function submitPublicSuggestion(input = {}) {
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu đề xuất không hợp lệ.");
  const topicType = typeof input.topicType === "string" ? input.topicType.trim() : "";
  const systemId = typeof input.systemId === "string" ? input.systemId.trim() : "";
  const organId = typeof input.organId === "string" ? input.organId.trim() : "";
  const requestedName = typeof input.requestedName === "string" ? input.requestedName.trim() : "";
  const kind = typeof input.kind === "string" ? input.kind.trim() : "";
  const detail = typeof input.note === "string" ? input.note.trim() : "";
  const db = await publicDatabase();
  check(["system", "organ"].includes(topicType), 422, "Chọn loại chủ đề đề xuất.");
  check(systemId, 422, "Chọn hệ cơ quan.");
  check(PUBLIC_SUGGESTION_KINDS.has(kind), 422, "Chọn loại học liệu cần bổ sung.");
  const systems = Array.isArray(db.bodySystems) ? db.bodySystems : [];
  const system = systems.find((entry) => entry?.id === systemId && !entry.archivedAt);
  const publicSystems = db.publicSettings?.featuredSystemIds;
  check(system && system.isPublic !== false &&
    (!Array.isArray(publicSystems) || publicSystems.includes(systemId)),
  422, "Chọn một hệ cơ quan đang được công khai.");
  const organs = Array.isArray(db.organs) ? db.organs : [];
  const organ = organId && organs.find((entry) => entry?.id === organId && !entry.archivedAt);
  const organSystemIds = Array.isArray(organ?.systemIds) ? organ.systemIds : [organ?.systemId];
  check(topicType !== "organ" || (organ && organSystemIds.includes(systemId)),
    422, "Chọn cơ quan thuộc hệ đã chọn.");
  check(requestedName.length >= 2 && requestedName.length <= 120,
    422, "Tên chủ đề cần có từ 2 đến 120 ký tự.");
  check(detail.length >= 10 && detail.length <= 1200,
    422, "Lý do cần bổ sung phải có từ 10 đến 1200 ký tự.");

  if (isCloudActive()) {
    throw new MockError(
      501,
      "Gửi đề xuất công khai trên Supabase Cloud cần đăng nhập hoặc endpoint RPC chuyên dụng. Chưa lưu cục bộ để tránh dữ liệu giả.",
    );
  }

  const saved = readStoredObject(ROLE_DATABASE_KEY);
  check(saved.topicSuggestions === undefined || Array.isArray(saved.topicSuggestions),
    503, "Dữ liệu đề xuất trong trình duyệt không hợp lệ. Không thể lưu đề xuất mới.");
  const suggestions = Array.isArray(db.topicSuggestions) ? db.topicSuggestions : [];
  let trackingCode;
  do {
    trackingCode = newId().replace(/-/g, "").slice(0, 8).toUpperCase();
  } while (suggestions.some((entry) => entry?.trackingCode === trackingCode));
  const suggestion = record({
    source: "visitor",
    topicType,
    kind,
    requesterId: null,
    trackingCode,
    status: "pending",
    systemId,
    organId: topicType === "organ" ? organId : null,
    requestedName,
    note: detail,
    responseVi: "",
  });
  saved.topicSuggestions = [...(saved.topicSuggestions || []), suggestion];
  localStorage.setItem(ROLE_DATABASE_KEY, JSON.stringify(saved));
  return { id: suggestion.id, trackingCode, status: suggestion.status };
}

export async function getPublicSuggestion(trackingCode) {
  check(typeof trackingCode === "string", 422, "Nhập mã tra cứu gồm 8 ký tự.");
  const normalized = trackingCode.trim().toUpperCase();
  check(normalized, 422, "Nhập mã tra cứu.");
  const db = await publicDatabase();
  const suggestions = Array.isArray(db.topicSuggestions) ? db.topicSuggestions : [];
  const suggestion = suggestions.find((entry) => entry?.trackingCode === normalized);
  check(suggestion, 404, "Không tìm thấy đề xuất. Kiểm tra lại mã tra cứu.");
  check(typeof suggestion.requestedName === "string" && suggestion.requestedName.trim() &&
    typeof suggestion.status === "string" && suggestion.status.trim() &&
    typeof suggestion.createdAt === "string" && Number.isFinite(Date.parse(suggestion.createdAt)),
  503, "Dữ liệu đề xuất chưa đầy đủ nên chưa thể hiển thị phản hồi.");
  return {
    requestedName: suggestion.requestedName,
    status: suggestion.status,
    responseVi: typeof suggestion.responseVi === "string" ? suggestion.responseVi : "",
    createdAt: suggestion.createdAt,
  };
}

export {
  submitPublicSuggestion as submitTopicSuggestion,
  getPublicSuggestion as lookupTopicSuggestion,
};

export async function signIn(email, password) {
  check(typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    422, "Nhập địa chỉ email hợp lệ.");
  check(typeof password === "string" && password.length >= 8, 422, "Mật khẩu cần có ít nhất 8 ký tự.");
  const normalizedEmail = email.trim().toLowerCase();
  const user = (await getUsers()).find((item) =>
    item && typeof item.email === "string" && item.email.toLowerCase() === normalizedEmail);
  check(user && (await hashPassword(password)) === user.passwordHash, 401, "Email hoặc mật khẩu chưa chính xác.");
  check(user.isActive === true, 401, "Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
  check(AUTH_ROLES.has(user.role), 403, "Tài khoản chưa có vai trò hợp lệ. Vui lòng liên hệ quản trị viên.");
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
    id: `user-${newId()}`,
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
  "suggestion-drafting": "Giảng viên đang biên soạn học liệu bạn đề xuất.",
  "suggestion-review": "Học liệu bạn đề xuất đang chờ duyệt.",
  "suggestion-transfer": "Đề xuất đã được chuyển đến quản trị viên.",
  "proposal-new": "Có đề xuất học liệu mới được giao cho bạn.",
  "lesson-question": "Sinh viên có câu hỏi về bài cơ quan.",
  "lesson-answer": "Giảng viên đã trả lời câu hỏi của bạn.",
  "assignment-assigned": "Bạn có nhiệm vụ học tập mới.",
  "assignment-reminder": "Giảng viên nhắc bạn tiếp tục nhiệm vụ học tập.",
  "moderation-published": "Học liệu của bạn đã được duyệt.",
  "moderation-rejected": "Học liệu của bạn cần chỉnh sửa trước khi xuất bản.",
  "material-published": "Lớp của bạn có học liệu mới đã được duyệt.",
};

function notificationPreview(notification) {
  if (!notification.event) return {};
  if (notification.assignmentId) return {
    title: "Nhiệm vụ học tập", message: notificationMessages[notification.event],
    href: "student-dashboard.html?assignment=" + encodeURIComponent(notification.assignmentId)
  };
  if (['lesson-question', 'lesson-answer'].includes(notification.event)) return {
    title: 'Hỏi đáp bài cơ quan', message: notificationMessages[notification.event],
    href: (notification.event === 'lesson-question' ? 'teacher-proposals.html' : 'student-dashboard.html') +
      '#question-' + encodeURIComponent(notification.entityId)
  };
  if (notification.event === "proposal-new") return {
    title: "Đề xuất học liệu", message: notificationMessages[notification.event],
    href: "teacher-proposals.html?proposal=" + encodeURIComponent(notification.entityId)
  };
  if (notification.event === "material-published") {
    const query = new URLSearchParams({ system: notification.systemId });
    const where = { organ: "student-organ-model", visual: "student-system-view", quiz: "student-memory-quiz", flash: "student-flashcards" };
    if (notification.contentType === "organ") query.set("organ", notification.organId);
    if (notification.contentType === "quiz") query.set("quiz", notification.contentId);
    if (notification.contentType === "flash") query.set("group", notification.contentId);
    return { title: "Học liệu của lớp", message: notificationMessages[notification.event],
      href: where[notification.contentType] + ".html?" + query };
  }
  const suggestion = notification.event.startsWith("suggestion-");
  const query = new URLSearchParams({ view: 'svg', ...(notification.systemId ? { system: notification.systemId } : {}),
    ...(notification.organId ? { organ: notification.organId } : {}) });
  return {
    title: suggestion ? "Đề xuất học liệu" : "Duyệt học liệu",
    message: notificationMessages[notification.event] ?? "Có cập nhật mới về học liệu.",
    href: notification.event === "suggestion-fulfilled" && notification.systemId ? "student-system-view.html?" + query :
      suggestion ? "student-dashboard.html#requests" : notification.contentId ?
        "teacher-library.html?q=" + encodeURIComponent(notification.contentId) : "teacher-dashboard.html",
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

const RAG_CHAT_STORAGE_PREFIX = "anatomar.rag.chat.v1:";

function clearRagChatStorage() {
  try {
    const keys = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(RAG_CHAT_STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage access errors.
  }
}

export function saveSession(user) {
  check(user && typeof user.id === "string" && user.id && AUTH_ROLES.has(user.role) && user.isActive === true,
    403, "Không thể tạo phiên cho tài khoản không hợp lệ.");
  clearRagChatStorage();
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
  const validSession = session && typeof session === "object" && !Array.isArray(session) &&
    typeof session.userId === "string" && session.userId &&
    typeof session.createdAt === "string" && Number.isFinite(Date.parse(session.createdAt)) &&
    Number.isFinite(session.expiresAt) && session.expiresAt > Date.now() &&
    session.expiresAt > Date.parse(session.createdAt);
  const user = validSession && Array.isArray(users)
    ? users.find((item) => item && item.id === session.userId)
    : null;
  if (!validSession || !user || user.isActive !== true || !AUTH_ROLES.has(user.role)) {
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
  clearRagChatStorage();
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
  check(role === undefined || AUTH_ROLES.has(role), 403, "Vai trò yêu cầu không hợp lệ.");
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
      anatomyReferenceAssets, anatomyPrototypeBindings, ...mutable } = db;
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
