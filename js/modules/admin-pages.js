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
import { modelOverview, modelViewer } from "./organ-model-media.js";
import { getOrgan3DPartLabel, getOrgan3DParts } from "./role-content.js";
import { teachingPreview } from "./teaching-preview.js";
import { bindModerationComparisons, coverageTable, moderationHistory, needsRightsReview } from './admin-curriculum.js';

const roleNames = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" };
const statusNames = { active: "Đang hoạt động", disabled: "Đã vô hiệu hóa" };
const kindNames = { model: "Mô hình 3D", animation: "Hoạt ảnh", svg: "Sơ đồ SVG", image: "Ảnh", pdf: "PDF", video: "Video" };

async function snapshot() {
  const [data, users] = await Promise.all([adminSnapshot(), getUsers()]);
  data.users = users.map((user) => ({
    id: user.id,
    displayName: user.name,
    email: user.email,
    role: user.role,
    status: user.isActive ? "active" : "disabled",
  }));
  return data;
}

function panel(title, content, className = "") {
  return `<section class="panel ${className}"><h2>${esc(title)}</h2>${content}</section>`;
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
    const pendingModeration = data.moderationRequests.filter((entry) => entry.status === "pending").length;
    const pendingSuggestions = data.suggestions.filter((entry) => entry.status === "pending").length;
    const incompleteAssets = data.assets.filter((entry) => !entry.path || !entry.sourceUrl || !entry.author || !entry.license || !entry.altText).length;
    const cards = [
      ["Tài khoản", data.users.length, "admin-user-management"],
      ["Hệ cơ quan", data.systems.filter((entry) => !entry.archivedAt).length, "admin-body-system-config"],
      ["Cần duyệt", pendingModeration + pendingSuggestions, "admin-review-queue"],
      ["Metadata tài nguyên còn thiếu", incompleteAssets, "admin-model-library"],
    ].map(([label, count, route]) =>
      `<a class="panel statistic" href="${esc(route)}.html"><span>${esc(label)}</span><strong>${count}</strong><small>Xem chi tiết →</small></a>`
    ).join("");
    const assets = data.assets.filter((entry) =>
      !entry.path || !entry.sourceUrl || !entry.author || !entry.license || !entry.altText);
    root.innerHTML = heading("Bảng điều khiển quản trị", "Theo dõi tài khoản, danh mục và nội dung đang chờ xử lý.") +
      `<div class="grid three">${cards}</div>` +
      panel("Tác vụ cần chú ý", `<div class="record"><div><strong>Yêu cầu duyệt học liệu</strong><small>${pendingModeration} mục đang chờ</small></div>${link("admin-review-queue", "Mở hàng đợi")}</div>
        <div class="record"><div><strong>Đề xuất chủ đề</strong><small>${pendingSuggestions} đề xuất đang chờ</small></div>${link("admin-review-queue", "Xem đề xuất")}</div>`) +
      panel("Metadata tài nguyên", assets.length ? assets.map((asset) =>
        `<div class="record"><div><strong>${esc(asset.title || asset.id)}</strong><small>${esc(kindNames[asset.kind] || asset.kind)} · thiếu nguồn hoặc mô tả</small></div>${link("admin-model-library", "Cập nhật")}</div>`
      ).join("") : empty("Thư viện không có tài nguyên thiếu metadata.")) +
      panel('Độ phủ học liệu theo hệ', coverageTable(data) +
        link('admin-model-library', 'Xem tài nguyên chờ xác nhận', { rights: 'pending' })) +
      `<div class="actions">${link("admin-body-system-config", "Cấu hình hệ cơ quan", undefined, "primary")}
        ${link("admin-system-settings", "Cấu hình công khai")}</div>`;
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
          <div class="actions">${protectedAccount ? badge("Tài khoản mẫu · chỉ đọc") :
            `<button type="button" data-edit-user="${esc(entry.id)}">Sửa</button>
             <button type="button" class="${entry.status === "active" ? "danger-outline" : ""}" data-toggle-user="${esc(entry.id)}">${entry.status === "active" ? "Vô hiệu hóa" : "Kích hoạt lại"}</button>`}</div>
        </div>`;
      }).join("") : empty("Không có tài khoản phù hợp. Hãy thử xóa bộ lọc.");
      results.querySelectorAll("[data-edit-user]").forEach((control) => control.onclick = () => {
        userDialog(users.find((entry) => entry.id === control.dataset.editUser), refresh);
      });
      results.querySelectorAll("[data-toggle-user]").forEach((control) => control.onclick = () => {
        const entry = users.find((item) => item.id === control.dataset.toggleUser);
        const enable = entry.status !== "active";
        dialog(enable ? "Kích hoạt tài khoản" : "Vô hiệu hóa tài khoản",
          `<p>${enable ? "Cho phép" : "Ngăn"} <strong>${esc(entry.email)}</strong> đăng nhập. Dữ liệu nghiệp vụ được giữ nguyên.</p>`,
          async () => {
            await updateManagedUser(entry.id, { name: entry.displayName, role: entry.role, isActive: enable });
            return refresh;
          }, enable ? "Kích hoạt" : "Vô hiệu hóa", !enable);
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

function systemDialog(system, onSave) {
  const body = `<div class="stack">${field("Tên hệ (tiếng Việt)", "nameVi", system?.nameVi || "", "text", "required minlength=\"2\"")}
    ${field("Tên tiếng Anh", "nameEn", system?.nameEn || "", "text", "required")}
    ${field("Thứ tự", "order", system?.order || 1, "number", "required min=\"1\" step=\"1\"")}
    ${textarea("Mô tả", "summary", system?.summary || "", "rows=\"3\" maxlength=\"500\"")}
    <label class="check"><input type="checkbox" name="isPublic"${system?.isPublic !== false ? " checked" : ""}> Hiển thị trong danh mục công khai</label></div>`;
  dialog(system ? "Sửa hệ cơ quan" : "Thêm hệ cơ quan", body, async (form) => {
    await saveBodySystem({ ...Object.fromEntries(new FormData(form)), isPublic: form.elements.namedItem("isPublic").checked }, system?.id);
    return onSave;
  }, "Lưu hệ");
}

function subdivisionDialog(systems, subdivision, defaultSystemId, onSave) {
  const body = `<div class="stack">${select("Hệ cơ quan", "systemId", options(systems, subdivision?.systemId || defaultSystemId), "required")}
    ${field("Tên đề mục", "nameVi", subdivision?.nameVi || "", "text", "required minlength=\"2\"")}</div>`;
  dialog(subdivision ? "Sửa đề mục" : "Thêm đề mục", body, async (form) => {
    await saveSubdivision(Object.fromEntries(new FormData(form)), subdivision?.id);
    return onSave;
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
      const organCount = data.organs.filter((organ) => (organ.systemIds || [organ.systemId]).includes(system.id)).length;
      return `<article class="admin-config-item">
        <div><strong>${esc(system.nameVi)}</strong><small>${esc(system.nameEn)} · thứ tự ${system.order} · ${organCount} cơ quan · ${subdivisions.length} đề mục</small></div>
        ${badge(system.archivedAt ? "Đã lưu trữ" : system.isPublic === false ? "Ẩn công khai" : "Đang công khai", system.archivedAt ? "muted" : system.isPublic === false ? "warn" : "good")}
        <div class="actions"><button type="button" data-edit-system="${esc(system.id)}">Sửa</button>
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
    root.querySelector("[data-add-system]").onclick = () => systemDialog(null, async () => paint());
    root.querySelectorAll("[data-edit-system]").forEach((control) => control.onclick = () =>
      systemDialog(data.systems.find((entry) => entry.id === control.dataset.editSystem), async () => paint()));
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

function assetDialog(asset, onSave) {
  const body = `<div class="stack">${select("Loại tài nguyên", "kind", Object.entries(kindNames)
    .map(([value, name]) => `<option value="${value}"${asset?.kind === value ? " selected" : ""}>${esc(name)}</option>`).join(""), "required")}
    ${field("Tên tài nguyên", "title", asset?.title || "", "text", "required maxlength=\"140\"")}
    ${field("Đường dẫn tệp hoặc URL HTTPS", "path", asset?.path || "", "text", "required")}
    ${field("URL nguồn HTTPS", "sourceUrl", asset?.sourceUrl || "", "url", "required")}
    ${field("Tác giả/đơn vị tạo", "author", asset?.author || "", "text", "required")}
    ${field("Điều kiện giấy phép", "license", asset?.license || "", "text", "required")}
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
    return onSave;
  }, "Lưu tài nguyên");
}

async function modelLibrary(root, _user, paint) {
  try {
    const data = await snapshot();
    root.innerHTML = heading("Thư viện mô hình", "Đăng ký và kiểm tra nguồn, giấy phép, mô tả thay thế trước khi dùng học liệu.",
      button("Thêm tài nguyên", "data-add-asset", "primary")) +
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
          <div class="actions"><button type="button" data-edit-asset="${esc(asset.id)}">Sửa metadata</button>
            ${asset.status === "ready" ? `<button type="button" class="danger-outline" data-archive-asset="${esc(asset.id)}">Lưu trữ</button>` : ""}</div>
        </article>`;
      }).join("") : empty("Không có tài nguyên phù hợp.");
      results.querySelectorAll("[data-edit-asset]").forEach((control) => control.onclick = () =>
        assetDialog(assets.find((entry) => entry.id === control.dataset.editAsset), async () => paint()));
      results.querySelectorAll("[data-archive-asset]").forEach((control) => control.onclick = () => {
        const asset = assets.find((entry) => entry.id === control.dataset.archiveAsset);
        dialog("Lưu trữ tài nguyên", `<p>Lưu trữ <strong>${esc(asset.title)}</strong>. Thao tác bị chặn nếu học liệu hoặc cấu hình công khai còn tham chiếu.</p>`,
          async () => { await archiveLibraryAsset(asset.id); return () => paint(); }, "Lưu trữ", true);
      });
    };
    ["input", "change"].forEach((event) => {
      root.querySelector("[data-asset-search]").addEventListener(event, render);
      root.querySelector("[data-asset-kind]").addEventListener(event, render);
      root.querySelector("[data-asset-status]").addEventListener(event, render);
    });
    root.querySelector("[data-add-asset]").onclick = () => assetDialog(null, async () => paint());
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
    const pendingSuggestions = data.suggestions.filter((entry) => entry.status === "pending" && !entry.assigneeId);
    const contentRows = queue.map((request) => {
      const version = request.version || data.contentVersions.find((entry) => entry.id === request.versionId);
      const description = [version?.location, version?.function, version?.anatomy, version?.summary]
        .filter(Boolean).join(" · ");
      const resources = version?.resources || [];
      const resourceDetails = resources.map((resource, index) =>
        `<li>${esc(resource.title || resource.kind)} · ${esc(resource.author || "Chưa ghi tác giả")} · ${esc(resource.license || "Thiếu giấy phép")}
          ${resource.visibility === "class" ? ` · ${esc(data.classes.filter((group) => resource.classIds.includes(group.id)).map((group) => group.name).join(", "))}` : ""}
          ${resource.sourceUrl ? `<a href="${esc(resource.sourceUrl)}" target="_blank" rel="noreferrer">Nguồn</a>` : ""}
          ${resource.upload || resource.partFiles?.length ? modelOverview(resource) + button("Xem mô hình 3D",
            `data-review-model="${index}" data-review-request="${esc(request.id)}"`) : ""}</li>`
      ).join("");
      return `<article class="admin-review-item">
        <div><span class="badge warn">Học liệu · Chờ duyệt</span><h3>${esc(version?.title || request.contentId)}</h3>
          <p>${esc({ organ: "Bài cơ quan", visual: "Học liệu SVG", quiz: "Trắc nghiệm", flash: "Thẻ ghi nhớ" }[request.contentType] || request.contentType)}
            · gửi ${esc(date(request.createdAt))}</p>
          <p>Bản ${esc(version?.versionNumber)} · ${esc(version?.visibility === "class" ?
            data.classes.filter((group) => version.classIds.includes(group.id)).map((group) => group.name).join(", ") :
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
          <button type="button" class="primary" data-approve-content="${esc(request.id)}">Duyệt và xuất bản</button>
          <button type="button" class="danger-outline" data-reject-content="${esc(request.id)}">Từ chối</button></div>
      </article>`;
    }).join("");
    const suggestionRows = pendingSuggestions.map((entry) =>
      `<article class="admin-review-item">
        <div><span class="badge warn">Đề xuất chủ đề · Đang chờ</span><h3>${esc(entry.requestedName)}</h3>
          <p>${esc(entry.topicType === "system" ? "Hệ cơ quan" : "Cơ quan")} · ${esc(data.systems.find((system) => system.id === entry.systemId)?.nameVi || "")}
            · gửi ${esc(date(entry.createdAt))}</p><p>${esc(entry.note || "")}</p>
          ${entry.trackingCode ? `<small>Mã tra cứu: <code>${esc(entry.trackingCode)}</code></small>` : ""}</div>
        <div class="actions"><button type="button" class="primary" data-accept-suggestion="${esc(entry.id)}">Tiếp nhận</button>
          <button type="button" class="danger-outline" data-reject-suggestion="${esc(entry.id)}">Từ chối</button></div>
      </article>`
    ).join("");
    const acceptedSuggestions = data.suggestions.filter((entry) =>
      entry.status === "accepted" && entry.targetContentId);
    const waiting = pendingSuggestions.length + queue.length;
    root.innerHTML = heading("Hàng đợi duyệt", "Đọc nội dung gửi duyệt, xử lý đề xuất và trả phản hồi có thể tra cứu.") +
      `<div class="grid two"><div class="panel statistic"><span>Học liệu chờ duyệt</span><strong>${queue.length}</strong></div>
        <div class="panel statistic"><span>Đề xuất chủ đề chờ xử lý</span><strong>${pendingSuggestions.length}</strong></div></div>` +
      panel("Học liệu gửi duyệt", contentRows || empty("Không có học liệu chờ duyệt.")) +
      panel("Đề xuất chủ đề", suggestionRows || empty("Không có đề xuất đang chờ.")) +
      panel("Đề xuất đã có học liệu liên kết", acceptedSuggestions.map((entry) =>
        `<div class="record"><div><strong>${esc(entry.requestedName)}</strong><small>Đang chờ xác nhận học liệu đã xuất bản</small></div>
          <button type="button" class="primary" data-confirm-suggestion="${esc(entry.id)}">Xác nhận hoàn tất</button></div>`
      ).join("") || empty("Chưa có đề xuất chờ xác nhận xuất bản.")) +
      panel("Đã xử lý gần đây", data.suggestions.filter((entry) => entry.status !== "pending").slice(-5).reverse().map((entry) =>
        `<div class="record"><div><strong>${esc(entry.requestedName)}</strong><small>${esc(entry.responseVi || "Đã xử lý")}</small></div>${badge(entry.status === "accepted" ? "Đã tiếp nhận" : entry.status === "rejected" ? "Bị từ chối" : "Đã hoàn tất", entry.status === "accepted" ? "good" : entry.status === "rejected" ? "bad" : "info")}</div>`
      ).join("") || empty(waiting ? "Chưa có đề xuất đã xử lý." : "Hàng đợi hiện trống."));
    root.insertAdjacentHTML('beforeend', moderationHistory(data));
    bindModerationComparisons(root, data);
    root.querySelectorAll("[data-student-preview]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.studentPreview);
      const version = request.version;
      if (["organ", "visual"].includes(request.contentType)) {
        teachingPreview(version, data, { presentation: false });
        return;
      }
      const markup = version.questions ? version.questions.map((question, index) => {
        if (question.kind === "model3d") {
          const organ3d = question.organId ? getOrgan3DParts(data, question.organId) : null;
          const organName = organ3d?.nameVi || data.organs.find((entry) => entry.id === question.organId)?.nameVi || question.organId || "";
          const correctOpt = question.options.find((opt) => opt.id === question.correctOptionId);
          const correctPartId = correctOpt?.structureId || question.structureId || "";
          const correctPartLabel = correctPartId ? getOrgan3DPartLabel(data, question.organId, correctPartId) : "";
          return `<section class="preview-item">
            <div class="actions">${badge("Định vị 3D", "info")}${organName ? badge(organName) : ""}</div>
            <strong>${esc(question.promptVi)}</strong>
            <ol type="A">${question.options.map((opt) => {
              const isCorrect = opt.id === question.correctOptionId;
              const partLabel = opt.structureId ? getOrgan3DPartLabel(data, question.organId, opt.structureId) : "";
              const partNote = partLabel && partLabel !== opt.label ? ` (${partLabel})` : "";
              return `<li${isCorrect ? ` class="result-highlight-correct"` : ""}>${esc(opt.label || partLabel)}${esc(partNote)} · ${isCorrect ? "Đáp án đúng" : "Phương án nhiễu"}</li>`;
            }).join("")}</ol>
            ${organ3d?.modelEntry ? modelViewer(`data-admin-quiz-model="${index}"`) : ""}
            <details open><summary>Đáp án và giải thích sau khi nộp</summary>
              <p><strong>${esc(question.correctOptionId)}${correctPartLabel ? ` · ${esc(correctPartLabel)}` : ""}</strong> — ${esc(question.explanationVi)}</p>
            </details>
          </section>`;
        }
        return `<section class="preview-item">${question.kind === "svg" ? `<div class="actions">${badge("Định vị SVG", "info")}</div>` : ""}<strong>${esc(question.promptVi)}</strong><ol type="A">
          ${question.options.map((option) => `<li>${esc(option.label)}</li>`).join("")}</ol>
          <details><summary>Đáp án và giải thích sau khi nộp</summary><p>${esc(question.correctOptionId + " · " + question.explanationVi)}</p></details></section>`;
      }).join("") :
        version.cards.map((card) => `<details class="preview-item"><summary>${esc(card.front)}</summary><p>${esc(card.back)}</p></details>`).join("");
      const modal = dialog(version.title, markup || empty("Chưa có nội dung."));
      modal.querySelectorAll("[data-admin-quiz-model]").forEach((btn) => {
        btn.onclick = () => run(btn, async () => {
          const question = version.questions[Number(btn.dataset.adminQuizModel)];
          const organ3d = question?.organId ? getOrgan3DParts(data, question.organId) : null;
          if (!organ3d?.modelEntry) return;
          const correctPartId = question.options.find((opt) => opt.id === question.correctOptionId)?.structureId || question.structureId || "";
          const allowedPartIds = question.options.map((opt) => opt.structureId).filter(Boolean);
          const { mountOrganModel } = await import("./role-viewer.js");
          await mountOrganModel(btn.closest(".viewer"), organ3d.modelEntry, {
            reviewMode: true,
            correctPartId: correctPartId || undefined,
            allowedPartIds,
            initialSpread: 55,
          });
        });
      });
    });
    root.querySelectorAll("[data-review-model]").forEach((control) => control.onclick = () => {
      const request = queue.find((entry) => entry.id === control.dataset.reviewRequest);
      const resource = request.version.resources[Number(control.dataset.reviewModel)];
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
    root.querySelectorAll("[data-confirm-suggestion]").forEach((control) => control.onclick = () => {
      const suggestion = acceptedSuggestions.find((entry) => entry.id === control.dataset.confirmSuggestion);
      dialog("Xác nhận học liệu", `<p>Xác nhận học liệu đã xuất bản đáp ứng đề xuất <strong>${esc(suggestion.requestedName)}</strong>?</p>`,
        async () => { await confirmPublishedSuggestion(suggestion.id); return () => paint(); }, "Xác nhận");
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
    const systemChecks = activeSystems.map((entry, index) =>
      `<div class="admin-setting-row"><label class="check"><input type="checkbox" name="featuredSystemIds" value="${esc(entry.id)}"${systems.has(entry.id) ? " checked" : ""}> ${esc(entry.nameVi)}</label>
        <label>Thứ tự<input type="number" min="1" step="1" value="${systemOrder.get(entry.id) || index + 1}" data-order-for="${esc(entry.id)}" data-order-group="featuredSystemIds"></label></div>`
    ).join("");
    const organChecks = data.organs.filter((entry) => !entry.archivedAt).map((entry, index) =>
      `<div class="admin-setting-row"><label class="check"><input type="checkbox" name="featuredOrganIds" value="${esc(entry.id)}"${organs.has(entry.id) ? " checked" : ""}> ${esc(entry.nameVi)}
        <small>${esc(data.systems.find((system) => system.id === entry.systemId)?.nameVi || "")}</small></label>
        <label>Thứ tự<input type="number" min="1" step="1" value="${organOrder.get(entry.id) || index + 1}" data-order-for="${esc(entry.id)}" data-order-group="featuredOrganIds"></label></div>`
    ).join("");
    const assetChecks = data.assets.filter((entry) => entry.status === "ready" && entry.publicUseAllowed).map((entry) =>
      `<label class="check"><input type="checkbox" name="featuredAssetIds" value="${esc(entry.id)}"${assets.has(entry.id) ? " checked" : ""}> ${esc(entry.title)} · ${esc(kindNames[entry.kind] || entry.kind)}</label>`
    ).join("");
    root.innerHTML = heading("Cấu hình hệ thống", "Chọn danh mục và mẫu xem thử được công khai cho khách.") +
      `<form class="panel stack" data-public-settings>
        <p class="form-message" role="alert" hidden></p>
        <fieldset><legend>Hệ cơ quan hiển thị ở P01</legend>${systemChecks || empty("Chưa có hệ hoạt động.")}</fieldset>
        <fieldset><legend>Cơ quan mẫu ở P02</legend>${organChecks || empty("Chưa có cơ quan.")}</fieldset>
        <fieldset><legend>Tài nguyên mẫu được phép công khai</legend>${assetChecks || empty("Chưa có tài nguyên công khai.")}</fieldset>
        <div class="actions"><button class="primary" type="submit">Lưu cấu hình</button>${link("visitor-systems-overview", "Xem trang Khách")}</div>
      </form>`;
    const form = root.querySelector("[data-public-settings]");
    form.onsubmit = (event) => {
      event.preventDefault();
      run(event.submitter, async () => {
        feedback("");
        const values = new FormData(form);
        const ordered = (group) => values.getAll(group).map((id) => {
          const order = Array.from(form.querySelectorAll(`[data-order-group="${group}"]`))
            .find((control) => control.dataset.orderFor === id);
          return { id, order: Number(order?.value) || Number.MAX_SAFE_INTEGER };
        }).sort((left, right) => left.order - right.order).map((entry) => entry.id);
        await savePublicSettings({
          featuredSystemIds: ordered("featuredSystemIds"),
          featuredOrganIds: ordered("featuredOrganIds"),
          featuredAssetIds: values.getAll("featuredAssetIds"),
        });
        await paint();
        if (root.querySelector("[data-public-settings]")) {
          feedback("Đã lưu cấu hình công khai.");
        }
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
