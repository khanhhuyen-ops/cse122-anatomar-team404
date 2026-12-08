import { check, now, record, withRole } from "../api.js";
import {
  archivePublished,
  confirmPublishedSuggestion,
  decideContent,
  moderationQueue,
} from "./role-content.js";

const editableAssetKinds = ["model", "animation", "svg", "image", "pdf", "video"];

function required(value, label) {
  const text = String(value ?? "").trim();
  check(text, 422, `Bổ sung ${label}.`);
  return text;
}

function httpsUrl(value, label) {
  let url;
  try {
    url = new URL(String(value ?? "").trim());
  } catch {
    check(false, 422, `${label} cần là URL HTTPS hợp lệ.`);
  }
  check(url.protocol === "https:" && !url.username && !url.password,
    422, `${label} cần là URL HTTPS hợp lệ.`);
  return url.href;
}

function slug(value) {
  return String(value).normalize("NFD").replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function adminSnapshot() {
  return withRole("admin", (db) => ({
    users: db.users,
    classes: db.classes,
    systems: db.bodySystems,
    subdivisions: db.systemSubdivisions,
    organs: db.organs,
    assets: db.organModels,
    suggestions: db.topicSuggestions,
    moderationRequests: db.moderationRequests,
    settings: db.publicSettings || {
      featuredSystemIds: db.bodySystems.map((entry) => entry.id),
      featuredOrganIds: ["organ.heart", "bone.cranium"],
      featuredAssetIds: ["asset.heart-model"],
    },
    publishedContent: [...db.organLessons, ...db.visualLessons, ...db.quizzes, ...db.flashcardGroups]
      .filter((entry) => entry.publishedVersionId && !entry.archivedAt),
    contentVersions: db.contentVersions,
    assignments: db.assignments,
  }));
}

export async function saveBodySystem(input, id = "") {
  return withRole("admin", (db) => {
    const nameVi = required(input.nameVi, "tên hệ cơ quan");
    const nameEn = required(input.nameEn, "tên tiếng Anh");
    const normalized = nameVi.toLocaleLowerCase("vi");
    check(!db.bodySystems.some((entry) => entry.nameVi.toLocaleLowerCase("vi") === normalized && entry.id !== id),
      409, "Tên hệ cơ quan đã tồn tại.");
    const systemId = id || slug(input.id || nameVi);
    check(systemId && /^[a-z0-9][a-z0-9.-]*$/.test(systemId), 422, "Mã hệ chỉ gồm chữ thường, số, dấu chấm và gạch ngang.");
    check(!db.bodySystems.some((entry) => entry.id === systemId && entry.id !== id), 409, "Mã hệ đã tồn tại.");
    const order = Number(input.order);
    check(Number.isInteger(order) && order > 0, 422, "Thứ tự phải là số nguyên dương.");
    const existing = db.bodySystems.find((entry) => entry.id === id);
    const values = {
      nameVi, nameEn, order, summary: String(input.summary || "").trim(),
      isPublic: Boolean(input.isPublic), archivedAt: null, updatedAt: now(),
    };
    if (existing) Object.assign(existing, values);
    else db.bodySystems.push(record({ id: systemId, sourceIds: [], ...values }));
    db.publicSettings = db.publicSettings || { featuredSystemIds: [], featuredOrganIds: [], featuredAssetIds: [] };
    const featuredSystems = new Set(db.publicSettings.featuredSystemIds || []);
    if (values.isPublic) featuredSystems.add(systemId);
    else featuredSystems.delete(systemId);
    db.publicSettings.featuredSystemIds = Array.from(featuredSystems)
      .sort((left, right) => (db.bodySystems.find((entry) => entry.id === left)?.order || 0) -
        (db.bodySystems.find((entry) => entry.id === right)?.order || 0));
    return systemId;
  }, true);
}

export async function archiveBodySystem(id) {
  return withRole("admin", (db) => {
    const system = db.bodySystems.find((entry) => entry.id === id);
    check(system && !system.archivedAt, 404, "Không tìm thấy hệ cơ quan đang hoạt động.");
    const organs = db.organs.filter((organ) =>
      (organ.systemIds || [organ.systemId]).includes(id));
    const dependencies = [
      organs.length && `${organs.length} cơ quan`,
      db.systemSubdivisions.filter((entry) => entry.systemId === id && !entry.archivedAt).length + " đề mục",
      (db.publicSettings?.featuredSystemIds || []).includes(id) && "cấu hình công khai",
    ].filter(Boolean);
    check(!dependencies.length, 409, `Chưa thể lưu trữ: ${dependencies.join(", ")} còn tham chiếu hệ này.`);
    system.archivedAt = now();
    system.isPublic = false;
  }, true);
}

export async function saveSubdivision(input, id = "") {
  return withRole("admin", (db) => {
    const system = db.bodySystems.find((entry) => entry.id === input.systemId && !entry.archivedAt);
    check(system, 422, "Chọn hệ cơ quan đang hoạt động.");
    const nameVi = required(input.nameVi, "tên đề mục");
    const normalized = nameVi.toLocaleLowerCase("vi");
    check(!db.systemSubdivisions.some((entry) => !entry.archivedAt && entry.systemId === system.id &&
      entry.nameVi.toLocaleLowerCase("vi") === normalized && entry.id !== id), 409, "Đề mục đã tồn tại trong hệ.");
    const subdivisionId = id || `${system.id}.${slug(nameVi)}`;
    check(!db.systemSubdivisions.some((entry) => entry.id === subdivisionId && entry.id !== id), 409, "Mã đề mục đã tồn tại.");
    const entry = db.systemSubdivisions.find((item) => item.id === id);
    check(!entry || entry.systemId === system.id || !db.organs.some((organ) =>
      (organ.memberships || []).some((membership) => membership.subdivisionId === id)),
    409, "Không thể chuyển đề mục đang được cơ quan tham chiếu sang hệ khác.");
    if (entry) Object.assign(entry, { nameVi, systemId: system.id, archivedAt: null, updatedAt: now() });
    else db.systemSubdivisions.push(record({ id: subdivisionId, nameVi, systemId: system.id }));
    return subdivisionId;
  }, true);
}

export async function archiveSubdivision(id) {
  return withRole("admin", (db) => {
    const subdivision = db.systemSubdivisions.find((entry) => entry.id === id && !entry.archivedAt);
    check(subdivision, 404, "Không tìm thấy đề mục đang hoạt động.");
    const references = db.organs.filter((organ) => (organ.memberships || [])
      .some((membership) => membership.subdivisionId === id)).length;
    check(!references, 409, `Đề mục đang được ${references} cơ quan tham chiếu.`);
    subdivision.archivedAt = now();
    subdivision.updatedAt = now();
  }, true);
}

function assetPath(value) {
  const path = String(value ?? "").trim();
  if (/^assets\/(?:[\w-]+\/)*[\w.-]+$/i.test(path) && !path.split("/").includes("..")) return path;
  return httpsUrl(path, "Đường dẫn tài nguyên");
}

export async function saveLibraryAsset(input, id = "") {
  return withRole("admin", (db) => {
    check(editableAssetKinds.includes(input.kind), 422, "Chọn loại tài nguyên hợp lệ.");
    const existing = db.organModels.find((entry) => entry.id === id);
    check(!id || existing, 404, "Không tìm thấy tài nguyên.");
    const values = {
      kind: input.kind,
      title: required(input.title, "tên tài nguyên"),
      path: assetPath(input.path),
      sourceUrl: httpsUrl(input.sourceUrl, "Nguồn tài nguyên"),
      author: required(input.author, "tác giả/đơn vị tạo"),
      license: required(input.license, "điều kiện giấy phép"),
      altText: required(input.altText, "mô tả thay thế"),
      publicUseAllowed: Boolean(input.publicUseAllowed),
      rightsStatus: input.rightsStatus === 'confirmed' ? 'confirmed' : 'pending',
      meshName: String(input.meshName || "").trim(),
      status: input.status === "archived" ? "archived" : "ready",
      updatedAt: now(),
    };
    if (existing) {
      Object.assign(existing, values);
      return existing.id;
    }
    const assetId = `asset.${slug(input.title)}`;
    check(!db.organModels.some((entry) => entry.id === assetId), 409, "Tên tài nguyên tạo ra mã đã tồn tại.");
    db.organModels.push(record({ ...values, id: assetId }));
    return assetId;
  }, true);
}

export async function archiveLibraryAsset(id) {
  return withRole("admin", (db) => {
    const asset = db.organModels.find((entry) => entry.id === id && entry.status !== "archived");
    check(asset, 404, "Không tìm thấy tài nguyên đang sử dụng.");
    const referenced = db.contentVersions.some((version) =>
      [...(version.resources || []), ...(version.svg ? [version.svg] : [])]
        .some((resource) => resource.assetId === id));
    check(!referenced && !(db.publicSettings?.featuredAssetIds || []).includes(id),
      409, "Tài nguyên còn được học liệu hoặc cấu hình công khai tham chiếu.");
    asset.status = "archived";
    asset.updatedAt = now();
  }, true);
}

export async function savePublicSettings(input) {
  return withRole("admin", (db) => {
    const systemIds = [...new Set(input.featuredSystemIds || [])];
    const organIds = [...new Set(input.featuredOrganIds || [])];
    const assetIds = [...new Set(input.featuredAssetIds || [])];
    check(systemIds.every((id) => db.bodySystems.some((entry) => entry.id === id && !entry.archivedAt)),
      422, "Danh sách hệ công khai có hệ không còn hoạt động.");
    check(organIds.every((id) => db.organs.some((entry) => entry.id === id && !entry.archivedAt)),
      422, "Danh sách mẫu có cơ quan không còn hoạt động.");
    check(assetIds.every((id) => db.organModels.some((entry) =>
      entry.id === id && entry.status === "ready" && entry.publicUseAllowed)),
    422, "Mẫu chỉ được dùng tài nguyên sẵn sàng và cho phép công khai.");
    db.publicSettings = {
      featuredSystemIds: systemIds,
      featuredOrganIds: organIds,
      featuredAssetIds: assetIds,
      updatedAt: now(),
    };
  }, true);
}

export async function decidePublicSuggestion(id, action, responseVi = "") {
  return withRole("admin", (db, user) => {
    const suggestion = db.topicSuggestions.find((entry) => entry.id === id);
    check(suggestion?.status === "pending" && !suggestion.assigneeId, 409, "Đề xuất đã được xử lý hoặc đang do giảng viên phụ trách.");
    check(["accept", "reject"].includes(action), 422, "Quyết định không hợp lệ.");
    const response = String(responseVi || "").trim();
    check(action !== "reject" || response.length >= 5, 422, "Lý do từ chối cần có ít nhất 5 ký tự.");
    Object.assign(suggestion, {
      status: action === "accept" ? "accepted" : "rejected",
      responseVi: response || (action === "accept"
        ? "Đề xuất đã được tiếp nhận để xem xét bổ sung vào danh mục."
        : ""),
      reviewedBy: user.id,
      decidedAt: now(),
      updatedAt: now(),
    });
    if (suggestion.requesterId) {
      db.notifications.push(record({
        recipientId: suggestion.requesterId,
        event: `suggestion-${action}`,
        entityId: suggestion.id,
        readAt: null,
      }));
    }
  }, true);
}

export { archivePublished, confirmPublishedSuggestion, decideContent, moderationQueue };
