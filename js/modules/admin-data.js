import { check, getPublicSettings, now, record, withRole } from "../api.js";
import {
  archivePublished,
  confirmPublishedSuggestion,
  decideContent,
  moderationQueue,
} from "./role-content.js";

const editableAssetKinds = ["model", "animation", "svg", "image", "pdf", "video"];
const rows = (value) => Array.isArray(value)
  ? value.filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry))
  : [];

function required(value, label) {
  check(typeof value === "string", 422, `Bổ sung ${label}.`);
  const text = value.trim();
  check(text, 422, `Bổ sung ${label}.`);
  return text;
}

function httpsUrl(value, label) {
  let url;
  try {
    check(typeof value === "string", 422, `${label} cần là URL HTTPS hợp lệ.`);
    url = new URL(value.trim());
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
  return withRole("admin", (db) => {
    const organLessons = rows(db.organLessons);
    const visualLessons = rows(db.visualLessons);
    const quizzes = rows(db.quizzes);
    const flashcardGroups = rows(db.flashcardGroups);
    return {
      users: rows(db.users),
      classes: rows(db.classes),
      systems: rows(db.bodySystems),
      subdivisions: rows(db.systemSubdivisions),
      organs: rows(db.organs),
      assets: rows(db.organModels),
      suggestions: rows(db.topicSuggestions),
      moderationRequests: rows(db.moderationRequests),
      settings: getPublicSettings(db),
      publishedContent: [...organLessons, ...visualLessons, ...quizzes, ...flashcardGroups]
        .filter((entry) => entry.publishedVersionId && !entry.archivedAt),
      contentOwners: [...organLessons, ...visualLessons, ...quizzes, ...flashcardGroups]
        .map((entry) => ({ contentId: entry.id, ownerId: entry.ownerId })),
      contentVersions: rows(db.contentVersions),
      assignments: rows(db.assignments),
    };
  });
}

function saveSystemOrgans(db, systemId, submittedOrgans) {
  const currentOrgans = db.organs.filter((organ) =>
    (organ.systemIds || [organ.systemId]).includes(systemId));
  const currentById = new Map(currentOrgans.map((organ) => [organ.id, organ]));
  const submittedIds = new Set();
  const includedNames = [];

  submittedOrgans.forEach((entry) => {
    if (entry.id) {
      check(currentById.has(entry.id), 409, "Danh sách cơ quan đã thay đổi. Tải lại trang rồi thử lại.");
      check(!submittedIds.has(entry.id), 422, "Một cơ quan bị gửi lặp trong danh sách.");
      submittedIds.add(entry.id);
    }
    if (entry.included && !(entry.id && currentById.get(entry.id).archivedAt)) {
      includedNames.push(required(entry.nameVi, "tên cơ quan").toLocaleLowerCase("vi"));
    }
  });
  check(currentOrgans.every((organ) => submittedIds.has(organ.id)), 409,
    "Danh sách cơ quan đã thay đổi. Tải lại trang rồi thử lại.");
  check(new Set(includedNames).size === includedNames.length, 409,
    "Tên cơ quan bị trùng trong hệ. Hãy đổi tên trước khi lưu.");

  const subdivisions = db.systemSubdivisions.filter((entry) =>
    entry.systemId === systemId && !entry.archivedAt);
  const updates = submittedOrgans.filter((entry) => entry.id).map((entry) => {
    const organ = currentById.get(entry.id);
    if (organ.archivedAt) return { organ, values: null };
    const systemIds = [...new Set(organ.systemIds || [organ.systemId])];
    const memberships = [...(organ.memberships || [])];
    if (entry.included) {
      const nameVi = required(entry.nameVi, "tên cơ quan");
      const membershipExists = memberships.some((membership) => membership.systemId === systemId);
      if (!membershipExists) memberships.push({ systemId, role: "primary" });
      return {
        organ,
        values: {
          nameVi,
          nameEn: String(entry.nameEn || "").trim(),
          descriptionVi: String(entry.descriptionVi || "").trim(),
          systemIds: systemIds.includes(systemId) ? systemIds : [...systemIds, systemId],
          memberships,
        },
      };
    }
    const remainingSystemIds = systemIds.filter((id) => id !== systemId);
    return {
      organ,
      values: {
        systemId: remainingSystemIds.includes(organ.systemId) ? organ.systemId : remainingSystemIds[0] || "",
        systemIds: remainingSystemIds,
        memberships: memberships.filter((membership) => membership.systemId !== systemId),
      },
    };
  });

  const additions = submittedOrgans.filter((entry) => !entry.id && entry.included).map((entry) => {
    const subdivisionId = String(entry.subdivisionId || "").trim();
    check(!subdivisionId || subdivisions.some((subdivision) => subdivision.id === subdivisionId),
      422, "Đề mục của cơ quan mới không thuộc hệ đang sửa.");
    const baseId = `organ.${slug(entry.nameVi) || crypto.randomUUID()}`;
    const organId = db.organs.some((organ) => organ.id === baseId)
      ? `${baseId}.${crypto.randomUUID().slice(0, 8)}` : baseId;
    return record({
      id: organId,
      kind: "organ",
      nameVi: required(entry.nameVi, "tên cơ quan"),
      nameEn: String(entry.nameEn || "").trim(),
      descriptionVi: String(entry.descriptionVi || "").trim(),
      systemId,
      systemIds: [systemId],
      memberships: [{
        systemId,
        ...(subdivisionId ? { subdivisionId } : {}),
        role: "primary",
      }],
    });
  });

  updates.forEach(({ organ, values }) => {
    if (values) Object.assign(organ, values, { updatedAt: now() });
  });
  db.organs.push(...additions);
}

export async function saveBodySystem(input, id = "") {
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu hệ cơ quan không hợp lệ.");
  check(typeof id === "string", 422, "Mã hệ cơ quan không hợp lệ.");
  check(input.isPublic === undefined || typeof input.isPublic === "boolean", 422, "Trạng thái công khai không hợp lệ.");
  check(input.summary === undefined || typeof input.summary === "string", 422, "Mô tả hệ cơ quan không hợp lệ.");
  check(input.organs === undefined || (Array.isArray(input.organs) && input.organs.every((entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry) && typeof entry.included === "boolean" &&
    (entry.id === undefined || typeof entry.id === "string") &&
    (entry.nameVi === undefined || typeof entry.nameVi === "string") &&
    (entry.nameEn === undefined || typeof entry.nameEn === "string") &&
    (entry.descriptionVi === undefined || typeof entry.descriptionVi === "string") &&
    (entry.subdivisionId === undefined || typeof entry.subdivisionId === "string"))),
  422, "Danh sách cơ quan không hợp lệ.");
  return withRole("admin", (db) => {
    const existing = id ? db.bodySystems.find((entry) => entry.id === id) : null;
    check(!id || existing, 404, "Không tìm thấy hệ cơ quan cần cập nhật.");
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
    const values = {
      nameVi, nameEn, order, summary: (input.summary || "").trim(),
      isPublic: Boolean(input.isPublic), archivedAt: null, updatedAt: now(),
    };
    if (existing) Object.assign(existing, values);
    else db.bodySystems.push(record({ id: systemId, sourceIds: [], ...values }));
    if (Array.isArray(input.organs)) saveSystemOrgans(db, systemId, input.organs);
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
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu đề mục không hợp lệ.");
  check(typeof id === "string", 422, "Mã đề mục không hợp lệ.");
  return withRole("admin", (db) => {
    const entry = id ? db.systemSubdivisions.find((item) => item.id === id) : null;
    check(!id || entry, 404, "Không tìm thấy đề mục cần cập nhật.");
    const system = db.bodySystems.find((entry) => entry.id === input.systemId && !entry.archivedAt);
    check(system, 422, "Chọn hệ cơ quan đang hoạt động.");
    const nameVi = required(input.nameVi, "tên đề mục");
    const normalized = nameVi.toLocaleLowerCase("vi");
    check(!db.systemSubdivisions.some((entry) => !entry.archivedAt && entry.systemId === system.id &&
      entry.nameVi.toLocaleLowerCase("vi") === normalized && entry.id !== id), 409, "Đề mục đã tồn tại trong hệ.");
    const subdivisionId = id || `${system.id}.${slug(nameVi)}`;
    check(!db.systemSubdivisions.some((entry) => entry.id === subdivisionId && entry.id !== id), 409, "Mã đề mục đã tồn tại.");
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
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu tài nguyên không hợp lệ.");
  check(typeof id === "string", 422, "Mã tài nguyên không hợp lệ.");
  return withRole("admin", (db) => {
    check(editableAssetKinds.includes(input.kind), 422, "Chọn loại tài nguyên hợp lệ.");
    check(input.publicUseAllowed === undefined || typeof input.publicUseAllowed === "boolean",
      422, "Trạng thái sử dụng công khai không hợp lệ.");
    check(input.rightsStatus === undefined || ["pending", "confirmed"].includes(input.rightsStatus),
      422, "Trạng thái quyền sử dụng không hợp lệ.");
    check(input.status === undefined || ["ready", "archived"].includes(input.status),
      422, "Trạng thái tài nguyên không hợp lệ.");
    const existing = db.organModels.find((entry) => entry.id === id);
    check(!id || existing, 404, "Không tìm thấy tài nguyên.");
    check(input.organId === undefined || typeof input.organId === "string", 422, "Cơ quan liên kết không hợp lệ.");
    const organId = typeof input.organId === "string" ? input.organId.trim() : "";
    check(!organId || db.organs.some((organ) => organ.id === organId && !organ.archivedAt),
      422, "Cơ quan liên kết không tồn tại hoặc đã lưu trữ.");
    check(input.poster === undefined || typeof input.poster === "string", 422, "Ảnh áp phích không hợp lệ.");
    check(input.licenseUrl === undefined || typeof input.licenseUrl === "string", 422, "URL giấy phép không hợp lệ.");
    check(input.changes === undefined || typeof input.changes === "string", 422, "Ghi chú xử lý nguồn không hợp lệ.");
    check(input.meshName === undefined || typeof input.meshName === "string", 422, "Tên mesh không hợp lệ.");
    const poster = (input.poster || "").trim();
    const licenseUrl = (input.licenseUrl || "").trim();
    const changes = (input.changes || "").trim();
    if (poster) assetPath(poster);
    check(!licenseUrl || /^https:\/\//i.test(licenseUrl), 422, "URL giấy phép cần dùng HTTPS.");
    check(changes.length <= 1000, 422, "Ghi chú xử lý nguồn không được vượt quá 1000 ký tự.");
    const values = {
      kind: input.kind,
      title: required(input.title, "tên tài nguyên"),
      path: assetPath(input.path),
      sourceUrl: httpsUrl(input.sourceUrl, "Nguồn tài nguyên"),
      author: required(input.author, "tác giả/đơn vị tạo"),
      license: required(input.license, "điều kiện giấy phép"),
      altText: required(input.altText, "mô tả thay thế"),
      publicUseAllowed: input.publicUseAllowed === true,
      rightsStatus: input.rightsStatus === 'confirmed' ? 'confirmed' : 'pending',
      meshName: (input.meshName || "").trim(),
      organId: organId || null,
      poster: poster ? assetPath(poster) : "",
      licenseUrl: licenseUrl ? httpsUrl(licenseUrl, "URL giấy phép") : "",
      changes,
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
  check(input && typeof input === "object" && !Array.isArray(input), 422, "Dữ liệu cấu hình công khai không hợp lệ.");
  for (const key of ["featuredSystemIds", "featuredOrganIds", "featuredAssetIds"]) {
    check(input[key] === undefined || (Array.isArray(input[key]) && input[key].every((id) => typeof id === "string")),
      422, "Danh sách cấu hình công khai không hợp lệ.");
  }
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
    db.bodySystems.filter((entry) => !entry.archivedAt).forEach((entry) => {
      entry.isPublic = systemIds.includes(entry.id);
    });
    db.publicSettings = {
      featuredSystemIds: systemIds,
      featuredOrganIds: organIds,
      featuredAssetIds: assetIds,
      updatedAt: now(),
    };
  }, true);
}

export async function decidePublicSuggestion(id, action, responseVi = "") {
  check(typeof id === "string" && id.trim(), 422, "Mã đề xuất không hợp lệ.");
  check(typeof responseVi === "string", 422, "Phản hồi đề xuất không hợp lệ.");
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
