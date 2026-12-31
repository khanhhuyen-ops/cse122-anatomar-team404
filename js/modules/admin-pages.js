import {
  getUsers,
  createManagedUser,
  updateManagedUser,
} from "../api.js";
import {
  adminSnapshot,
  archiveBodySystem,
  archiveLibraryAsset,
  archiveSubdivision,
  confirmPublishedSuggestion,
  decideContent,
  decidePublicSuggestion,
  moderationQueue,
  saveBodySystem,
  saveLibraryAsset,
  savePublicSettings,
  saveSubdivision,
} from "./admin-data.js";
import {
  badge,
  button,
  date,
  dialog,
  empty,
  esc,
  feedback,
  field,
  heading,
  link,
  options,
  params,
  run,
  select,
  textarea,
} from "./role-ui.js";

import { mountAssetPreview } from "./role-viewer.js";
import { modelOverview, modelViewer } from "./organ-model-media.js";
import { getOrgan3DPartLabel, getQuiz3DModel } from "./role-content.js";
import { teachingPreview } from "./teaching-preview.js";
import { bindModerationComparisons, coverageTable, moderationHistory, needsRightsReview } from './admin-curriculum.js';


const roleNames = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" };
const statusNames = { active: "Đang hoạt động", disabled: "Đã vô hiệu hóa" };
const kindNames = { model: "Mô hình 3D", animation: "Hoạt ảnh", svg: "Sơ đồ SVG", image: "Ảnh", pdf: "PDF", video: "Video" };

async function snapshot() {
  const [data, users] = await Promise.all([adminSnapshot(), getUsers()]);
  const validUsers = users.filter((user) => user && typeof user.id === "string" && user.id.trim() &&
    typeof user.name === "string" && user.name.trim() && typeof user.email === "string" &&
    ["student", "teacher", "admin"].includes(user.role) && typeof user.isActive === "boolean");
  data.invalidUserRecords = users.length - validUsers.length;
  data.users = validUsers.map((user) => ({
    id: user.id,
    displayName: user.name,
    email: user.email,
    role: user.role,
    status: user.isActive ? "active" : "disabled",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    department: user.department || "",
    notes: user.notes || "",
  }));
  return data;
}

function panel(title, content, className = "") {
  return `<section class="panel ${className}"><h2>${esc(title)}</h2>${content}</section>`;
}

function detailsList(entries) {
  return `<dl class="admin-detail-list">${entries.map(([label, value]) =>
    `<div><dt>${esc(label)}</dt><dd>${esc(value || "Chưa có thông tin")}</dd></div>`
  ).join("")}</dl>`;
}

function showDetails(title, entries, content = "") {
  const detail = dialog(title, `${detailsList(entries)}${content}`);
  detail.classList.add("admin-detail-dialog");
  return detail;
}

function userName(data, id) {
  const user = data.users.find((entry) => entry.id === id);
  return user ? `${user.displayName} · ${user.email}` : "Không có thông tin người gửi";
}

function suggestionRequester(data, suggestion) {
  return suggestion.source === "visitor"
    ? "Khách truy cập (ẩn danh)"
    : userName(data, suggestion.requesterId);
}

function pendingAdminSuggestions(suggestions) {
  return suggestions.filter((entry) => entry.status === "pending" && !entry.assigneeId);
}

function assetUrl(path) {
  const value = String(path || "");
  return /^https:\/\//i.test(value) ? value : `../${value.replace(/^(?:\.\.\/|\.\/)+/, "").replace(/^\/+/, "")}`;
}

function organName(data, id) {
  return data.organs.find((entry) => entry.id === id)?.nameVi || "Chưa gắn cơ quan";
}

function showReviewContentDetails(data, request, version, onSave = () => {}) {
  const ownerId = data.contentOwners.find((entry) => entry.contentId === request.contentId)?.ownerId;
  const resources = [...(version?.resources || []), ...(version?.svg ? [version.svg] : [])];
  const questions = (version?.questions || []).map((question, index) => {
    const correctChoice = question.options?.find((choice) => choice.id === question.correctOptionId);
    return `<li><strong>Câu ${index + 1}.</strong> ${esc(question.promptVi || question.prompt || question.question || "Chưa có nội dung")}
      ${question.options?.length ? `<ul>${question.options.map((choice) =>
        `<li>${esc(choice.id || "")}${choice.id ? ". " : ""}${esc(choice.label || choice)}</li>`
      ).join("")}</ul>` : ""}
      ${question.correctOptionId ? `<p>Đáp án đúng: ${esc(correctChoice?.label || question.correctOptionId)}</p>` : ""}
      ${question.explanationVi || question.explanation ? `<p>${esc(question.explanationVi || question.explanation)}</p>` : ""}</li>`
  }).join("");
  const cards = (version?.cards || []).map((card, index) =>
    `<li><strong>Thẻ ${index + 1}.</strong> ${esc(card.front || "Chưa có mặt trước")}<br>${esc(card.back || "Chưa có mặt sau")}</li>`
  ).join("");
  const annotations = (version?.annotations || []).map((annotation) =>
    `<li><strong>${esc(annotation.labelVi || organName(data, annotation.organId))}</strong>
      · ${esc(organName(data, annotation.organId))} · tọa độ ${esc(annotation.x)}, ${esc(annotation.y)}</li>`
  ).join("");
  const resourceList = resources.map((resource) =>
    `<li><strong>${esc(resource.title || resource.kind)}</strong> · ${esc(resource.kind || "Tài nguyên")}
      · ${esc(resource.author || "Chưa ghi tác giả")} · ${esc(resource.license || "Thiếu giấy phép")}
      <small>${esc(resource.url || resource.path || "Chưa có đường dẫn")}</small>
      ${resource.altText ? `<small>Mô tả thay thế: ${esc(resource.altText)}</small>` : ""}
      ${resource.sourceUrl ? ` · <a href="${esc(resource.sourceUrl)}" target="_blank" rel="noreferrer">Xem nguồn</a>` : ""}</li>`
  ).join("");
  const typeNames = { organ: "Bài cơ quan", visual: "Học liệu SVG", quiz: "Trắc nghiệm", flash: "Thẻ ghi nhớ" };
  const body = `<div class="admin-review-detail">
    ${detailsList([
      ["Loại mục", typeNames[request.contentType] || request.contentType],
      ["Người gửi", userName(data, request.submittedBy || ownerId)],
      ["Gửi lúc", date(request.createdAt)], ["Hệ cơ quan", data.systems.find((entry) => entry.id === version?.systemId)?.nameVi],
      ["Phạm vi", version?.visibility === "public" ? "Công khai" : version?.visibility === "class" ? "Theo lớp" : "Chưa xác định"],
      ["Trạng thái", ({ pending: "Đang chờ duyệt", published: "Đã duyệt và xuất bản", rejected: "Đã từ chối" })[request.status] || request.status],
      ["Ghi chú / phản hồi", request.reviewReason || version?.reviewReason || "Chưa có ghi chú xử lý"],
    ])}
    <section><h3>Nội dung gửi duyệt</h3>${detailsList([
      ["Tên học liệu", version?.title || request.contentId], ["Tên đề xuất", version?.proposedName],
      ["Mô tả", version?.summary], ["Vị trí", version?.location],
      ["Chức năng", version?.function], ["Giải phẫu", version?.anatomy],
      ["Cơ quan", version?.organId ? organName(data, version.organId) : ""],
    ])}</section>
    ${resourceList ? `<section><h3>Tài nguyên và nguồn</h3><ul class="admin-related-list">${resourceList}</ul></section>` : ""}
    ${questions ? `<section><h3>Nội dung câu hỏi</h3><ol class="admin-related-list">${questions}</ol></section>` : ""}
    ${cards ? `<section><h3>Nội dung thẻ ghi nhớ</h3><ol class="admin-related-list">${cards}</ol></section>` : ""}
    ${version?.svg?.url || version?.svg?.path ? `<section><h3>Xem trước sơ đồ</h3><img class="admin-review-svg" src="${esc(assetUrl(version.svg.url || version.svg.path))}" alt="${esc(version.svg.altText || version.title || "Sơ đồ học liệu")}"></section>` : ""}
    ${annotations ? `<section><h3>Chú thích sơ đồ</h3><ul class="admin-related-list">${annotations}</ul></section>` : ""}
    ${request.status === "pending" ? `<div class="actions"><button type="button" class="primary" data-review-approve="${esc(request.id)}">Duyệt và xuất bản</button>
      <button type="button" class="danger-outline" data-review-reject="${esc(request.id)}">Từ chối</button></div>` : ""}
  </div>`;
  const detail = dialog(`Chi tiết ${version?.title || "mục chờ duyệt"}`, body);
  detail.classList.add("admin-detail-dialog");
  detail.querySelector("[data-review-approve]")?.addEventListener("click", () => {
    detail.close();
    dialog("Duyệt và xuất bản", `<p>Xác nhận duyệt phiên bản học liệu này? Nội dung sẽ được cung cấp theo phạm vi đã khai báo.</p>`,
      async () => { await decideContent(request.id, true); return onSave; }, "Duyệt");
  });
  detail.querySelector("[data-review-reject]")?.addEventListener("click", () => {
    detail.close();
    reasonDialog("Từ chối học liệu", "Ghi rõ lý do để người gửi biết nội dung cần chỉnh sửa.", "Từ chối", async (reason) => {
      await decideContent(request.id, false, reason);
      return onSave;
    }, true);
  });
  return detail;
}

function showSuggestionDetails(data, suggestion, onSave = () => {}) {
  const statusNames = { pending: "Đang chờ xử lý", accepted: "Đã tiếp nhận", rejected: "Đã từ chối", fulfilled: "Đã hoàn tất" };
  const body = `${detailsList([
    ["Loại mục", suggestion.topicType === "system" ? "Đề xuất hệ cơ quan" : "Đề xuất cơ quan"],
    ["Tên đề xuất", suggestion.requestedName], ["Hệ cơ quan", data.systems.find((entry) => entry.id === suggestion.systemId)?.nameVi],
    ["Cơ quan liên quan", suggestion.organId ? organName(data, suggestion.organId) : ""],
    ["Loại học liệu cần", kindNames[suggestion.kind] || suggestion.kind],
    ["Người gửi", suggestionRequester(data, suggestion)], ["Gửi lúc", date(suggestion.createdAt)],
    ["Trạng thái", statusNames[suggestion.status] || suggestion.status],
    ["Người được giao", userName(data, suggestion.assigneeId)],
    ["Mã tra cứu", suggestion.trackingCode],
    ["Ghi chú của người gửi", suggestion.note],
    ["Lý do / phản hồi xử lý", suggestion.responseVi],
    ["Thời gian xử lý", date(suggestion.decidedAt || suggestion.fulfilledAt)],
  ])}${suggestion.status === "pending" ? `<div class="actions"><button type="button" class="primary" data-suggestion-accept="${esc(suggestion.id)}">Tiếp nhận đề xuất</button>
    <button type="button" class="danger-outline" data-suggestion-reject="${esc(suggestion.id)}">Từ chối</button></div>` : ""}`;
  const detail = dialog(`Chi tiết đề xuất · ${suggestion.requestedName}`, body);
  detail.classList.add("admin-detail-dialog");
  detail.querySelector("[data-suggestion-accept]")?.addEventListener("click", () => {
    detail.close();
    dialog("Tiếp nhận đề xuất", `<p>Đánh dấu <strong>${esc(suggestion.requestedName)}</strong> là đã tiếp nhận. Người gửi có thể tra cứu trạng thái bằng mã.</p>`,
      async () => { await decidePublicSuggestion(suggestion.id, "accept"); return onSave; }, "Tiếp nhận");
  });
  detail.querySelector("[data-suggestion-reject]")?.addEventListener("click", () => {
    detail.close();
    reasonDialog("Từ chối đề xuất", "Phản hồi này sẽ hiển thị khi người gửi tra cứu mã.", "Từ chối", async (reason) => {
      await decidePublicSuggestion(suggestion.id, "reject", reason);
      return onSave;
    }, true);
  });
  return detail;
}

function attachRetry(root, paint) {
  root.querySelector("[data-retry]")?.addEventListener("click", paint);
}

function errorPanel(root, error, paint) {
  root.innerHTML = `${heading("Không tải được dữ liệu", error.message || "Vui lòng thử lại.")}${button("Thử lại", "data-retry", "primary")}`;
  attachRetry(root, paint);
}

async function dashboard(root, _user, paint) {
  try {
    const data = await snapshot();
    const queue = await moderationQueue();
    const pendingModeration = data.moderationRequests.filter((entry) => entry.status === "pending").length;
    const pendingSuggestions = pendingAdminSuggestions(data.suggestions);
    const incompleteAssets = data.assets.filter((entry) => !entry.path || !entry.sourceUrl || !entry.author || !entry.license || !entry.altText).length;
    const cards = [
      ["Tài khoản", data.users.length, "admin-user-management"],
      ["Hệ cơ quan", data.systems.filter((entry) => !entry.archivedAt).length, "admin-body-system-config"],
      ["Tài nguyên thư viện", data.assets.length, "admin-model-library"],
      ["Cần duyệt", pendingModeration + pendingSuggestions, "admin-review-queue"],
      ["Metadata tài nguyên còn thiếu", incompleteAssets, "admin-model-library"],
    ].map(([label, count, route]) =>
      `<a class="panel statistic admin-statistic" href="${esc(route)}.html"><span>${esc(label)}</span><strong>${count}</strong><small>Mở khu vực liên quan →</small></a>`
    ).join("");
    const assets = data.assets.filter((entry) =>
      !entry.path || !entry.sourceUrl || !entry.author || !entry.license || !entry.altText);
    const pendingItems = [
      ...queue.map((request) => {
        const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
        const ownerId = data.contentOwners.find((entry) => entry.contentId === request.contentId)?.ownerId;
        return {
          id: request.id,
          title: version?.title || request.contentId,
          description: `Học liệu · ${userName(data, ownerId)} · ${date(request.createdAt)}`,
          open: () => showReviewContentDetails(data, request, version, async () => paint()),
        };
      }),
      ...pendingSuggestions.map((entry) => ({
        id: entry.id,
        title: entry.requestedName,
        description: `Đề xuất ${entry.topicType === "system" ? "hệ cơ quan" : "cơ quan"} · ${suggestionRequester(data, entry)} · ${date(entry.createdAt)}`,
        open: () => showSuggestionDetails(data, entry, async () => paint()),
      })),
    ];
    const recentActivities = [
      ...data.suggestions.filter((entry) => entry.status !== "pending").map((entry) => ({
        key: `suggestion:${entry.id}`,
        title: entry.requestedName,
        description: `${entry.responseVi || "Đã xử lý"} · ${date(entry.decidedAt || entry.updatedAt || entry.createdAt)}`,
        open: () => showSuggestionDetails(data, entry, async () => paint()),
        timestamp: entry.decidedAt || entry.updatedAt || entry.createdAt,
      })),
      ...data.moderationRequests.filter((entry) => entry.status !== "pending").map((request) => {
        const version = data.contentVersions.find((entry) => entry.id === request.versionId);
        const labels = { published: "Đã duyệt và xuất bản", rejected: "Đã từ chối" };
        return {
          key: `review:${request.id}`,
          title: version?.title || request.contentId,
          description: `${labels[request.status] || request.status} · ${date(request.decidedAt || request.updatedAt)}`,
          open: () => showReviewContentDetails(data, request, version),
          timestamp: request.decidedAt || request.updatedAt || request.createdAt,
        };
      }),
    ].sort((left, right) => new Date(right.timestamp) - new Date(left.timestamp)).slice(0, 5);
    root.innerHTML = heading("Bảng điều khiển quản trị", "Theo dõi tài khoản, danh mục và nội dung đang chờ xử lý.") +
      `<div class="grid admin-statistics">${cards}</div>` +
      panel("Tác vụ cần chú ý", pendingItems.length ? pendingItems.map((item) =>
        `<div class="record admin-dashboard-record"><div><strong>${esc(item.title)}</strong><small>${esc(item.description)}</small></div><button type="button" data-open-task="${esc(item.id)}">Xem chi tiết</button></div>`
      ).join("") : empty("Không có mục nào cần xử lý.")) +
      panel("Hoạt động gần đây", recentActivities.length ? recentActivities.map((entry) =>
        `<div class="record admin-dashboard-record"><div><strong>${esc(entry.title)}</strong><small>${esc(entry.description)}</small></div><button type="button" data-open-activity="${esc(entry.key)}">Xem chi tiết</button></div>`
      ).join("") : empty("Chưa có hoạt động xử lý gần đây.")) +
      panel("Metadata tài nguyên", assets.length ? assets.map((asset) =>
        `<div class="record admin-dashboard-record"><div><strong>${esc(asset.title || asset.id)}</strong><small>${esc(kindNames[asset.kind] || asset.kind)} · thiếu nguồn hoặc mô tả</small></div><button type="button" data-open-asset="${esc(asset.id)}">Xem chi tiết</button></div>`
      ).join("") : empty("Thư viện không có tài nguyên thiếu metadata.")) +
      panel('Độ phủ học liệu theo hệ', coverageTable(data) +
        link('admin-model-library', 'Xem tài nguyên chờ xác nhận', { rights: 'pending' })) +
      `<div class="actions">${link("admin-body-system-config", "Cấu hình hệ cơ quan", undefined, "primary")}
        ${link("admin-system-settings", "Cấu hình công khai")}</div>`;
    root.querySelectorAll("[data-open-task]").forEach((control) => {
      const item = pendingItems.find((entry) => entry.id === control.dataset.openTask);
      control.onclick = () => item?.open();
    });
    root.querySelectorAll("[data-open-activity]").forEach((control) => {
      const entry = recentActivities.find((item) => item.key === control.dataset.openActivity);
      control.onclick = () => entry?.open();
    });
    root.querySelectorAll("[data-open-asset]").forEach((control) => {
      const asset = assets.find((entry) => entry.id === control.dataset.openAsset);
      control.onclick = () => asset && showAssetDetails(data, asset);
    });
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

function userDialog(user, onSave) {
  const isNew = !user;
  const body = `<div class="stack">${field("Họ và tên", "name", user?.displayName || "", "text", "required minlength=\"2\" maxlength=\"100\"")}
    ${field("Email", "email", user?.email || "", "email", `required maxlength="160" ${isNew ? "" : "readonly"}`)}
    ${select("Vai trò", "role", `<option value="student"${user?.role === "student" || !user ? " selected" : ""}>Sinh viên</option>
      <option value="teacher"${user?.role === "teacher" ? " selected" : ""}>Giảng viên</option>`, "required")}
    ${isNew ? field("Mật khẩu khởi tạo", "password", "", "password", "required minlength=\"8\" autocomplete=\"new-password\"")
      : `<label class="check"><input type="checkbox" name="isActive"${user.status === "active" ? " checked" : ""}> Tài khoản đang hoạt động</label>`}</div>`;
  dialog(isNew ? "Thêm tài khoản" : "Cập nhật tài khoản", body, async (form) => {
    const values = Object.fromEntries(new FormData(form));
    if (isNew) await createManagedUser(values);
    else await updateManagedUser(user.id, { ...values, isActive: form.elements.namedItem("isActive").checked });
    return onSave;
  }, "Lưu tài khoản");
}

async function userManagement(root, _user, paint) {
  try {
    let data = await snapshot();
    root.innerHTML = heading("Quản lý người dùng", "Tạo tài khoản sinh viên/giảng viên, phân quyền và quản lý trạng thái.",
      button("Thêm tài khoản", "data-add-user", "primary")) +
      (data.invalidUserRecords ? `<p class="notice" role="status">Đã bỏ qua ${data.invalidUserRecords} bản ghi tài khoản sai cấu trúc. Hãy kiểm tra dữ liệu nguồn trước khi chỉnh sửa.</p>` : "") +
      `<section class="panel"><div class="filters">
        <label>Tìm tên hoặc email<input type="search" data-user-search placeholder="Nhập từ khóa"></label>
        <label>Vai trò<select data-user-role><option value="">Tất cả vai trò</option>
          <option value="student">Sinh viên</option><option value="teacher">Giảng viên</option><option value="admin">Quản trị viên</option></select></label>
        <label>Trạng thái<select data-user-status><option value="">Tất cả</option><option value="active">Đang hoạt động</option><option value="disabled">Đã vô hiệu hóa</option></select></label>
      </div><div data-user-results></div></section>`;
    const results = root.querySelector("[data-user-results]");
    const refresh = async () => {
      data = await snapshot();
      render();
    };
    const render = () => {
      const query = root.querySelector("[data-user-search]").value.trim().toLocaleLowerCase("vi");
      const role = root.querySelector("[data-user-role]").value;
      const status = root.querySelector("[data-user-status]").value;
      const users = data.users.filter((entry) =>
        (!query || `${entry.displayName} ${entry.email}`.toLocaleLowerCase("vi").includes(query)) &&
        (!role || entry.role === role) && (!status || entry.status === status));
      results.innerHTML = users.length ? users.map((entry) => {
        const assignedClasses = (data.classes || []).filter((item) => item.teacherId === entry.id && item.status === "open");
        const protectedAccount = entry.role === "admin";
        return `<div class="record admin-user-row">
          <div class="record-field"><strong>${esc(entry.displayName)}</strong><small>${esc(entry.email)}</small></div>
          ${badge(roleNames[entry.role], entry.role === "admin" ? "violet" : "")}
          ${badge(statusNames[entry.status], entry.status === "active" ? "good" : "bad")}
          <small>${assignedClasses.length ? `${assignedClasses.length} lớp đang phụ trách` : ""}</small>
          <div class="actions"><button type="button" data-view-user="${esc(entry.id)}">Xem chi tiết</button>${protectedAccount ? badge("Mẫu · chỉ đọc") :
            `<button type="button" data-edit-user="${esc(entry.id)}">Sửa</button>
             <button type="button" class="${entry.status === "active" ? "danger-outline" : ""}" data-toggle-user="${esc(entry.id)}">${entry.status === "active" ? "Vô hiệu hóa" : "Kích hoạt lại"}</button>`}</div>
        </div>`;
      }).join("") : empty("Không có tài khoản phù hợp. Hãy thử xóa bộ lọc.");
      results.querySelectorAll("[data-view-user]").forEach((control) => control.onclick = () => {
        const entry = users.find((item) => item.id === control.dataset.viewUser);
        const protectedAccount = entry.role === "admin";
        const assignedClasses = (data.classes || []).filter((item) => item.teacherId === entry.id && item.status === "open");
        const access = entry.role === "admin" ? "Toàn quyền quản trị tài khoản, danh mục, thư viện, duyệt nội dung và cấu hình công khai."
          : entry.role === "teacher" ? "Quản lý học liệu và lớp do tài khoản phụ trách; không truy cập dữ liệu ngoài phạm vi được giao."
            : "Học liệu đã xuất bản và dữ liệu học tập của chính tài khoản.";
        const notes = [entry.notes, entry.role === "admin" ? "Tài khoản quản trị mẫu chỉ đọc; không thể sửa hoặc vô hiệu hóa." : ""]
          .filter(Boolean).join(" ");
        const detail = showDetails("Chi tiết tài khoản", [
          ["Họ và tên", entry.displayName], ["Email", entry.email], ["Vai trò", roleNames[entry.role]],
          ["Trạng thái", statusNames[entry.status]], ["Quyền truy cập", access],
          ["Lớp đang phụ trách", assignedClasses.map((item) => item.name).join(", ") || "Không có"],
          ["Thông tin bổ sung", entry.department], ["Ngày tạo", date(entry.createdAt)],
          ["Cập nhật gần nhất", date(entry.updatedAt)], ["Ghi chú", notes],
        ], !protectedAccount ? `<div class="actions"><button type="button" data-detail-edit-user="${esc(entry.id)}">Sửa tài khoản</button>
          <button type="button" class="${entry.status === "active" ? "danger-outline" : ""}" data-detail-toggle-user="${esc(entry.id)}">${entry.status === "active" ? "Vô hiệu hóa" : "Kích hoạt lại"}</button></div>` : "");
        detail.querySelector("[data-detail-edit-user]")?.addEventListener("click", () => {
          detail.close();
          userDialog(entry, refresh);
        });
        detail.querySelector("[data-detail-toggle-user]")?.addEventListener("click", () => {
          detail.close();
          toggleUser(entry, refresh);
        });
      });
      results.querySelectorAll("[data-edit-user]").forEach((control) => control.onclick = () => {
        userDialog(users.find((entry) => entry.id === control.dataset.editUser), refresh);
      });
      results.querySelectorAll("[data-toggle-user]").forEach((control) => control.onclick = () => {
        const entry = users.find((item) => item.id === control.dataset.toggleUser);
        toggleUser(entry, refresh);
      });
    };
    root.querySelector("[data-user-search]").addEventListener("input", render);
    root.querySelector("[data-user-role]").addEventListener("change", render);
    root.querySelector("[data-user-status]").addEventListener("change", render);
    root.querySelector("[data-add-user]").onclick = () => userDialog(null, refresh);
    render();
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

function toggleUser(entry, onSave) {
  const enable = entry.status !== "active";
  dialog(enable ? "Kích hoạt tài khoản" : "Vô hiệu hóa tài khoản",
    `<p>${enable ? "Cho phép" : "Ngăn"} <strong>${esc(entry.email)}</strong> đăng nhập. Dữ liệu nghiệp vụ được giữ nguyên.</p>`,
    async () => {
      await updateManagedUser(entry.id, { name: entry.displayName, role: entry.role, isActive: enable });
      return onSave;
    }, enable ? "Kích hoạt" : "Vô hiệu hóa", !enable);
}

function systemOrgans(data, systemId) {
  return data.organs.filter((organ) => (organ.systemIds || [organ.systemId]).includes(systemId));
}

function organResources(data, organ) {
  const resources = data.assets.filter((asset) => asset.organId === organ.id);
  data.publishedContent.filter((entry) => entry.organId === organ.id).forEach((entry) => {
    const version = data.contentVersions.find((candidate) => candidate.id === entry.publishedVersionId);
    (version?.resources || []).forEach((resource) => {
      const asset = data.assets.find((candidate) => candidate.id === resource.assetId);
      resources.push({
        ...asset,
        ...resource,
        id: asset?.id || resource.assetId || resource.id,
        title: resource.title || asset?.title,
        kind: resource.kind || asset?.kind,
        path: resource.url || resource.path || asset?.path,
        status: asset?.status || resource.visibility,
      });
    });
  });
  return [...new Map(resources.map((resource, index) => [
    resource.id || resource.path || `${resource.title || "resource"}-${index}`,
    resource,
  ])).values()];
}

function organDescription(data, organ) {
  const version = data.publishedContent
    .filter((entry) => entry.organId === organ.id)
    .map((entry) => data.contentVersions.find((candidate) => candidate.id === entry.publishedVersionId))
    .find(Boolean);
  return organ.descriptionVi || [
    organ.functionVi || version?.function,
    organ.locationVi || version?.location,
  ].filter(Boolean).join(" ") || "";
}

function resourceStatus(resource) {
  if (resource.status === "archived") return badge("Đã lưu trữ", "muted");
  const labels = [];
  if (resource.status === "ready") labels.push("Sẵn sàng");
  if (resource.visibility === "public") labels.push("Công khai");
  if (resource.visibility === "class") labels.push("Theo lớp");
  return badge(labels.join(" · ") || "Đang dùng", "good");
}

function systemDescription(system, organs, subdivisions) {
  if (system.summary?.trim()) return { text: system.summary.trim(), derived: false };
  const topics = subdivisions.filter((entry) => !entry.archivedAt).map((entry) => entry.nameVi);
  if (topics.length) {
    return { text: `Danh mục ${system.nameVi} hiện được tổ chức theo ${topics.join(", ")}.`, derived: true };
  }
  if (organs.length) {
    return { text: `Danh mục hiện có ${organs.length} cơ quan thuộc ${system.nameVi}.`, derived: true };
  }
  return { text: "Hệ chưa có mô tả, đề mục hoặc cơ quan. Có thể bổ sung ngay trong phần chỉnh sửa.", derived: true };
}

function organEditRow(organ, subdivisions, systemId, isNew = false, descriptionPlaceholder = "") {
  const memberships = (organ.memberships || []).filter((entry) => entry.systemId === systemId);
  const topics = memberships.map((entry) => subdivisions.find((subdivision) => subdivision.id === entry.subdivisionId)?.nameVi)
    .filter(Boolean);
  const activeSubdivisions = subdivisions.filter((entry) => !entry.archivedAt);
  return `<article class="admin-organ-edit-row${isNew ? " is-new" : ""}" data-organ-edit-row
      data-organ-id="${esc(organ.id || "")}" data-archived="${organ.archivedAt ? "true" : "false"}">
    <div class="admin-organ-edit-heading">
      <label class="check"><input type="checkbox" data-organ-included checked${organ.archivedAt ? " disabled" : ""}>
        ${isNew ? "Thêm vào hệ này" : organ.archivedAt ? "Đã lưu trữ · giữ liên kết" : "Thuộc hệ này"}</label>
      <button type="button" class="danger-outline" data-organ-remove${organ.archivedAt ? " disabled" : ""}>
        ${organ.archivedAt ? "Đã lưu trữ" : "Bỏ khỏi hệ"}</button>
    </div>
    <div class="admin-organ-edit-fields">
      <label>Tên cơ quan (tiếng Việt)<input type="text" data-organ-field="nameVi" value="${esc(organ.nameVi || "")}" data-required maxlength="120"></label>
      <label>Tên tiếng Anh<input type="text" data-organ-field="nameEn" value="${esc(organ.nameEn || "")}" maxlength="120"></label>
      <label class="admin-organ-description">Mô tả ngắn<textarea data-organ-field="descriptionVi" rows="2" maxlength="500"
        placeholder="${esc(descriptionPlaceholder ? `Gợi ý từ học liệu: ${descriptionPlaceholder}` : "")}">${esc(organ.descriptionVi || "")}</textarea></label>
      ${isNew ? select("Đề mục (không bắt buộc)", "newOrganSubdivision",
        `<option value="">Chưa gắn đề mục</option>${options(activeSubdivisions, "")}`) :
        `<p class="admin-organ-topics"><strong>Đề mục:</strong> ${topics.length ? topics.map(esc).join(", ") : "Chưa gắn đề mục"}</p>`}
    </div>
    ${organ.archivedAt ? `<p class="admin-organ-note">Liên kết được giữ nguyên. Khôi phục cơ quan trước khi chỉnh sửa.</p>` : ""}
  </article>`;
}

function syncOrganEditRow(row) {
  const included = row.querySelector("[data-organ-included]").checked;
  const archived = row.dataset.archived === "true";
  row.classList.toggle("is-excluded", !included);
  row.querySelectorAll("[data-organ-field], [name=\"newOrganSubdivision\"]").forEach((control) => {
    control.disabled = !included || archived;
    if (control.hasAttribute("data-required")) control.required = included;
  });
  const remove = row.querySelector("[data-organ-remove]");
  if (!archived) {
    remove.textContent = included ? "Bỏ khỏi hệ" : "Giữ trong hệ";
  }
}

function bindOrganEditRows(container) {
  const rows = container.matches("[data-organ-edit-row]")
    ? [container] : container.querySelectorAll("[data-organ-edit-row]");
  rows.forEach((row) => {
    row.querySelector("[data-organ-included]").addEventListener("change", () => syncOrganEditRow(row));
    row.querySelector("[data-organ-remove]").addEventListener("click", () => {
      const checkbox = row.querySelector("[data-organ-included]");
      if (!checkbox.disabled) {
        checkbox.checked = !checkbox.checked;
        syncOrganEditRow(row);
      }
    });
    syncOrganEditRow(row);
  });
}

function systemDialog(system, data, onSave) {
  const organs = system ? systemOrgans(data, system.id) : [];
  const subdivisions = system ? data.subdivisions.filter((entry) => entry.systemId === system.id) : [];
  const summary = system ? systemDescription(system, organs, subdivisions) : null;
  const body = `<div class="stack">${field("Tên hệ (tiếng Việt)", "nameVi", system?.nameVi || "", "text", "required minlength=\"2\"")}
    ${field("Tên tiếng Anh", "nameEn", system?.nameEn || "", "text", "required")}
    ${field("Thứ tự", "order", system?.order || 1, "number", "required min=\"1\" step=\"1\"")}
    ${textarea("Mô tả", "summary", system?.summary || "", "rows=\"3\" maxlength=\"500\"")}
    ${summary ? `<small class="admin-system-summary-hint">${summary.derived ? "Tóm tắt từ danh mục hiện tại: " : ""}${esc(summary.text)}</small>` : ""}
    <label class="check"><input type="checkbox" name="isPublic"${system?.isPublic !== false ? " checked" : ""}> Hiển thị trong danh mục công khai</label>
    <section class="admin-organ-editor"><div class="section-heading"><div><h3>Các cơ quan thuộc hệ</h3>
      <p>Ẩn cơ quan chỉ gỡ liên kết với hệ này; không xóa cơ quan hoặc tài nguyên dùng chung.</p></div>
      <button type="button" data-add-organ>Thêm cơ quan</button></div>
      <div class="admin-organ-edit-list" data-system-organ-list>${organs.map((organ) =>
        organEditRow(organ, subdivisions, system.id, false, organDescription(data, organ))).join("") ||
        empty("Chưa có cơ quan thuộc hệ. Thêm cơ quan để bắt đầu danh mục.")}</div>
    </section></div>`;
  const modal = dialog(system ? "Sửa hệ cơ quan" : "Thêm hệ cơ quan", body, async (form) => {
    const values = Object.fromEntries(new FormData(form));
    values.isPublic = form.elements.namedItem("isPublic").checked;
    values.organs = Array.from(form.querySelectorAll("[data-organ-edit-row]"), (row) => ({
      id: row.dataset.organId,
      included: row.querySelector("[data-organ-included]").checked,
      nameVi: row.querySelector('[data-organ-field="nameVi"]').value,
      nameEn: row.querySelector('[data-organ-field="nameEn"]').value,
      descriptionVi: row.querySelector('[data-organ-field="descriptionVi"]').value,
      subdivisionId: row.querySelector('[name="newOrganSubdivision"]')?.value || "",
    }));
    await saveBodySystem(values, system?.id);
    return async () => {
      await onSave();
      feedback("Đã lưu hệ cơ quan.");
    };
  }, "Lưu hệ");
  modal.classList.add("admin-detail-dialog", "admin-scroll-dialog");
  const organList = modal.querySelector("[data-system-organ-list]");
  bindOrganEditRows(organList);
  modal.querySelector("[data-add-organ]").addEventListener("click", () => {
    const emptyState = organList.querySelector(".empty");
    if (emptyState) emptyState.remove();
    organList.insertAdjacentHTML("beforeend", organEditRow({}, subdivisions, system?.id || "", true));
    const row = organList.lastElementChild;
    bindOrganEditRows(row);
    row.querySelector('[data-organ-field="nameVi"]').focus();
  });
  return modal;
}

function subdivisionDialog(systems, subdivision, defaultSystemId, onSave) {
  const body = `<div class="stack">${select("Hệ cơ quan", "systemId", options(systems, subdivision?.systemId || defaultSystemId), "required")}
    ${field("Tên đề mục", "nameVi", subdivision?.nameVi || "", "text", "required minlength=\"2\"")}</div>`;
  dialog(subdivision ? "Sửa đề mục" : "Thêm đề mục", body, async (form) => {
    await saveSubdivision(Object.fromEntries(new FormData(form)), subdivision?.id);
    return async () => {
      await onSave();
      feedback("Đã lưu đề mục.");
    };
  }, "Lưu đề mục");
}

async function bodySystemConfig(root, _user, paint) {
  try {
    const data = await snapshot();
    root.innerHTML = heading("Cấu hình hệ cơ quan", "Quản lý danh mục, tên hiển thị, thứ tự và đề mục.",
      button("Thêm hệ", "data-add-system", "primary")) +
      panel('Độ phủ học liệu theo hệ', coverageTable(data)) +
      `<section class="panel"><div class="section-heading"><h2>Danh mục hệ cơ quan</h2><p>${data.systems.filter((entry) => !entry.archivedAt).length} hệ đang hoạt động</p></div>
      <div data-system-list></div></section><section class="panel"><div class="section-heading"><h2>Đề mục</h2>
        <button type="button" data-add-subdivision>Thêm đề mục</button></div><div data-subdivision-list></div></section>`;
    const systemList = root.querySelector("[data-system-list]");
    systemList.innerHTML = data.systems.length ? data.systems.sort((a, b) => a.order - b.order).map((system) => {
      const subdivisions = data.subdivisions.filter((entry) => entry.systemId === system.id && !entry.archivedAt);
      const organs = systemOrgans(data, system.id);
      const linkedAssets = [...new Map(organs.flatMap((organ) => organResources(data, organ))
        .map((asset) => [asset.id || asset.path || asset.title, asset])).values()];
      return `<article class="admin-config-item">
        <div><strong>${esc(system.nameVi)}</strong><small>${esc(system.nameEn)} · thứ tự ${system.order} · ${organs.length} cơ quan · ${subdivisions.length} đề mục · ${linkedAssets.length} tài nguyên</small></div>
        ${badge(system.archivedAt ? "Đã lưu trữ" : system.isPublic === false ? "Ẩn công khai" : "Đang công khai", system.archivedAt ? "muted" : system.isPublic === false ? "warn" : "good")}
        <div class="actions"><button type="button" data-view-system="${esc(system.id)}">Xem chi tiết</button>
          <button type="button" data-edit-system="${esc(system.id)}">${system.archivedAt ? "Khôi phục / sửa" : "Sửa"}</button>
          ${!system.archivedAt ? `<button type="button" class="danger-outline" data-archive-system="${esc(system.id)}">Lưu trữ</button>` : ""}</div>
      </article>`;
    }).join("") : empty("Chưa có hệ cơ quan.");
    root.querySelector("[data-subdivision-list]").innerHTML = data.subdivisions.length ? data.subdivisions.map((entry) =>
      `<div class="record"><div><strong>${esc(entry.nameVi)}</strong><small>${esc(data.systems.find((system) => system.id === entry.systemId)?.nameVi || "")}</small></div>
        ${entry.archivedAt ? badge("Đã lưu trữ", "muted") : ""}
        <div class="actions">${entry.archivedAt
          ? `<button type="button" data-restore-subdivision="${esc(entry.id)}">Kích hoạt lại</button>`
          : `<button type="button" data-edit-subdivision="${esc(entry.id)}">Sửa</button>
             <button type="button" class="danger-outline" data-archive-subdivision="${esc(entry.id)}">Lưu trữ</button>`}</div></div>`
    ).join("") : empty("Chưa có đề mục.");
    root.querySelector("[data-add-system]").onclick = () => systemDialog(null, data, async () => paint());
    root.querySelectorAll("[data-view-system]").forEach((control) => control.onclick = () => {
      const system = data.systems.find((entry) => entry.id === control.dataset.viewSystem);
      const organs = systemOrgans(data, system.id);
      const subdivisions = data.subdivisions.filter((entry) => entry.systemId === system.id);
      const resourcesByOrgan = new Map(organs.map((organ) => [organ.id, organResources(data, organ)]));
      const relatedResources = [...new Map([...resourcesByOrgan.values()].flat()
        .map((resource, index) => [resource.id || resource.path || `${resource.title || "resource"}-${index}`, resource])).values()];
      const description = systemDescription(system, organs, subdivisions);
      const visibility = system.archivedAt ? "Đã lưu trữ"
        : system.isPublic === false ? "Đang ẩn công khai" : "Đang công khai";
      const topicCards = subdivisions.length ? `<div class="admin-system-topic-list">${subdivisions.map((subdivision) => {
        const topicOrgans = organs.filter((organ) =>
          (organ.memberships || []).some((membership) => membership.systemId === system.id &&
            membership.subdivisionId === subdivision.id));
        return `<article class="admin-system-topic-card"><div><strong>${esc(subdivision.nameVi)}</strong>
          ${subdivision.nameEn ? `<small>${esc(subdivision.nameEn)}</small>` : ""}</div>
          <span>${topicOrgans.length} cơ quan</span>${subdivision.archivedAt ? badge("Đã lưu trữ", "muted") : ""}</article>`;
      }).join("")}</div>` : empty("Hệ chưa có đề mục. Có thể thêm trong phần chỉnh sửa hệ.");
      const organCards = organs.length ? `<div class="admin-system-organ-grid">${organs.map((organ) => {
        const resources = resourcesByOrgan.get(organ.id) || [];
        const topicNames = (organ.memberships || []).filter((entry) => entry.systemId === system.id)
          .map((entry) => subdivisions.find((subdivision) => subdivision.id === entry.subdivisionId)?.nameVi)
          .filter(Boolean);
        const descriptionText = organDescription(data, organ);
        const resourceList = resources.length ? `<ul class="admin-organ-resource-list">${resources.map((resource) =>
          `<li><div><strong>${esc(resource.title || resource.kind || "Tài nguyên")}</strong>
            <small>${esc(kindNames[resource.kind] || resource.kind || "Tài nguyên")}
              ${resource.license ? ` · ${esc(resource.license)}` : ""}
              ${resource.author ? ` · ${esc(resource.author)}` : ""}</small>
            ${resource.path ? `<a href="${esc(assetUrl(resource.path))}" target="_blank" rel="noreferrer">Mở tệp hoặc mô hình</a>` : ""}
          </div>${resourceStatus(resource)}</li>`
        ).join("")}</ul>` : "";
        return `<article class="admin-system-organ-card">
          <header><div><h4>${esc(organ.nameVi)}</h4>${organ.nameEn ? `<small>${esc(organ.nameEn)}</small>` : ""}</div>
            ${badge(organ.archivedAt ? "Đã lưu trữ" : "Thuộc hệ", organ.archivedAt ? "muted" : "good")}</header>
          <p>${esc(descriptionText || (topicNames.length ? `Thuộc đề mục ${topicNames.join(", ")}.` : "Chưa có mô tả ngắn."))}</p>
          ${topicNames.length ? `<div class="admin-system-tags">${topicNames.map((name) => `<span>${esc(name)}</span>`).join("")}</div>` : ""}
          <section><h5>Tài nguyên liên quan <span>${resources.length}</span></h5>${resourceList}</section>
        </article>`;
      }).join("")}</div>` : empty("Chưa có cơ quan thuộc hệ. Thêm cơ quan trong phần chỉnh sửa.");
      const body = `<div class="admin-system-detail">
        <section class="admin-system-intro"><div><span class="admin-system-eyebrow">${description.derived ? "Tóm tắt từ danh mục" : "Mô tả hệ"}</span>
          <h3>${esc(system.nameVi)}${system.nameEn ? ` <small>${esc(system.nameEn)}</small>` : ""}</h3>
          <p>${esc(description.text)}</p></div>
          ${badge(visibility, system.archivedAt ? "muted" : system.isPublic === false ? "warn" : "good")}
        </section>
        <div class="admin-system-metrics">
          <div><strong>${organs.length}</strong><span>Cơ quan</span></div>
          <div><strong>${subdivisions.filter((entry) => !entry.archivedAt).length}</strong><span>Đề mục đang dùng</span></div>
          <div><strong>${relatedResources.length}</strong><span>Tài nguyên liên quan</span></div>
          <div><strong>${system.order}</strong><span>Thứ tự hiển thị</span></div>
        </div>
        <p class="admin-system-updated">Cập nhật gần nhất: ${esc(date(system.updatedAt || system.createdAt) || "Chưa ghi nhận")}</p>
        <section class="admin-system-section"><h3>Đề mục và chủ đề</h3>${topicCards}</section>
        <section class="admin-system-section"><h3>Cơ quan thuộc hệ</h3>${organCards}</section>
        <div class="actions"><button type="button" data-detail-edit-system="${esc(system.id)}">Chỉnh sửa hệ</button></div>
      </div>`;
      const detail = dialog(`Chi tiết ${system.nameVi}`, body);
      detail.classList.add("admin-detail-dialog", "admin-scroll-dialog");
      detail.querySelector("[data-detail-edit-system]")?.addEventListener("click", () => {
        detail.close();
        systemDialog(system, data, async () => paint());
      });
    });
    root.querySelectorAll("[data-edit-system]").forEach((control) => control.onclick = () =>
      systemDialog(data.systems.find((entry) => entry.id === control.dataset.editSystem), data, async () => paint()));
    root.querySelectorAll("[data-archive-system]").forEach((control) => control.onclick = () => {
      const system = data.systems.find((entry) => entry.id === control.dataset.archiveSystem);
      dialog("Lưu trữ hệ cơ quan", `<p>Lưu trữ <strong>${esc(system.nameVi)}</strong>. Nếu còn dữ liệu phụ thuộc, hệ thống sẽ từ chối và giữ nguyên dữ liệu.</p>`,
        async () => { await archiveBodySystem(system.id); return () => paint(); }, "Lưu trữ", true);
    });
    root.querySelector("[data-add-subdivision]").onclick = () =>
      subdivisionDialog(data.systems.filter((entry) => !entry.archivedAt), null, data.systems[0]?.id, async () => paint());
    root.querySelectorAll("[data-edit-subdivision]").forEach((control) => control.onclick = () =>
      subdivisionDialog(data.systems.filter((entry) => !entry.archivedAt),
        data.subdivisions.find((entry) => entry.id === control.dataset.editSubdivision), "", async () => paint()));
    root.querySelectorAll("[data-archive-subdivision]").forEach((control) => control.onclick = () => {
      const entry = data.subdivisions.find((item) => item.id === control.dataset.archiveSubdivision);
      dialog("Lưu trữ đề mục", `<p>Lưu trữ <strong>${esc(entry.nameVi)}</strong>. Thao tác bị chặn nếu cơ quan còn tham chiếu đề mục.</p>`,
        async () => { await archiveSubdivision(entry.id); return () => paint(); }, "Lưu trữ", true);
    });
    root.querySelectorAll("[data-restore-subdivision]").forEach((control) => control.onclick = () => {
      const entry = data.subdivisions.find((item) => item.id === control.dataset.restoreSubdivision);
      dialog("Kích hoạt lại đề mục", `<p>Kích hoạt lại <strong>${esc(entry.nameVi)}</strong> trong hệ cơ quan hiện tại?</p>`,
        async () => { await saveSubdivision(entry, entry.id); return () => paint(); }, "Kích hoạt");
    });
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

function assetDialog(data, asset, onSave) {
  const body = `<div class="stack">${select("Loại tài nguyên", "kind", Object.entries(kindNames)
    .map(([value, name]) => `<option value="${value}"${asset?.kind === value ? " selected" : ""}>${esc(name)}</option>`).join(""), "required")}
    ${field("Tên tài nguyên", "title", asset?.title || "", "text", "required maxlength=\"140\"")}
    ${field("Đường dẫn tệp hoặc URL HTTPS", "path", asset?.path || "", "text", "required")}
    ${select("Cơ quan liên kết (không bắt buộc)", "organId", `<option value="">Chưa gắn cơ quan</option>${options(data.organs.filter((entry) => !entry.archivedAt), asset?.organId || "")}`)}
    ${field("URL nguồn HTTPS", "sourceUrl", asset?.sourceUrl || "", "url", "required")}
    ${field("Tác giả/đơn vị tạo", "author", asset?.author || "", "text", "required")}
    ${field("Điều kiện giấy phép", "license", asset?.license || "", "text", "required")}
    ${field("URL giấy phép HTTPS (nếu có)", "licenseUrl", asset?.licenseUrl || "", "url")}
    ${field("Ảnh áp phích (tệp hoặc URL HTTPS)", "poster", asset?.poster || "")}
    ${textarea("Ghi chú xử lý nguồn", "changes", asset?.changes || "", "rows=\"2\" maxlength=\"1000\"")}
    ${field("Tên mesh (nếu là mô hình)", "meshName", asset?.meshName || "")}
    ${textarea("Mô tả thay thế", "altText", asset?.altText || "", "required rows=\"2\"")}
    <label>Tình trạng xác nhận nguồn và giấy phép<select name="rightsStatus"><option value="pending">Chờ xác nhận</option>
      <option value="confirmed"${asset?.rightsStatus === 'confirmed' ? ' selected' : ''}>Đã xác nhận</option></select></label>
    <label class="check"><input type="checkbox" name="publicUseAllowed"${asset?.publicUseAllowed ? " checked" : ""}> Được phép dùng công khai</label>
    ${asset ? `<label>Trạng thái<select name="status"><option value="ready"${asset.status === "ready" ? " selected" : ""}>Sẵn sàng</option><option value="archived"${asset.status === "archived" ? " selected" : ""}>Đã lưu trữ</option></select></label>` : ""}</div>`;
  dialog(asset ? "Cập nhật tài nguyên" : "Đăng ký tài nguyên", body, async (form) => {
    const values = Object.fromEntries(new FormData(form));
    values.publicUseAllowed = form.elements.namedItem("publicUseAllowed").checked;
    await saveLibraryAsset(values, asset?.id);
    return async () => {
      await onSave();
      feedback("Đã lưu tài nguyên học liệu.");
    };
  }, "Lưu tài nguyên");
}

function assetPreview(asset) {
  const url = assetUrl(asset.path);
  if (asset.kind === "image" || asset.kind === "svg") {
    return `<figure class="admin-asset-preview"><img src="${esc(url)}" alt="${esc(asset.altText || "")}" loading="lazy">
      <figcaption>${esc(asset.kind === "svg" ? "Xem trước sơ đồ SVG" : "Xem trước hình ảnh")}</figcaption></figure>`;
  }
  if (asset.kind === "model" || asset.kind === "animation") {
    return `<div class="admin-asset-preview"><div class="admin-model-stage" data-model-preview>
      <p role="status">Đang tải mô hình 3D…</p></div><div data-model-controls></div>
      <p class="media-credit">Kéo để xoay, cuộn để phóng to. <a href="${esc(url)}" target="_blank" rel="noreferrer">Mở tệp GLB</a></p></div>`;
  }
  if (asset.kind === "video") {
    return `<figure class="admin-asset-preview"><video controls preload="metadata"${asset.poster ? ` poster="${esc(assetUrl(asset.poster))}"` : ""} src="${esc(url)}">Trình duyệt không hỗ trợ phát video.</video>
      <figcaption>Xem trước video</figcaption></figure>`;
  }
  return `<div class="admin-document-preview"><span aria-hidden="true">${asset.kind === "pdf" ? "PDF" : "TÀI LIỆU"}</span>
    <div><strong>${esc(asset.title)}</strong><small>${esc(asset.altText || "Tài liệu đính kèm")}</small>
      <a href="${esc(url)}" target="_blank" rel="noreferrer">Mở tài liệu trong thẻ mới</a></div></div>`;
}

function showAssetDetails(data, asset, onChange = () => {}) {
  const organ = asset.organId ? organName(data, asset.organId) : "Chưa gắn cơ quan";
  const detail = dialog(`Chi tiết ${asset.title || "tài nguyên"}`,
    `<div class="admin-detail-layout">${assetPreview(asset)}${detailsList([
      ["Loại tài nguyên", kindNames[asset.kind] || asset.kind], ["Tác giả / đơn vị", asset.author],
      ["Nguồn", asset.sourceUrl], ["Giấy phép", asset.license], ["URL giấy phép", asset.licenseUrl],
      ["Đường dẫn / tệp", asset.path], ["Ảnh áp phích", asset.poster], ["Ghi chú xử lý", asset.changes],
      ["Mô tả thay thế", asset.altText], ["Trạng thái", asset.status === "ready" ? "Sẵn sàng" : "Đã lưu trữ"],
      ["Quyền sử dụng công khai", asset.publicUseAllowed ? "Được phép" : "Không được phép"],
      ["Cơ quan liên kết", organ], ["Tên mesh", asset.meshName],
      ["Ngày tạo", date(asset.createdAt)], ["Cập nhật gần nhất", date(asset.updatedAt)],
      ["Mã tài nguyên", asset.id],
    ])}</div><div class="actions"><button type="button" data-edit-detail-asset="${esc(asset.id)}">Sửa metadata</button>
      <button type="button" data-toggle-detail-asset="${esc(asset.id)}" class="${asset.status === "ready" ? "danger-outline" : ""}">${asset.status === "ready" ? "Lưu trữ" : "Khôi phục"}</button></div>`);
  detail.classList.add("admin-detail-dialog");
  const stage = detail.querySelector("[data-model-preview]");
  if (stage) mountAssetPreview(stage, assetUrl(asset.path), asset.meshName || "", detail.querySelector("[data-model-controls]"));
  const sourceValue = detail.querySelector(".admin-detail-list");
  if (sourceValue) {
    const sourceRow = Array.from(sourceValue.querySelectorAll("dt")).find((item) => item.textContent === "Nguồn")?.nextElementSibling;
    if (sourceRow && asset.sourceUrl) {
      sourceRow.innerHTML = `<a href="${esc(asset.sourceUrl)}" target="_blank" rel="noreferrer">${esc(asset.sourceUrl)}</a>`;
    }
  }
  detail.querySelector("[data-edit-detail-asset]")?.addEventListener("click", () => {
    detail.close();
    assetDialog(data, asset, onChange);
  });
  detail.querySelector("[data-toggle-detail-asset]")?.addEventListener("click", () => {
    detail.close();
    if (asset.status === "ready") {
      dialog("Lưu trữ tài nguyên", `<p>Lưu trữ <strong>${esc(asset.title)}</strong>. Thao tác bị chặn nếu học liệu hoặc cấu hình công khai còn tham chiếu.</p>`,
        async () => { await archiveLibraryAsset(asset.id); return onChange; }, "Lưu trữ", true);
    } else {
      dialog("Khôi phục tài nguyên", `<p>Đưa <strong>${esc(asset.title)}</strong> trở lại trạng thái sẵn sàng?</p>`,
        async () => { await saveLibraryAsset({ ...asset, status: "ready" }, asset.id); return onChange; }, "Khôi phục");
    }
  });
  return detail;
}

async function modelLibrary(root, _user, paint) {
  try {
    const data = await snapshot();
    root.innerHTML = heading("Thư viện mô hình", "Đăng ký và kiểm tra nguồn, giấy phép, mô tả thay thế trước khi dùng học liệu.",
      '<div class="actions">' + button("Thêm tài nguyên", "data-add-asset", "primary") +
      link("admin-model-library", "Tài nguyên trên Cloud", { source: "cloud" }) + '</div>') +
      `<section class="panel"><div class="filters">
        <label>Tìm tài nguyên<input type="search" data-asset-search placeholder="Tên, đường dẫn, tác giả"></label>
        <label>Loại<select data-asset-kind><option value="">Tất cả loại</option>${Object.entries(kindNames)
          .map(([value, label]) => `<option value="${value}">${esc(label)}</option>`).join("")}</select></label>
        <label>Trạng thái<select data-asset-status><option value="">Tất cả</option><option value="ready">Sẵn sàng</option><option value="archived">Đã lưu trữ</option></select></label>
        <label class="check"><input type="checkbox" data-asset-rights> Chờ xác nhận nguồn hoặc giấy phép</label>
      </div><div data-asset-results></div></section>`;
    root.querySelector('[data-asset-rights]').checked = params.get('rights') === 'pending';
    const results = root.querySelector("[data-asset-results]");
    const render = () => {
      const query = root.querySelector("[data-asset-search]").value.trim().toLocaleLowerCase("vi");
      const kind = root.querySelector("[data-asset-kind]").value;
      const status = root.querySelector("[data-asset-status]").value;
      const pendingRights = root.querySelector('[data-asset-rights]').checked;
      const assets = data.assets.filter((asset) => (!pendingRights || needsRightsReview(asset)) && (!query || [asset.title, asset.path, asset.author].join(" ").toLocaleLowerCase("vi").includes(query)) &&
        (!kind || asset.kind === kind) && (!status || asset.status === status));
      results.innerHTML = assets.length ? assets.map((asset) => {
        const missing = ["path", "sourceUrl", "author", "license", "altText"].filter((key) => !asset[key]);
        return `<article class="admin-config-item">
          <div><strong>${esc(asset.title || asset.id)}</strong><small>${esc(kindNames[asset.kind] || asset.kind)} · ${esc(asset.author || "Chưa rõ tác giả")}</small>
            <small>${esc(asset.path || "Thiếu tệp")} · ${esc(asset.license || "Thiếu giấy phép")}</small></div>
          ${badge(asset.status === "ready" ? "Sẵn sàng" : "Đã lưu trữ", asset.status === "ready" ? "good" : "muted")}
          ${needsRightsReview(asset) ? badge('Chờ xác nhận nguồn hoặc giấy phép', 'warn') : badge('Nguồn và giấy phép đã xác nhận', 'good')}
          ${missing.length ? badge(`Thiếu: ${missing.join(", ")}`, "warn") : ""}
          <div class="actions"><button type="button" data-view-asset="${esc(asset.id)}">Xem chi tiết</button>
            <button type="button" data-edit-asset="${esc(asset.id)}">Sửa metadata</button>
            ${asset.status === "ready" ? `<button type="button" class="danger-outline" data-archive-asset="${esc(asset.id)}">Lưu trữ</button>`
              : `<button type="button" data-restore-asset="${esc(asset.id)}">Khôi phục</button>`}</div>
        </article>`;
      }).join("") : empty("Không có tài nguyên phù hợp.");
      results.querySelectorAll("[data-view-asset]").forEach((control) => control.onclick = () => {
        const asset = assets.find((entry) => entry.id === control.dataset.viewAsset);
        showAssetDetails(data, asset, async () => paint());
      });
      results.querySelectorAll("[data-edit-asset]").forEach((control) => control.onclick = () =>
        assetDialog(data, assets.find((entry) => entry.id === control.dataset.editAsset), async () => paint()));
      results.querySelectorAll("[data-archive-asset]").forEach((control) => control.onclick = () => {
        const asset = assets.find((entry) => entry.id === control.dataset.archiveAsset);
        dialog("Lưu trữ tài nguyên", `<p>Lưu trữ <strong>${esc(asset.title)}</strong>. Thao tác bị chặn nếu học liệu hoặc cấu hình công khai còn tham chiếu.</p>`,
          async () => { await archiveLibraryAsset(asset.id); return () => paint(); }, "Lưu trữ", true);
      });
      results.querySelectorAll("[data-restore-asset]").forEach((control) => control.onclick = () => {
        const asset = assets.find((entry) => entry.id === control.dataset.restoreAsset);
        dialog("Khôi phục tài nguyên", `<p>Đưa <strong>${esc(asset.title)}</strong> trở lại trạng thái sẵn sàng?</p>`,
          async () => { await saveLibraryAsset({ ...asset, status: "ready" }, asset.id); return () => paint(); }, "Khôi phục");
      });
    };
    ["input", "change"].forEach((event) => {
      root.querySelector("[data-asset-search]").addEventListener(event, render);
      root.querySelector("[data-asset-kind]").addEventListener(event, render);
      root.querySelector("[data-asset-status]").addEventListener(event, render);
    });
    root.querySelector("[data-add-asset]").onclick = () => assetDialog(data, null, async () => paint());
    render();
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

function reasonDialog(title, message, actionLabel, onSubmit, danger = false) {
  dialog(title, `<p>${esc(message)}</p>${textarea("Phản hồi", "responseVi", "", "rows=\"4\" maxlength=\"1000\"")}`,
    async (form) => onSubmit(new FormData(form).get("responseVi")), actionLabel, danger);
}

async function reviewQueue(root, _user, paint) {
  try {
    const data = await snapshot();
    const queue = await moderationQueue();
    const pendingSuggestions = pendingAdminSuggestions(data.suggestions);
    const contentRows = queue.map((request) => {
      const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
      const ownerId = data.contentOwners.find((entry) => entry.contentId === request.contentId)?.ownerId;
      const description = [version?.location, version?.function, version?.anatomy, version?.summary]
        .filter(Boolean).join(" · ");
      const resources = Array.isArray(version?.resources) ? version.resources : [];
      const resourceDetails = resources.map((resource, index) =>
        `<li>${esc(resource.title || resource.kind)} · ${esc(resource.author || "Chưa ghi tác giả")} · ${esc(resource.license || "Thiếu giấy phép")}
          ${resource.visibility === "class" ? ` · ${esc(data.classes.filter((group) => (resource.classIds || []).includes(group.id)).map((group) => group.name).join(", "))}` : ""}
          ${resource.sourceUrl ? `<a href="${esc(resource.sourceUrl)}" target="_blank" rel="noopener noreferrer">Nguồn</a>` : ""}
          ${resource.upload || resource.partFiles?.length ? modelOverview(resource) + button("Xem mô hình 3D",
            `data-review-model="${index}" data-review-request="${esc(request.id)}"`) : ""}</li>`
      ).join("");
      return `<article class="admin-review-item">
        <div><span class="badge warn">Học liệu · Chờ duyệt</span><h3>${esc(version?.title || request.contentId)}</h3>
          <p>${esc({ organ: "Bài cơ quan", visual: "Học liệu SVG", quiz: "Trắc nghiệm", flash: "Thẻ ghi nhớ" }[request.contentType] || request.contentType)}
            · ${esc(userName(data, request.submittedBy || ownerId))} · gửi ${esc(date(request.createdAt))}</p>
          <p>Bản ${esc(version?.versionNumber || "—")} · ${esc(version?.visibility === "class" ?
            data.classes.filter((group) => (version.classIds || []).includes(group.id)).map((group) => group.name).join(", ") :
            "Dùng chung cho sinh viên")}</p>
          ${version?.sourceUrl ? `<p><a href="${esc(version.sourceUrl)}" target="_blank" rel="noopener noreferrer">Nguồn lý thuyết ↗</a></p>` : ""}
          ${description ? `<p>${esc(description)}</p>` : ""}
          ${resourceDetails ? `<details><summary>Xem nguồn và tài nguyên (${resources.length})</summary><ul>${resourceDetails}</ul></details>` : ""}
          ${version?.annotations?.length ? `<details><summary>Chú thích trên sơ đồ toàn thân</summary><ul>
            ${version.annotations.map(({ labelVi }) => `<li>${esc(labelVi)}</li>`).join("")}</ul></details>` : ""}
          ${version?.questions ? (() => {
            const count3d = version.questions.filter((q) => q.kind === "model3d").length;
            const countSvg = version.questions.filter((q) => q.kind === "svg").length;
            const tags = [
              count3d ? `${count3d} câu định vị 3D` : "",
              countSvg ? `${countSvg} câu định vị SVG` : "",
            ].filter(Boolean).join(" · ");
            return `<p>${version.questions.length} câu hỏi${tags ? ` (${tags})` : ""}</p>`;
          })() : ""}
          ${version?.cards ? `<p>${version.cards.length} thẻ ghi nhớ</p>` : ""}</div>
        <div class="actions">${button('Đối chiếu phiên bản', `data-compare="${esc(request.id)}"`)}<button type="button" data-student-preview="${esc(request.id)}">Xem trước học liệu</button>
          <button type="button" data-view-review="${esc(request.id)}">Chi tiết đầy đủ</button>
          <button type="button" class="primary" data-approve-content="${esc(request.id)}">Duyệt và xuất bản</button>
          <button type="button" class="danger-outline" data-reject-content="${esc(request.id)}">Từ chối</button></div>
      </article>`;
    }).join("");
    const suggestionRows = pendingSuggestions.map((entry) =>
      `<article class="admin-review-item">
        <div><span class="badge warn">Đề xuất chủ đề · Đang chờ</span><h3>${esc(entry.requestedName)}</h3>
          <p>${esc(entry.topicType === "system" ? "Hệ cơ quan" : "Cơ quan")} · ${esc(data.systems.find((system) => system.id === entry.systemId)?.nameVi || "")}
            · ${esc(suggestionRequester(data, entry))} · gửi ${esc(date(entry.createdAt))}</p><p>${esc(entry.note || "")}</p>
          ${entry.trackingCode ? `<small>Mã tra cứu: <code>${esc(entry.trackingCode)}</code></small>` : ""}</div>
        <div class="actions"><button type="button" data-view-suggestion="${esc(entry.id)}">Xem chi tiết</button>
          <button type="button" class="primary" data-accept-suggestion="${esc(entry.id)}">Tiếp nhận</button>
          <button type="button" class="danger-outline" data-reject-suggestion="${esc(entry.id)}">Từ chối</button></div>
      </article>`
    ).join("");
    const acceptedSuggestions = data.suggestions.filter((entry) =>
      entry.status === "accepted" && entry.targetContentId);
    const waiting = pendingSuggestions.length + queue.length;
    const recentSuggestions = data.suggestions.filter((entry) => entry.status !== "pending")
      .sort((left, right) => new Date(right.decidedAt || right.updatedAt || right.createdAt) -
        new Date(left.decidedAt || left.updatedAt || left.createdAt)).slice(0, 6);
    root.innerHTML = heading("Hàng đợi duyệt", "Đọc nội dung gửi duyệt, xử lý đề xuất và trả phản hồi có thể tra cứu.") +
      `<div class="grid two"><div class="panel statistic"><span>Học liệu chờ duyệt</span><strong>${queue.length}</strong></div>
        <div class="panel statistic"><span>Đề xuất chủ đề chờ xử lý</span><strong>${pendingSuggestions.length}</strong></div></div>` +
      panel("Học liệu gửi duyệt", contentRows || empty("Không có học liệu chờ duyệt.")) +
      panel("Đề xuất chủ đề", suggestionRows || empty("Không có đề xuất đang chờ.")) +
      panel("Đề xuất đã có học liệu liên kết", acceptedSuggestions.map((entry) =>
        `<div class="record"><div><strong>${esc(entry.requestedName)}</strong><small>Đang chờ xác nhận học liệu đã xuất bản</small></div>
          <button type="button" data-view-suggestion="${esc(entry.id)}">Xem chi tiết</button>
          <button type="button" class="primary" data-confirm-suggestion="${esc(entry.id)}">Xác nhận hoàn tất</button></div>`
      ).join("") || empty("Chưa có đề xuất chờ xác nhận xuất bản.")) +
      panel("Hoạt động đã xử lý gần đây", recentSuggestions.map((entry) =>
        `<div class="record admin-dashboard-record"><div><strong>${esc(entry.requestedName)}</strong><small>${esc(entry.responseVi || "Đã xử lý")} · ${esc(date(entry.decidedAt || entry.updatedAt || entry.createdAt))}</small></div>
          ${badge(entry.status === "accepted" ? "Đã tiếp nhận" : entry.status === "rejected" ? "Bị từ chối" : "Đã hoàn tất", entry.status === "accepted" ? "good" : entry.status === "rejected" ? "bad" : "info")}
          <button type="button" data-view-suggestion="${esc(entry.id)}">Xem chi tiết</button></div>`
      ).join("") || empty(waiting ? "Chưa có đề xuất đã xử lý." : "Hàng đợi hiện trống."));

    root.querySelectorAll("[data-view-review]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.viewReview);
      const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
      showReviewContentDetails(data, request, version, async () => paint());
    });
    root.insertAdjacentHTML('beforeend', moderationHistory(data));
    bindModerationComparisons(root, data);
    root.querySelectorAll("[data-student-preview]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.studentPreview);
      const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
      if (!version) return;
      if (["organ", "visual"].includes(request.contentType)) {
        teachingPreview(version, data, { presentation: false });
        return;
      }
      const markup = Array.isArray(version.questions) ? version.questions.map((question, index) => {
        if (question.kind === "model3d") {
          const organ3d = getQuiz3DModel(data, question, version);
          const organName = organ3d?.nameVi || data.organs.find((entry) => entry.id === question.organId)?.nameVi || question.organId || "";
          const correctOpt = question.options.find((opt) => opt.id === question.correctOptionId);
          const correctPartId = correctOpt?.structureId || question.structureId || "";
          const correctPartLabel = organ3d ? getOrgan3DPartLabel(organ3d, correctPartId) : correctOpt?.label || "";
          return `<section class="preview-item">
            <div class="actions">${badge("Định vị 3D", "info")}${organName ? badge(organName) : ""}</div>
            <strong>${esc(question.promptVi)}</strong>
            <ol type="A">${question.options.map((opt) => {
              const isCorrect = opt.id === question.correctOptionId;
              const partLabel = organ3d ? getOrgan3DPartLabel(organ3d, opt.structureId) : "";
              const partNote = partLabel && partLabel !== opt.label ? ` (${partLabel})` : "";
              return `<li${isCorrect ? ` class="result-highlight-correct"` : ""}>${esc(opt.label || partLabel)}${esc(partNote)} · ${isCorrect ? "Đáp án đúng" : "Phương án nhiễu"}</li>`;
            }).join("")}</ol>
            ${organ3d?.modelEntry ? `${modelViewer(`data-admin-quiz-model="${index}"`)}<p class="quiz-3d-fallback notice" data-admin-3d-fallback="${index}" hidden role="status"></p>` : '<p class="notice">Bộ mô hình 3D chưa khả dụng trong phạm vi của đề.</p>'}
            <details open><summary>Đáp án và giải thích sau khi nộp</summary>
              <p><strong>${esc(question.correctOptionId)}${correctPartLabel ? ` · ${esc(correctPartLabel)}` : ""}</strong> — ${esc(question.explanationVi)}</p>
            </details>
          </section>`;
        }
        return `<section class="preview-item">${question.kind === "svg" ? `<div class="actions">${badge("Định vị SVG", "info")}</div>` : ""}<strong>${esc(question.promptVi)}</strong><ol type="A">
          ${question.options.map((option) => `<li>${esc(option.label)}</li>`).join("")}</ol>
          <details><summary>Đáp án và giải thích sau khi nộp</summary><p>${esc(question.correctOptionId + " · " + question.explanationVi)}</p></details></section>`;
      }).join("") :
        (Array.isArray(version.cards) ? version.cards : []).map((card) => `<details class="preview-item"><summary>${esc(card.front)}</summary><p>${esc(card.back)}</p></details>`).join("");
      const modal = dialog(version.title, markup || empty("Chưa có nội dung."));
      modal.querySelectorAll("[data-admin-quiz-model]").forEach((btn) => {
        btn.onclick = () => run(btn, async () => {
          const qIndex = Number(btn.dataset.adminQuizModel);
          const question = version.questions[qIndex];
          const organ3d = getQuiz3DModel(data, question, version);
          if (!organ3d?.modelEntry) return;
          const fallbackEl = modal.querySelector(`[data-admin-3d-fallback="${qIndex}"]`);
          const correctPartId = question.options.find((opt) => opt.id === question.correctOptionId)?.structureId || question.structureId || "";
          const allowedPartIds = question.options.map((opt) => opt.structureId).filter(Boolean);
          const { mountOrganModel } = await import("./role-viewer.js");
          await mountOrganModel(btn.closest(".viewer"), organ3d.modelEntry, {
            reviewMode: true,
            correctPartId: correctPartId || undefined,
            allowedPartIds,
            initialSpread: 55,
            onReady: () => { if (fallbackEl) fallbackEl.hidden = true; },
            onError: () => {
              if (!fallbackEl) return;
              fallbackEl.textContent = "Không thể hiển thị mô hình 3D khi xem trước duyệt. Bạn vẫn có thể kiểm tra cấu trúc đúng và giải thích bằng văn bản.";
              fallbackEl.hidden = false;
            },
          });
        });
      });
    });
    root.querySelectorAll("[data-review-model]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.reviewRequest);
      const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
      const resource = version?.resources?.[Number(control.dataset.reviewModel)];
      if (!resource) return;
      const modal = dialog(resource.title, modelViewer("data-load-review-model") + modelOverview(resource));
      const load = modal.querySelector("[data-load-review-model]");
      load.onclick = () => run(load, async () => {
        const { mountOrganModel } = await import("./role-viewer.js");
        await mountOrganModel(load.closest(".viewer"), resource);
      });
      load.click();
    });
    root.querySelectorAll("[data-approve-content]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.approveContent);
      dialog("Duyệt và xuất bản", `<p>Xác nhận duyệt phiên bản học liệu này? Nội dung sẽ được cung cấp theo phạm vi đã khai báo.</p>`,
        async () => { await decideContent(request.id, true); return () => paint(); }, "Duyệt");
    });
    root.querySelectorAll("[data-reject-content]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.rejectContent);
      reasonDialog("Từ chối học liệu", "Ghi rõ lý do để giảng viên biết nội dung cần chỉnh sửa.", "Từ chối", async (reason) => {
        await decideContent(request.id, false, reason);
        return () => paint();
      }, true);
    });
    root.querySelectorAll("[data-view-suggestion]").forEach((control) => control.onclick = () => {
      const suggestion = data.suggestions.find((entry) => entry.id === control.dataset.viewSuggestion);
      if (suggestion) showSuggestionDetails(data, suggestion, async () => paint());
    });
    root.querySelectorAll("[data-confirm-suggestion]").forEach((control) => control.onclick = () => {
      const suggestion = acceptedSuggestions.find((entry) => entry.id === control.dataset.confirmSuggestion);
      dialog("Xác nhận học liệu", `<p>Xác nhận học liệu đã xuất bản đáp ứng đề xuất <strong>${esc(suggestion.requestedName)}</strong>?</p>`,
        async () => { await confirmPublishedSuggestion(suggestion.id); return () => paint(); }, "Xác nhận");
    });
    root.querySelectorAll("[data-accept-suggestion]").forEach((control) => control.onclick = () => {
      const suggestion = pendingSuggestions.find((entry) => entry.id === control.dataset.acceptSuggestion);
      dialog("Tiếp nhận đề xuất", `<p>Đánh dấu <strong>${esc(suggestion.requestedName)}</strong> là đã tiếp nhận. Khách có thể tra cứu trạng thái bằng mã.</p>`,
        async () => { await decidePublicSuggestion(suggestion.id, "accept"); return () => paint(); }, "Tiếp nhận");
    });
    root.querySelectorAll("[data-reject-suggestion]").forEach((control) => control.onclick = () => {
      const suggestion = pendingSuggestions.find((entry) => entry.id === control.dataset.rejectSuggestion);
      reasonDialog("Từ chối đề xuất", "Phản hồi này sẽ hiển thị khi người gửi tra cứu mã.", "Từ chối", async (reason) => {
        await decidePublicSuggestion(suggestion.id, "reject", reason);
        return () => paint();
      }, true);
    });
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

async function systemSettings(root, _user, paint) {
  try {
    const data = await snapshot();
    const activeSystems = data.systems.filter((entry) => !entry.archivedAt);
    const systems = new Set(data.settings.featuredSystemIds || []);
    const organs = new Set(data.settings.featuredOrganIds || []);
    const assets = new Set(data.settings.featuredAssetIds || []);
    const systemOrder = new Map((data.settings.featuredSystemIds || []).map((id, index) => [id, index + 1]));
    const organOrder = new Map((data.settings.featuredOrganIds || []).map((id, index) => [id, index + 1]));
    const activeOrgans = data.organs.filter((entry) => !entry.archivedAt);
    const publicAssets = data.assets.filter((entry) => entry.status === "ready" && entry.publicUseAllowed);
    const systemChecks = activeSystems.map((entry, index) => {
      const relatedOrgans = activeOrgans.filter((organ) => (organ.systemIds || [organ.systemId]).includes(entry.id));
      const relatedAssets = data.assets.filter((asset) => relatedOrgans.some((organ) => organ.id === asset.organId));
      return `<article class="admin-setting-card"><div class="admin-setting-card-main">
        <label class="check"><input type="checkbox" name="featuredSystemIds" value="${esc(entry.id)}"${systems.has(entry.id) ? " checked" : ""}>
          <strong>${esc(entry.nameVi)}</strong></label>
        <small>${relatedOrgans.length} cơ quan · ${relatedAssets.length} mô hình/tài nguyên liên quan · ${entry.isPublic === false ? "đang ẩn ở cấu hình hệ" : "được phép công khai"}</small></div>
        <label class="admin-order">Thứ tự<input type="number" min="1" step="1" value="${systemOrder.get(entry.id) || index + 1}" data-order-for="${esc(entry.id)}" data-order-group="featuredSystemIds"></label>
        ${badge(systems.has(entry.id) && entry.isPublic !== false ? "Đang công khai" : "Chưa công khai", systems.has(entry.id) && entry.isPublic !== false ? "good" : "muted")}
      </article>`;
    }).join("");
    const organChecks = activeOrgans.map((entry, index) => {
      const systemNames = (entry.systemIds || [entry.systemId]).map((id) =>
        data.systems.find((system) => system.id === id)?.nameVi).filter(Boolean).join(", ");
      const relatedAssets = data.assets.filter((asset) => asset.organId === entry.id);
      return `<article class="admin-setting-card"><div class="admin-setting-card-main">
        <label class="check"><input type="checkbox" name="featuredOrganIds" value="${esc(entry.id)}"${organs.has(entry.id) ? " checked" : ""}>
          <strong>${esc(entry.nameVi)}</strong></label>
        <small>${esc(systemNames || "Chưa gắn hệ")} · ${relatedAssets.length} mô hình/tài nguyên liên quan</small></div>
        <label class="admin-order">Thứ tự<input type="number" min="1" step="1" value="${organOrder.get(entry.id) || index + 1}" data-order-for="${esc(entry.id)}" data-order-group="featuredOrganIds"></label>
        ${badge(organs.has(entry.id) ? "Mẫu đã chọn" : "Chưa chọn", organs.has(entry.id) ? "good" : "muted")}
      </article>`;
    }).join("");
    const assetChecks = publicAssets.map((entry) =>
      `<article class="admin-setting-card"><div class="admin-setting-card-main">
        <label class="check"><input type="checkbox" name="featuredAssetIds" value="${esc(entry.id)}"${assets.has(entry.id) ? " checked" : ""}>
          <strong>${esc(entry.title)}</strong></label>
        <small>${esc(kindNames[entry.kind] || entry.kind)} · ${esc(organName(data, entry.organId))} · ${esc(entry.license || "Thiếu giấy phép")}</small></div>
        <div class="actions"><button type="button" data-preview-setting-asset="${esc(entry.id)}">Xem chi tiết</button>
          ${badge(assets.has(entry.id) ? "Đang công khai" : "Chưa công khai", assets.has(entry.id) ? "good" : "muted")}</div>
      </article>`
    ).join("");
    root.innerHTML = heading("Cấu hình hệ thống", "Chọn danh mục và mẫu xem thử được công khai cho khách.") +
      `<form class="panel stack" data-public-settings>
        <p class="form-message" role="alert" hidden></p>
        <div class="admin-settings-summary" data-settings-summary></div>
        <fieldset><legend>Hệ cơ quan công khai ở trang Khách</legend><p class="admin-settings-help">Chọn hệ và thứ tự hiển thị. Bỏ chọn sẽ ẩn hệ khỏi danh mục công khai.</p>
          ${systemChecks || empty("Chưa có hệ hoạt động.")}</fieldset>
        <fieldset><legend>Cơ quan mẫu có thể xem thử</legend><p class="admin-settings-help">Chọn cơ quan, số lượng liên quan được tính từ danh mục tài nguyên.</p>
          ${organChecks || empty("Chưa có cơ quan.")}</fieldset>
        <fieldset><legend>Mô hình, sơ đồ và tài liệu mẫu công khai</legend><p class="admin-settings-help">Chỉ chọn tài nguyên sẵn sàng và được phép sử dụng công khai.</p>
          ${assetChecks || empty("Chưa có tài nguyên đủ điều kiện công khai.")}</fieldset>
        <div class="admin-settings-actions"><p data-settings-save-status role="status">Cấu hình đang dùng đã được tải.</p>
          <div class="actions"><button class="primary" type="submit">Lưu cấu hình</button><button type="reset" data-reset-settings>Đặt lại</button>
            ${link("visitor-systems-overview", "Xem trang Khách")}</div></div>
      </form>`;
    const form = root.querySelector("[data-public-settings]");
    const status = form.querySelector("[data-settings-save-status]");
    const summary = form.querySelector("[data-settings-summary]");
    const saved = {
      featuredSystemIds: [...(data.settings.featuredSystemIds || [])],
      featuredOrganIds: [...(data.settings.featuredOrganIds || [])],
      featuredAssetIds: [...(data.settings.featuredAssetIds || [])],
    };
    const ordered = (group) => Array.from(form.querySelectorAll(`input[name="${group}"]:checked`))
      .map((control) => {
        const order = Array.from(form.querySelectorAll(`[data-order-group="${group}"]`))
          .find((item) => item.dataset.orderFor === control.value);
        return { id: control.value, order: Number(order?.value) || Number.MAX_SAFE_INTEGER };
      }).sort((left, right) => left.order - right.order).map((entry) => entry.id);
    const currentValues = () => ({
      featuredSystemIds: ordered("featuredSystemIds"),
      featuredOrganIds: ordered("featuredOrganIds"),
      featuredAssetIds: Array.from(form.querySelectorAll('input[name="featuredAssetIds"]:checked'), (item) => item.value),
    });
    const updateSummary = () => {
      const current = currentValues();
      const changed = Object.keys(saved).some((key) => JSON.stringify(current[key]) !== JSON.stringify(saved[key]));
      const currentOrder = Object.fromEntries(["featuredSystemIds", "featuredOrganIds"].map((key) => [key, current[key]]));
      const orderChanged = Object.keys(currentOrder).some((key) => JSON.stringify(currentOrder[key]) !== JSON.stringify(saved[key]));
      summary.innerHTML = `<span><strong>${current.featuredSystemIds.length}</strong> hệ</span>
        <span><strong>${current.featuredOrganIds.length}</strong> cơ quan mẫu</span>
        <span><strong>${current.featuredAssetIds.length}</strong> tài nguyên mẫu</span>`;
      form.querySelectorAll(".admin-setting-card").forEach((card) => {
        const checkbox = card.querySelector('input[type="checkbox"]');
        const state = card.querySelector(".badge");
        if (state) {
          const wasSelected = saved[checkbox.name].includes(checkbox.value);
          const changedSelection = wasSelected !== checkbox.checked;
          state.textContent = changedSelection
            ? checkbox.checked ? "Sẽ công khai khi lưu" : "Sẽ ẩn khi lưu"
            : checkbox.checked
              ? checkbox.name === "featuredSystemIds" && data.systems.find((entry) => entry.id === checkbox.value)?.isPublic === false
                ? "Sẽ công khai khi lưu" : "Đang công khai"
              : checkbox.name === "featuredSystemIds" ? "Chưa công khai" : "Chưa chọn";
          state.className = `badge ${checkbox.checked ? "good" : changedSelection ? "warn" : "muted"}`;
        }
      });
      status.textContent = changed ? `Có thay đổi${orderChanged ? " về lựa chọn hoặc thứ tự" : ""} chưa lưu.` : "Cấu hình đang dùng đã được tải.";
    };
    form.addEventListener("change", updateSummary);
    form.addEventListener("input", updateSummary);
    form.onreset = () => setTimeout(updateSummary);
    root.querySelectorAll("[data-preview-setting-asset]").forEach((control) => control.onclick = () => {
      const asset = data.assets.find((entry) => entry.id === control.dataset.previewSettingAsset);
      if (asset) showAssetDetails(data, asset);
    });
    form.onsubmit = (event) => {
      event.preventDefault();
      run(event.submitter, async () => {
        const next = currentValues();
        await savePublicSettings(next);
        saved.featuredSystemIds = [...next.featuredSystemIds];
        saved.featuredOrganIds = [...next.featuredOrganIds];
        saved.featuredAssetIds = [...next.featuredAssetIds];
        form.querySelectorAll('input[type="checkbox"]').forEach((control) => { control.defaultChecked = control.checked; });
        form.querySelectorAll("[data-order-group]").forEach((control) => { control.defaultValue = control.value; });
        data.settings = { ...next };
        data.systems.forEach((system) => { if (!system.archivedAt) system.isPublic = next.featuredSystemIds.includes(system.id); });
        updateSummary();
        status.textContent = "Đã lưu cấu hình công khai.";
      }, form.querySelector(".form-message"));
    };
  } catch (error) {
    errorPanel(root, error, paint);
  }
}

export const adminPages = {
  "admin-dashboard": dashboard,
  "admin-user-management": userManagement,
  "admin-body-system-config": bodySystemConfig,
  "admin-model-library": modelLibrary,
  "admin-review-queue": reviewQueue,
  "admin-system-settings": systemSettings,
};
