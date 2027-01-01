import { badge, button, date, dialog, empty, esc, feedback, field, filterText, heading, redirectToRoleLogin, link, option, run, select, textarea, value } from "./role-ui.js";
import { classroomSignOut } from "../services/classroom-service.js";
import { callAdmin, createCloudAccount, readAdminRows, saveAdminRow } from "../services/cloud-admin-service.js";
import { ApiError } from "../services/http-client.js";
import { listResources } from "../services/resource-service.js";
import { isPublicSample } from "../services/visitor-cloud-service.js";
import { lessonResources, openLessonMedia, prepareModelBundle } from "./lesson-media.js";
import { table } from "./assignment-pages.js";
import { bindReviewMedia, reviewComparison, reviewVersion } from "./admin-review-content.js";
import { publicSettings } from "./admin-public-settings.js";

const pages = {
  "admin-dashboard": "Tổng quan",
  "admin-user-management": "Tài khoản",
  "admin-body-system-config": "Hệ cơ quan",
  "admin-model-library": "Tài nguyên R2",
  "admin-review-queue": "Hàng đợi duyệt",
  "admin-system-settings": "Cấu hình công khai",
};
const roles = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" };
const choice = (name, selected) => select("Vai trò", name,
  option("student", roles.student, selected) + option("teacher", roles.teacher, selected));
const section = (title, body) => '<section class="panel stack"><h2>' + esc(title) + '</h2>' + body + '</section>';
const row = (title, detail, control = "") => '<article class="panel cloud-resource-card"><h3>' + esc(title) +
  '</h3><p>' + esc(detail) + '</p>' + (control ? '<div class="actions">' + control + '</div>' : '') + '</article>';
const reviewStatuses = { pending: "Đang chờ", accepted: "Đã tiếp nhận", published: "Đã xuất bản",
  rejected: "Đã từ chối", withdrawn: "Đã rút", fulfilled: "Đã hoàn thành" };
const coverageTypes = { organ: "Bài cơ quan", visual: "Sơ đồ", quiz: "Trắc nghiệm", flash: "Thẻ ghi nhớ", model: "Mô hình 3D" };
const reviewDecisions = { published: reviewStatuses.published, rejected: reviewStatuses.rejected, withdrawn: reviewStatuses.withdrawn };
const historyPageSize = 30;
const suggestionSelect = "id,requested_name,note,status,response_vi,decided_at";

function actionList(root, selector, records, edit) {
  root.querySelectorAll(selector).forEach((control) => {
    control.onclick = () => edit(records[Number(control.dataset.entry)]);
  });
}

async function saveRow(table, previous, body) {
  const rows = await saveAdminRow(table, previous?.id, body, previous?.updated_at);
  if (!rows?.length) throw new ApiError("Bản ghi vừa thay đổi. Hãy tải lại trang.", { status: 409 });
}

async function dashboard(root, refresh) {
  const data = await callAdmin("cloud_admin_dashboard");
  const records = (entries, describe, control) => entries.map((entry, i) =>
    '<article class="record admin-dashboard-record"><div><strong>' + esc(entry.title) +
    '</strong><small>' + esc(describe(entry)) + '</small></div>' + button("Xem chi tiết", control + '="' + i + '"') + '</article>'
  ).join("");
  const cards = [
    ["Tài khoản", data.totalAccounts, "admin-user-management", data.accounts + " đang hoạt động"],
    ["Hệ cơ quan", data.totalSystems, "admin-body-system-config", data.systems + " công khai"],
    ["Tài nguyên thư viện", data.totalAssets, "admin-model-library", data.resources + " tài nguyên đã công bố trên R2"],
    ["Cần duyệt", data.reviews + data.suggestions, "admin-review-queue"],
    ["Metadata tài nguyên còn thiếu", data.missingCount, "admin-model-library"],
  ].map(([title, count, page, detail]) =>
    '<a class="panel statistic admin-statistic" href="' + page + '.html"><span>' + esc(title) +
    '</span><strong>' + esc(count) + '</strong>' + (detail ? '<small>' + esc(detail) + '</small>' : '') + '</a>'
  ).join("");
  const coverage = data.coverage.length
    ? table(["Hệ", ...Object.values(coverageTypes)], data.coverage.map((item) => [
      esc(item.name), ...Object.keys(coverageTypes).map((kind) => link("admin-review-queue",
        item[kind] ? item[kind] + " học liệu" : "Chưa có", { system: item.id, type: kind })),
    ])) : empty("Chưa có hệ cơ quan đang hoạt động.");
  root.innerHTML = '<div class="grid admin-statistics">' + cards + '</div>' +
    section("Tác vụ cần chú ý", records(data.queue, (entry) => [
      entry.kind === "content" ? "Học liệu" : "Đề xuất", entry.sender, date(entry.created_at),
    ].filter(Boolean).join(" · "), "data-open-task") || empty("Không có mục nào cần xử lý.")) +
    section("Hoạt động gần đây", records(data.recent, (entry) => [
      reviewStatuses[entry.status], date(entry.touched), entry.response,
    ].filter(Boolean).join(" · "), "data-open-activity") || empty("Chưa có hoạt động xử lý gần đây.")) +
    section("Metadata tài nguyên", records(data.metadata, (entry) => "Thiếu " + entry.missing.join(", "),
      "data-open-asset") || empty("Thư viện không có tài nguyên thiếu metadata.")) +
    section("Độ phủ học liệu theo hệ", coverage) +
    '<div class="actions">' + link("admin-body-system-config", "Cấu hình hệ cơ quan", {}, "primary") +
    link("admin-system-settings", "Cấu hình công khai") + '</div>';
  for (const [attribute, entries] of [["data-open-task", data.queue], ["data-open-activity", data.recent]]) {
    for (const control of root.querySelectorAll("[" + attribute + "]")) {
      control.onclick = () => run(control, async () => {
        const entry = entries[Number(control.getAttribute(attribute))];
        if (entry.kind === "content") return await openContentReview(entry.id, refresh);
        const [item] = await readAdminRows("topic_suggestions", {
          id: "eq." + entry.id, select: suggestionSelect,
        });
        if (!item) throw new ApiError("Không tìm thấy mục cần xem.", { status: 404 });
        showReview({ ...item, kind: "suggestion", title: item.requested_name }, new Map(), refresh);
      });
    }
  }
  for (const control of root.querySelectorAll("[data-open-asset]")) {
    control.onclick = () => {
      const asset = data.metadata[Number(control.dataset.openAsset)];
      const entries = [["Nguồn", asset.source], ["Tác giả", asset.author], ["Giấy phép", asset.license],
        ["Mô tả", asset.description], ["Tệp", asset.available ? "Đã có vị trí lưu" : "Chưa có vị trí lưu"]];
      dialog(asset.title, '<dl class="admin-detail-list">' + entries.map(([label, value]) =>
        '<div><dt>' + esc(label) + '</dt><dd>' + esc(value || "Chưa có thông tin") + '</dd></div>'
      ).join("") + '</dl>' + link("admin-model-library", "Mở tài nguyên",
        asset.editable ? { resource: asset.id } : { catalog: asset.id }));
    };
  }
}

async function accounts(root) {
  const statuses = { active: "Đang hoạt động", inactive: "Đã vô hiệu hóa", unlinked: "Chưa liên kết Auth" };
  const access = {
    student: "Đọc học liệu được phép và quản lý dữ liệu học tập của mình.",
    teacher: "Quản lý lớp và học liệu do tài khoản phụ trách.",
    admin: "Quản lý tài khoản, danh mục, tài nguyên, xét duyệt và cấu hình công khai.",
  };
  const profileStatus = ({ auth_user_id, is_active }) => !auth_user_id ? "unlinked" : is_active ? "active" : "inactive";
  const canManage = (profile) => profile.auth_user_id && profile.role !== "admin";
  let profiles = [];
  let byTeacher = new Map();
  root.innerHTML = '<div class="actions">' + button("Thêm tài khoản", "data-create", "primary") + '</div>' +
    '<div class="filters">' + field("Tìm tài khoản", "search", "", "search") +
    select("Vai trò", "account-role", option("", "Tất cả vai trò") + filterChoices(roles)) +
    select("Trạng thái", "account-status", option("", "Tất cả trạng thái") + filterChoices(statuses)) +
    '</div><div class="stack" data-rows></div>';
  const list = root.querySelector("[data-rows]");
  const search = root.querySelector("[name=search]");
  const role = root.querySelector("[name=account-role]");
  const status = root.querySelector("[name=account-status]");

  async function reload() {
    const [rows, classes] = await Promise.all([
      readAdminRows("profiles", { select: "id,auth_user_id,name,email,role,is_active,created_at,updated_at",
        order: "name.asc,id.asc" }),
      readAdminRows("classes", { select: "teacher_id,name", status: "eq.open", order: "name.asc,id.asc" }),
    ]);
    profiles = rows;
    byTeacher = new Map();
    for (const group of classes) {
      if (!byTeacher.has(group.teacher_id)) byTeacher.set(group.teacher_id, []);
      byTeacher.get(group.teacher_id).push(group.name);
    }
    renderList();
  }

  async function updateProfile(profile, name, nextRole, active) {
    await callAdmin("cloud_admin_update_profile", {
      p_id: profile.id, p_name: name, p_role: nextRole, p_active: active, p_previous_update: profile.updated_at,
    });
    return reload;
  }

  function editProfile(profile) {
    dialog("Sửa tài khoản", field("Tên hiển thị", "name", profile.name, "text", 'required minlength="2" maxlength="100"') +
      field("Email", "email", profile.email, "email", "readonly") + choice("role", profile.role) +
      '<label class="check"><input type="checkbox" name="active"' + (profile.is_active ? ' checked' : '') + '> Đang hoạt động</label>',
    (form) => updateProfile(profile, value(form, "name"), value(form, "role"), form.elements.active.checked), "Lưu tài khoản");
  }

  function toggleProfile(profile) {
    const enable = !profile.is_active;
    const label = enable ? "Kích hoạt lại" : "Vô hiệu hóa";
    dialog(label + " tài khoản", '<p>' + (enable ? "Cho phép " : "Ngăn ") + '<strong>' + esc(profile.email) +
      '</strong> đăng nhập.</p>', () => updateProfile(profile, profile.name, profile.role, enable), label, !enable);
  }

  function showProfile(profile) {
    const entries = [
      ["Tên hiển thị", profile.name], ["Email", profile.email], ["Vai trò", roles[profile.role]],
      ["Trạng thái", statuses[profileStatus(profile)]], ["Quyền truy cập", access[profile.role]],
      ["Lớp đang phụ trách", byTeacher.get(profile.id)?.join(", ") || "Không có"],
      ["Ngày tạo", date(profile.created_at)], ["Cập nhật gần nhất", date(profile.updated_at)],
    ];
    dialog("Chi tiết tài khoản", '<dl class="admin-detail-list">' + entries.map(([label, text]) =>
      '<div><dt>' + esc(label) + '</dt><dd>' + esc(text || "—") + '</dd></div>').join("") + '</dl>' +
      (canManage(profile) ? "" : '<p>' + badge("Chỉ đọc") + '</p>'));
  }

  function renderList() {
    const query = filterText(search.value);
    const matches = profiles.filter((profile) => (!role.value || role.value === profile.role) &&
      (!status.value || status.value === profileStatus(profile)) &&
      filterText(profile.name + " " + profile.email).includes(query));
    list.innerHTML = matches.map((profile, index) => {
      const count = byTeacher.get(profile.id)?.length || 0;
      const detail = [profile.email, roles[profile.role], statuses[profileStatus(profile)],
        count ? count + " lớp đang phụ trách" : ""].filter(Boolean).join(" · ");
      const show = button("Xem chi tiết", 'data-account-detail data-entry="' + index + '"');
      const edit = canManage(profile) ? button("Sửa tài khoản", 'data-account-edit data-entry="' + index + '"') +
        button(profile.is_active ? "Vô hiệu hóa" : "Kích hoạt lại", 'data-account-toggle data-entry="' + index + '"',
          profile.is_active ? "danger-outline" : "secondary") : badge("Chỉ đọc");
      return row(profile.name, detail, show + edit);
    }).join("") || empty("Không tìm thấy tài khoản.");
    actionList(list, "[data-account-detail]", matches, showProfile);
    actionList(list, "[data-account-edit]", matches, editProfile);
    actionList(list, "[data-account-toggle]", matches, toggleProfile);
  }

  root.querySelector("[data-create]").onclick = () => dialog("Thêm tài khoản",
    field("Tên hiển thị", "name", "", "text", 'required minlength="2" maxlength="100"') +
    field("Email", "email", "", "email", 'required maxlength="254" autocomplete="off"') +
    choice("role", "student") +
    field("Mật khẩu ban đầu", "password", "", "password", 'required minlength="12" maxlength="72" autocomplete="new-password"'),
  async (form) => {
    await createCloudAccount({ name: value(form, "name"), email: value(form, "email"),
      role: value(form, "role"), password: form.elements.password.value });
    form.elements.password.value = "";
    return reload;
  }, "Tạo tài khoản");
  search.oninput = renderList;
  role.onchange = renderList;
  status.onchange = renderList;
  await reload();
}

async function taxonomy(root, refresh) {
  const [systems, subdivisions, organs] = await Promise.all([
    readAdminRows("body_systems", { select: "id,name_vi,name_en,summary,display_order,is_public,archived_at,updated_at", order: "display_order.asc,id.asc" }),
    readAdminRows("system_subdivisions", { select: "id,system_id,name_vi,archived_at,updated_at", order: "name_vi.asc,id.asc" }),
    readAdminRows("organs", { select: "id,name_vi,name_en,description_vi,location_vi,function_vi,system_id,system_ids,memberships,updated_at", order: "name_vi.asc,id.asc" }),
  ]);
  const systemName = new Map(systems.map((item) => [item.id, item.name_vi]));
  const params = new URLSearchParams(location.search);
  const selectedSystem = systems.find((item) => item.id === params.get("system")) || systems[0];
  const organsFor = (system) => organs.filter((item) =>
    item.system_id === system.id || item.system_ids.includes(system.id));
  const topicsFor = (system) => subdivisions.filter((item) => item.system_id === system.id);
  const systemOrgans = selectedSystem ? organsFor(selectedSystem) : [];
  root.innerHTML = section("Hệ cơ quan",
    button("Thêm hệ", "data-system-new", "primary") + '<div class="stack">' +
    systems.map((item, index) => row(item.name_vi,
      (item.archived_at ? "Đã lưu trữ" : item.is_public ? "Công khai" : "Đang ẩn") +
      ' · ' + organsFor(item).length + ' cơ quan · ' + topicsFor(item).length + ' đề mục',
      button("Xem chi tiết", 'data-system-detail data-entry="' + index + '"') +
      button(item.archived_at ? "Khôi phục / sửa" : "Sửa hệ", 'data-system-edit data-entry="' + index + '"') +
      (item.archived_at ? '' : button("Lưu trữ", 'data-system-archive data-entry="' + index + '"', "danger-outline")) +
      link("admin-body-system-config", "Xem cơ quan", { source: "cloud", system: item.id }))).join("") + '</div>') +
    section("Đề mục và cơ quan" + (selectedSystem ? " · " + selectedSystem.name_vi : ""),
      selectedSystem ? (selectedSystem.archived_at ? '' : '<div class="actions">' + button("Thêm đề mục", "data-subdivision-new") +
        button("Thêm cơ quan", "data-organ-new", "primary") + '</div>') +
        '<div class="stack">' + subdivisions.map((item, index) => item.system_id !== selectedSystem.id ? "" :
          row(item.name_vi, item.archived_at ? "Đã lưu trữ" : systemName.get(item.system_id),
            button("Sửa đề mục", 'data-subdivision-edit data-entry="' + index + '"') +
            button(item.archived_at ? "Kích hoạt lại" : "Lưu trữ đề mục", 'data-subdivision-archive data-entry="' + index + '"',
              item.archived_at ? "secondary" : "danger-outline"))
        ).join("") + systemOrgans.map((item, index) => row(item.name_vi, item.description_vi,
          button("Sửa thông tin cơ quan", 'data-organ-edit data-entry="' + index + '"'))).join("") + '</div>'
        : empty("Chọn một hệ cơ quan."));

  async function showSystemDetails(system) {
    const modal = dialog("Chi tiết " + system.name_vi, '<div class="admin-system-detail" data-taxonomy-detail><p role="status">Đang tải học liệu…</p></div>');
    modal.classList.add("admin-detail-dialog", "admin-scroll-dialog");
    const detail = modal.querySelector("[data-taxonomy-detail]");
    try {
      const [registered, legacy, versions] = await Promise.all([
        listResources(),
        readAdminRows("organ_models", { select: "id,organ_id,title,kind,author,license,status", order: "title.asc" }),
        readAdminRows("content_versions", { select: "id,organ_id,resources,svg", content_type: "eq.organ",
          state: "eq.published", order: "version_number.asc" }),
      ]);
      if (!modal.open) return;
      const entries = organsFor(system);
      const topics = topicsFor(system);
      const organIds = new Set(entries.map((entry) => entry.id));
      const legacyById = new Map(legacy.map((entry) => [entry.id, entry]));
      const registeredById = new Map(registered.map((entry) => [entry.id, entry]));
      const registeredByAlias = new Map(registered.filter((entry) => entry.legacy_model_id)
        .map((entry) => [entry.legacy_model_id, entry]));
      const groups = new Map();
      const previews = [];
      const addAsset = (organId, asset, preview) => {
        if (!groups.has(organId)) groups.set(organId, new Map());
        groups.get(organId).set(asset.id, { asset, preview });
      };
      for (const asset of registered) {
        if (organIds.has(asset.organ_id)) addAsset(asset.organ_id, asset, asset);
      }
      for (const asset of legacy) {
        if (!organIds.has(asset.organ_id) || registeredByAlias.has(asset.id)) continue;
        const preview = asset.status === "ready" && isPublicSample(asset.id) ? {
          ...asset, legacy_model_id: asset.id, resource_type: asset.kind === "svg" ? "image" : asset.kind === "model" ? "glb" : asset.kind,
        } : null;
        addAsset(asset.organ_id, asset, preview);
      }
      for (const version of versions) {
        if (!organIds.has(version.organ_id)) continue;
        const links = [...(version.resources || []), ...(version.svg ? [version.svg] : [])];
        const direct = await lessonResources(null, links, false, { linkedOnly: true });
        for (const entry of links) {
          const resource = registeredById.get(entry.id) || registeredByAlias.get(entry.assetId);
          const model = legacyById.get(entry.assetId);
          const bundle = entry.partFiles?.length && prepareModelBundle(entry, version.id);
          const preview = resource || bundle || (model?.status === "archived" ? null :
            direct.find((item) => item.id === entry.id));
          if (!(resource || model || preview)) continue;
          const asset = { ...(resource || model || preview), title: entry.title || (resource || model || preview).title };
          addAsset(version.organ_id, asset, preview);
        }
      }
      if (!modal.open) return;
      const typeNames = { glb: "Mô hình 3D", usdz: "Mô hình USDZ", model: "Mô hình 3D", svg: "Sơ đồ",
        image: "Ảnh", pdf: "PDF", video: "Video" };
      const statusNames = { archived: "Đã lưu trữ", draft: "Bản nháp", published: "Đã xuất bản", ready: "Sẵn sàng",
        pending: "Chờ duyệt", rejected: "Đã từ chối" };
      const visibility = system.archived_at ? "Đã lưu trữ" : system.is_public ? "Đang công khai" : "Ẩn công khai";
      const metrics = [[entries.length, "Cơ quan"], [topics.filter((item) => !item.archived_at).length, "Đề mục đang dùng"],
        [new Set(Array.from(groups.values()).flatMap((group) => Array.from(group.keys()))).size, "Tài nguyên liên quan"],
        [system.display_order, "Thứ tự hiển thị"]];
      const topicCards = topics.map((topic) =>
        '<article class="admin-system-topic-card"><div><strong>' + esc(topic.name_vi) + '</strong></div><span>' +
        entries.filter((entry) => entry.memberships.some((membership) => membership.subdivisionId === topic.id)).length +
        ' cơ quan</span>' + (topic.archived_at ? badge("Đã lưu trữ", "muted") : '') + '</article>').join("");
      const organCards = entries.map((entry) => {
        const related = Array.from(groups.get(entry.id)?.values() || []);
        const tags = topics.filter((topic) => entry.memberships.some((membership) => membership.subdivisionId === topic.id));
        const media = related.map(({ asset, preview }) => {
          const type = asset.resource_type || asset.kind;
          const previewIndex = preview ? previews.push({ ...preview, title: asset.title }) - 1 : null;
          return '<li><div><strong>' + esc(asset.title) + '</strong><small>' +
            [typeNames[type], asset.author, asset.license].filter(Boolean).map(esc).join(" · ") + '</small>' +
            (preview ? button("Xem tài nguyên", 'data-taxonomy-resource="' + previewIndex + '"') : '') +
            '</div>' + badge(statusNames[asset.status] || "Đã xuất bản", asset.status === "archived" ? "muted" : "") + '</li>';
        }).join("");
        return '<article class="admin-system-organ-card"><header><div><h4>' + esc(entry.name_vi) + '</h4>' +
          (entry.name_en ? '<small>' + esc(entry.name_en) + '</small>' : '') + '</div></header>' +
          (entry.description_vi || entry.location_vi || entry.function_vi
            ? '<p>' + esc(entry.description_vi || entry.location_vi || entry.function_vi) + '</p>' : '') +
          (tags.length ? '<div class="admin-system-tags">' + tags.map((topic) => '<span>' + esc(topic.name_vi) + '</span>').join("") + '</div>' : '') +
          '<section><h5>Tài nguyên liên quan <span>' + related.length + '</span></h5>' +
          (media ? '<ul class="admin-organ-resource-list">' + media + '</ul>' : '') + '</section></article>';
      }).join("");
      detail.innerHTML = '<section class="admin-system-intro"><div><h3>' + esc(system.name_vi) +
        (system.name_en ? '<small>' + esc(system.name_en) + '</small>' : '') + '</h3>' +
        (system.summary ? '<p>' + esc(system.summary) + '</p>' : '') + '</div>' +
        badge(visibility, system.archived_at ? "muted" : system.is_public ? "good" : "warn") + '</section>' +
        '<div class="admin-system-metrics">' + metrics.map(([number, name]) =>
          '<div><strong>' + esc(number) + '</strong><span>' + esc(name) + '</span></div>').join("") + '</div>' +
        '<p class="admin-system-updated">Cập nhật gần nhất · ' + esc(date(system.updated_at)) + '</p>' +
        '<section><h3>Đề mục và chủ đề</h3><div class="admin-system-topic-list">' + (topicCards || empty("Hệ chưa có đề mục.")) + '</div></section>' +
        '<section><h3>Cơ quan thuộc hệ</h3><div class="admin-system-organ-grid">' + (organCards || empty("Hệ chưa có cơ quan.")) + '</div></section>' +
        '<div class="actions">' + button("Chỉnh sửa hệ", "data-detail-edit-system") +
        (system.archived_at ? '' : button("Thêm cơ quan", "data-detail-add-organ")) + '</div>';
      detail.querySelector("[data-detail-edit-system]").onclick = () => { modal.close(); editSystem(system); };
      detail.querySelector("[data-detail-add-organ]")?.addEventListener("click", () => { modal.close(); editOrgan(null, system); });
      detail.querySelectorAll("[data-taxonomy-resource]").forEach((control) => {
        control.onclick = () => openLessonMedia(previews[Number(control.dataset.taxonomyResource)], control);
      });
    } catch (error) {
      detail.textContent = error.message || "Chưa tải được học liệu.";
    }
  }

  function editOrgan(item, system) {
    const editingTopic = item?.memberships.find((membership) => membership.systemId === system.id);
    const topicOptions = option("", "Chưa phân đề mục", editingTopic?.subdivisionId) +
      topicsFor(system).filter((topic) => !topic.archived_at || topic.id === editingTopic?.subdivisionId)
        .map((topic) => option(topic.id, topic.name_vi, editingTopic?.subdivisionId)).join("");
    dialog(item ? "Sửa cơ quan" : "Thêm cơ quan",
      field("Tên cơ quan", "name", item?.name_vi, "text", 'required minlength="2" maxlength="100"') +
      field("Tên tiếng Anh", "english", item?.name_en, "text", 'maxlength="100"') +
      select("Đề mục", "subdivision", topicOptions) +
      textarea("Mô tả", "description", item?.description_vi, 'maxlength="1000"') +
      textarea("Vị trí", "location", item?.location_vi, 'maxlength="1000"') +
      textarea("Chức năng", "function", item?.function_vi, 'maxlength="1000"') +
      (item ? '<label class="check"><input type="checkbox" name="included" checked> Thuộc hệ ' + esc(system.name_vi) + '</label>' : ''),
      async (form) => {
        if (item && !form.elements.included.checked) {
          const remaining = [...new Set([item.system_id, ...item.system_ids])].filter((id) => id && id !== system.id);
          await saveRow("organs", item, {
            system_id: remaining[0] || null,
            system_ids: remaining,
            memberships: item.memberships.filter((membership) => membership.systemId !== system.id),
          });
          return refresh;
        }
        const name = value(form, "name");
        if (name !== item?.name_vi && organsFor(system).some((entry) => entry.id !== item?.id &&
          entry.name_vi.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"))) {
          throw new ApiError("Tên cơ quan đã tồn tại trong hệ.", { status: 409 });
        }
        const subdivisionId = value(form, "subdivision") || null;
        const memberships = [...(item?.memberships || [])];
        if (subdivisionId !== (editingTopic?.subdivisionId || null) || !item) {
          const membership = { ...(editingTopic || { systemId: system.id, role: item?.system_id && item.system_id !== system.id ? "secondary" : "primary" }),
            subdivisionId };
          if (editingTopic) memberships[memberships.indexOf(editingTopic)] = membership;
          else memberships.push(membership);
        }
        await saveRow("organs", item, {
          ...(item ? {} : { id: "organ." + crypto.randomUUID(), kind: "organ", system_id: system.id, system_ids: [system.id] }),
          name_vi: name, name_en: value(form, "english") || null, description_vi: value(form, "description"),
          location_vi: value(form, "location"), function_vi: value(form, "function"), memberships,
        });
        return refresh;
      }, "Lưu cơ quan");
  }
  function editSystem(item) {
    dialog(item ? "Sửa hệ cơ quan" : "Thêm hệ cơ quan",
      field("Tên hệ", "name", item?.name_vi, "text", 'required minlength="2" maxlength="100"') +
      field("Tên tiếng Anh", "english", item?.name_en, "text", 'maxlength="100"') +
      textarea("Mô tả", "summary", item?.summary, 'maxlength="1000"') +
      field("Thứ tự", "order", item?.display_order ?? 0, "number", 'required min="0" max="999"') +
      '<label class="check"><input type="checkbox" name="visible"' + (item?.is_public !== false ? ' checked' : "") + '> Công khai</label>' +
      (item ? '<label class="check"><input type="checkbox" name="archived"' + (item.archived_at ? ' checked' : '') + '> Lưu trữ hệ</label>' : ''),
    async (form) => {
      const archived = Boolean(form.elements.archived?.checked);
      await saveRow("body_systems", item, {
        ...(item ? {} : { id: "system." + crypto.randomUUID() }),
        name_vi: value(form, "name"), name_en: value(form, "english") || null, summary: value(form, "summary"),
        display_order: Number(value(form, "order")), archived_at: archived ? item.archived_at || new Date().toISOString() : null,
        is_public: !archived && form.elements.visible.checked,
      });
      return refresh;
    }, "Lưu hệ");
  }
  function editSubdivision(item) {
    dialog(item ? "Sửa đề mục" : "Thêm đề mục",
      field("Tên đề mục", "name", item?.name_vi, "text", 'required minlength="2" maxlength="100"') +
      (item ? '<label class="check"><input type="checkbox" name="archived"' + (item.archived_at ? ' checked' : '') + '> Lưu trữ đề mục</label>' : ''),
    async (form) => {
      await saveRow("system_subdivisions", item, {
        ...(item ? {} : { id: "subdivision." + crypto.randomUUID(), system_id: selectedSystem.id }),
        name_vi: value(form, "name"),
        archived_at: form.elements.archived?.checked ? item.archived_at || new Date().toISOString() : null,
      });
      return refresh;
    }, "Lưu đề mục");
  }
  root.querySelector("[data-system-new]").onclick = () => editSystem(null);
  root.querySelector("[data-subdivision-new]")?.addEventListener("click", () => editSubdivision(null));
  root.querySelector("[data-organ-new]")?.addEventListener("click", () => editOrgan(null, selectedSystem));
  actionList(root, "[data-system-detail]", systems, showSystemDetails);
  actionList(root, "[data-system-archive]", systems, (item) => dialog("Lưu trữ hệ cơ quan",
    '<p>Lưu trữ «' + esc(item.name_vi) + '»?</p>', async () => {
      await saveRow("body_systems", item, { archived_at: new Date().toISOString(), is_public: false });
      return refresh;
    }, "Lưu trữ", true));
  actionList(root, "[data-system-edit]", systems, editSystem);
  actionList(root, "[data-subdivision-edit]", subdivisions, editSubdivision);
  actionList(root, "[data-subdivision-archive]", subdivisions, (item) => {
    const archive = !item.archived_at;
    const action = archive ? "Lưu trữ" : "Kích hoạt lại";
    dialog(action + " đề mục", '<p>' + action + ' «' + esc(item.name_vi) + '»?</p>', async () => {
      await saveRow("system_subdivisions", item, { archived_at: archive ? new Date().toISOString() : null });
      return refresh;
    }, action, archive);
  });
  actionList(root, "[data-organ-edit]", systemOrgans, (item) => editOrgan(item, selectedSystem));
}

async function openContentReview(id, refresh) {
  const { review, versions, pinned } = await callAdmin("cloud_admin_review_context", { p_request: id });
  const byId = new Map(versions.map((version) => [version.id, version]));
  const current = byId.get(review.version_id);
  if (!current) throw new ApiError("Không tìm thấy phiên bản yêu cầu.", { status: 404 });
  const previous = byId.get(review.compared_version_id);
  showReview({ ...review, kind: "content", title: current.title }, byId, refresh,
    reviewComparison(previous, current, pinned));
}

function showReview(item, versions, refresh, comparison = "") {
  const note = item.kind === "content" ? item.review_reason : item.note;
  const details = '<p>' + esc(note || reviewStatuses[item.status] || item.status) + '</p>' +
    (item.response_vi ? '<p>' + esc(item.response_vi) + '</p>' : "") +
    reviewVersion(versions.get(item.version_id)) + comparison +
    (versions.has(item.compared_version_id) ? '<details><summary>Phiên bản trước</summary>' +
      reviewVersion(versions.get(item.compared_version_id)) + '</details>' : "");
  const decide = async (form) => {
    await callAdmin("cloud_admin_decide_review", {
      p_kind: item.kind, p_id: item.id, p_approve: value(form, "decision") === "approve", p_note: value(form, "note"),
    });
    return refresh;
  };
  const modal = item.status !== "pending" ? dialog(item.title || "Học liệu", details) :
    dialog(item.title || "Học liệu", details +
      select("Quyết định", "decision", option("approve", item.kind === "content" ? "Xuất bản" : "Tiếp nhận") + option("reject", "Từ chối")) +
      textarea("Phản hồi", "note", "", 'maxlength="1000"'), decide, "Lưu quyết định");
  bindReviewMedia(modal, versions);
}

const filterChoices = (values, selected) =>
  Object.entries(values).map(([key, label]) => option(key, label, selected)).join("");
const blankFilter = (name, value) =>
  '<input type="hidden" name="' + name + '" value="' + esc(value) + '">';

async function reviews(root, refresh) {
  const filter = new URLSearchParams(location.search);
  const status = filter.get("status");
  const type = filter.get("type");
  const kind = Object.hasOwn(coverageTypes, type) ? type : null;
  const historyFilter = filter.get("history");
  const decision = Object.hasOwn(reviewDecisions, historyFilter) ? historyFilter : null;
  const offset = Number(filter.get("offset"));
  const pageOffset = Number.isSafeInteger(offset) && offset > 0 && offset <= 2147483647 - historyPageSize ? offset : 0;
  const systems = await readAdminRows("body_systems", { select: "id,name_vi", order: "display_order.asc,id.asc" });
  const system = systems.find(({ id }) => id === filter.get("system"))?.id || null;
  const constraints = status && Object.hasOwn(reviewStatuses, status) ? { status: "eq." + status } : {};
  const filters = { p_system: system, p_kind: kind };
  const [content, suggestions, history, published] = await Promise.all([
    readAdminRows("moderation_requests", { select: "id,status,version:content_versions!moderation_requests_version_id_fkey(title)",
      order: "created_at.desc,id.asc", limit: "100", status: "eq.pending", ...constraints }),
    readAdminRows("topic_suggestions", { assignee_id: "is.null", select: suggestionSelect,
      order: "created_at.desc,id.asc", limit: "100", ...constraints }),
    callAdmin("cloud_admin_review_history", { ...filters, p_decision: decision, p_offset: pageOffset }),
    system || kind ? callAdmin("cloud_admin_published_coverage", filters) : [],
  ]);
  const filterLink = { system, type: kind, history: decision, status };
  const historyActions = (pageOffset > 0 || history.length > historyPageSize) ?
    '<nav class="actions" aria-label="Trang lịch sử duyệt">' +
    (pageOffset > 0 ? link("admin-review-queue", "Trang trước", { ...filterLink, offset: Math.max(0, pageOffset - historyPageSize) }) : "") +
    (history.length > historyPageSize ? link("admin-review-queue", "Trang sau", { ...filterLink, offset: pageOffset + historyPageSize }) : "") +
    '</nav>' : "";
  const historyTable = table(["Học liệu", "Quyết định", "Người xử lý", "Ngày", "Lý do", "Phiên bản"],
    history.slice(0, historyPageSize).map((entry, index) => [
      esc(entry.title) + " · Bản " + esc(entry.version_number),
      badge(reviewDecisions[entry.status]), esc(entry.actor || "—"), esc(date(entry.decided_at)),
      esc(entry.review_reason || "—"), button("Xem phiên bản", 'data-history-review data-entry="' + index + '"'),
    ]));
  const historyForm = '<form method="get" class="filters">' + blankFilter("status", status) +
    select("Hệ cơ quan", "system", option("", "Tất cả hệ") + systems.map((item) =>
      option(item.id, item.name_vi, system)).join("")) +
    select("Học liệu", "type", option("", "Tất cả loại") + filterChoices(coverageTypes, kind)) +
    select("Quyết định", "history", option("", "Tất cả quyết định") + filterChoices(reviewDecisions, decision)) +
    '<button>Áp dụng</button></form>';
  const coverageTable = system || kind ? section("Học liệu đã xuất bản", published.length ?
    table(["Học liệu", "Loại", "Bản", "Chi tiết"], published.map((item, index) => [
      esc(item.title), esc(coverageTypes[item.content_type]), esc(item.version_number),
      button("Xem chi tiết", 'data-published-review data-entry="' + index + '"'),
    ])) : empty("Chưa có học liệu đã duyệt theo bộ lọc.")) : "";
  const queue = '<form method="get" class="filters">' + blankFilter("system", system) + blankFilter("type", kind) +
    blankFilter("history", decision) + select("Trạng thái", "status", option("", "Mặc định") +
      filterChoices(reviewStatuses, status)) + '<button>Áp dụng</button></form>';
  const items = [
    ...content.map((item) => ({ ...item, kind: "content", title: item.version?.title })),
    ...suggestions.map((item) => ({ ...item, kind: "suggestion", title: item.requested_name })),
  ];
  root.innerHTML = section("Hàng đợi và đề xuất", queue + '<div class="stack">' +
    (items.map((item, index) => row(item.title || "Học liệu", reviewStatuses[item.status] || item.status,
      button("Xem chi tiết", 'data-queue-review data-entry="' + index + '"'))).join("") ||
      empty("Chưa có yêu cầu xét duyệt.")) + '</div>') + coverageTable +
    section("Lịch sử duyệt học liệu", historyForm + (history.length ? historyTable :
      empty("Chưa có quyết định phù hợp.")) + historyActions);
  for (const [selector, entries] of [["[data-queue-review]", items], ["[data-history-review]", history]]) {
    for (const control of root.querySelectorAll(selector)) {
      control.onclick = () => run(control, async () => {
        const item = entries[Number(control.dataset.entry)];
        if (item.kind === "suggestion") return showReview(item, new Map(), refresh);
        await openContentReview(item.id, refresh);
      });
    }
  }
  actionList(root, "[data-published-review]", published, (version) => {
    showReview({ title: version.title, version_id: version.id, status: "published" },
      new Map([[version.id, version]]), refresh);
  });
}

const screens = {
  "admin-dashboard": dashboard, "admin-user-management": accounts,
  "admin-body-system-config": taxonomy, "admin-review-queue": reviews, "admin-system-settings": publicSettings,
};

export async function mountCloudAdmin(page) {
  const root = document.querySelector("#role-main");
  async function refresh() {
    root.innerHTML = '<p role="status">Đang tải dữ liệu quản trị…</p>';
    try {
      root.innerHTML = (page === "admin-dashboard" ? heading("Bảng điều khiển quản trị",
        "Theo dõi tài khoản, danh mục và nội dung đang chờ xử lý.") : heading(pages[page])) + '<div class="stack" data-admin-body></div>';
      await screens[page](root.querySelector("[data-admin-body]"), refresh);
    } catch (error) {
      if (error.status === 401) {
        await classroomSignOut();
        redirectToRoleLogin();
        return;
      }
      root.innerHTML = heading("Chưa tải được dữ liệu quản trị", error.message, button("Thử lại", "data-retry"));
      root.querySelector("[data-retry]").onclick = refresh;
    }
  }
  await refresh();
}
