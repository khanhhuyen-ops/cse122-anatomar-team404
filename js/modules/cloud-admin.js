import { badge, button, date, dialog, empty, esc, feedback, field, filterText, formError, heading, redirectToRoleLogin, link, option, run, select, textarea, value } from "./role-ui.js";
import { classroomSignOut } from "../services/classroom-service.js";
import { callAdmin, createCloudAccount, readAdminRows, saveAdminRow } from "../services/cloud-admin-service.js";
import { ApiError } from "../services/http-client.js";
import { lessonResources, openLessonMedia, prepareModelBundle } from "./lesson-media.js";
import { table } from "./assignment-pages.js";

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
const reviewSelect = "id,content_type,version_id,compared_version_id,status,decided_at,review_reason";
const suggestionSelect = "id,requested_name,note,status,response_vi,decided_at";
const versionSelect = "id,title,state,visibility,version_number,organ_id,location,function_text,anatomy,questions,cards,resources";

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
        const suggestion = entry.kind === "suggestion";
        const [item] = await readAdminRows(suggestion ? "topic_suggestions" : "moderation_requests", {
          id: "eq." + entry.id, select: suggestion ? suggestionSelect : reviewSelect,
        });
        if (!item) throw new ApiError("Không tìm thấy mục cần xem.", { status: 404 });
        const record = reviewRecord(item, entry.kind, await loadReviewVersions([item]));
        showReview(record, record.versions, refresh);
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
      ).join("") + '</dl>' + (asset.editable ? link("admin-model-library", "Mở tài nguyên", { resource: asset.id }) : ""));
    };
  }
}

async function accounts(root, refresh) {
  const profiles = await readAdminRows("profiles", {
    select: "id,auth_user_id,name,email,role,is_active,updated_at", order: "name.asc,id.asc",
  });
  root.innerHTML = '<div class="actions">' + button("Thêm tài khoản", "data-create", "primary") + '</div>' +
    field("Tìm tài khoản", "search", "", "search") + '<div class="stack" data-rows></div>';
  const list = root.querySelector("[data-rows]");
  const search = root.querySelector("[name=search]");
  function renderList() {
    const query = filterText(search.value);
    list.innerHTML = profiles.map((profile, index) => {
      if (!filterText(profile.name + " " + profile.email).includes(query)) return "";
      const label = roles[profile.role] + " · " + (profile.auth_user_id
        ? profile.is_active ? "Đang hoạt động" : "Vô hiệu hóa" : "Hồ sơ mẫu");
      return row(profile.name, profile.email + " · " + label, profile.auth_user_id && profile.role !== "admin"
        ? button("Sửa tài khoản", 'data-entry="' + index + '"') : "");
    }).join("") || empty("Không tìm thấy tài khoản.");
    actionList(list, "[data-entry]", profiles, (profile) =>
      dialog("Sửa tài khoản", field("Tên hiển thị", "name", profile.name, "text", 'required minlength="2" maxlength="100"') +
        choice("role", profile.role) +
        '<label class="check"><input type="checkbox" name="active"' + (profile.is_active ? ' checked' : '') + '> Đang hoạt động</label>',
      async (form) => {
        await callAdmin("cloud_admin_update_profile", {
          p_id: profile.id, p_name: value(form, "name"), p_role: value(form, "role"),
          p_active: form.elements.active.checked, p_previous_update: profile.updated_at,
        });
        return refresh;
      }, "Lưu tài khoản"));
  }
  root.querySelector("[data-create]").onclick = () => dialog("Thêm tài khoản sinh viên",
    field("Tên hiển thị", "name", "", "text", 'required minlength="2" maxlength="100"') +
    field("Email", "email", "", "email", 'required maxlength="254" autocomplete="off"') +
    field("Mật khẩu ban đầu", "password", "", "password", 'required minlength="12" maxlength="72" autocomplete="new-password"'),
  async (form) => {
    await createCloudAccount({ name: value(form, "name"), email: value(form, "email"), password: form.elements.password.value });
    form.elements.password.value = "";
    return refresh;
  }, "Tạo tài khoản");
  search.oninput = renderList;
  renderList();
}

async function taxonomy(root, refresh) {
  const [systems, subdivisions, organs] = await Promise.all([
    readAdminRows("body_systems", { select: "id,name_vi,name_en,summary,display_order,is_public,archived_at,updated_at", order: "display_order.asc,id.asc" }),
    readAdminRows("system_subdivisions", { select: "id,system_id,name_vi,archived_at,updated_at", order: "name_vi.asc,id.asc" }),
    readAdminRows("organs", { select: "id,name_vi,description_vi,location_vi,function_vi,system_id,system_ids,updated_at", order: "name_vi.asc,id.asc" }),
  ]);
  const systemName = new Map(systems.map((item) => [item.id, item.name_vi]));
  const params = new URLSearchParams(location.search);
  const selectedSystem = systems.find((item) => item.id === params.get("system")) || systems[0];
  const systemOrgans = organs.filter((item) => item.system_id === selectedSystem?.id || item.system_ids?.includes(selectedSystem?.id));
  root.innerHTML = section("Hệ cơ quan",
    button("Thêm hệ", "data-system-new", "primary") + '<div class="stack">' +
    systems.map((item, index) => row(item.name_vi,
      item.archived_at ? "Đã lưu trữ" : item.is_public ? "Công khai" : "Đang ẩn",
      button("Sửa hệ", 'data-system-edit data-entry="' + index + '"') +
      link("admin-body-system-config", "Xem cơ quan", { source: "cloud", system: item.id }))).join("") + '</div>') +
    section("Đề mục và cơ quan" + (selectedSystem ? " · " + selectedSystem.name_vi : ""),
      selectedSystem ? button("Thêm đề mục", "data-subdivision-new") +
        '<div class="stack">' + subdivisions.map((item, index) => item.system_id !== selectedSystem.id ? "" :
          row(item.name_vi, item.archived_at ? "Đã lưu trữ" : systemName.get(item.system_id), button("Sửa đề mục", 'data-subdivision-edit data-entry="' + index + '"'))
        ).join("") + systemOrgans.map((item, index) => row(item.name_vi, item.description_vi,
          button("Sửa thông tin cơ quan", 'data-organ-edit data-entry="' + index + '"'))).join("") + '</div>'
        : empty("Chọn một hệ cơ quan."));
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
  actionList(root, "[data-system-edit]", systems, editSystem);
  actionList(root, "[data-subdivision-edit]", subdivisions, editSubdivision);
  actionList(root, "[data-organ-edit]", systemOrgans, (item) => dialog("Sửa cơ quan",
    field("Tên cơ quan", "name", item.name_vi, "text", 'required maxlength="100"') +
    textarea("Mô tả", "description", item.description_vi, 'maxlength="1000"') +
    textarea("Vị trí", "location", item.location_vi, 'maxlength="1000"') +
    textarea("Chức năng", "function", item.function_vi, 'maxlength="1000"'), async (form) => {
      await saveRow("organs", item, {
        name_vi: value(form, "name"), description_vi: value(form, "description"), location_vi: value(form, "location"),
        function_vi: value(form, "function"),
      });
      return refresh;
    }, "Lưu cơ quan"));
}

function publicChoice(entries, chosen, name) {
  const order = new Map(chosen.map((id, index) => [id, index]));
  return [...entries].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || a.label.localeCompare(b.label, "vi"))
    .map((entry) => '<label class="check"><input type="checkbox" name="' + name + '" value="' + esc(entry.id) + '"' +
      (order.has(entry.id) ? ' checked' : '') + '> ' + esc(entry.label) + '</label>').join("");
}

async function settings(root, refresh) {
  const [settings, systems, organs, assets] = await Promise.all([
    readAdminRows("public_settings", { id: "eq.default", select: "*" }),
    readAdminRows("body_systems", { is_public: "eq.true", archived_at: "is.null", select: "id,name_vi" }),
    readAdminRows("organs", { select: "id,name_vi" }),
    readAdminRows("organ_models", { status: "eq.ready", public_use_allowed: "eq.true", select: "id,title" }),
  ]);
  const current = settings[0];
  if (!current) throw new Error("Thiếu cấu hình công khai mặc định.");
  const groups = [
    ["Hệ nổi bật", "systems", systems.map((item) => ({ id: item.id, label: item.name_vi })), current.featured_system_ids],
    ["Cơ quan nổi bật", "organs", organs.map((item) => ({ id: item.id, label: item.name_vi })), current.featured_organ_ids],
    ["Tài nguyên mẫu", "assets", assets.map((item) => ({ id: item.id, label: item.title })), current.featured_asset_ids],
  ];
  root.innerHTML = '<form class="panel stack">' + groups.map(([label, name, entries, selected]) =>
    '<details><summary>' + esc(label) + '</summary><fieldset><legend>' + esc(label) + '</legend>' +
    publicChoice(entries, selected, name) + '</fieldset></details>').join("") +
    formError + '<button type="submit" class="primary">Lưu cấu hình</button></form>';
  const form = root.querySelector("form");
  form.onsubmit = (event) => {
    event.preventDefault();
    run(event.submitter, async () => {
      const values = new FormData(form);
      await callAdmin("cloud_admin_site_settings", {
        p_systems: values.getAll("systems"), p_organs: values.getAll("organs"),
        p_assets: values.getAll("assets"), p_previous_update: current.updated_at,
      });
      await refresh();
      feedback("Đã lưu cấu hình công khai.");
    }, form.querySelector(".form-message"));
  };
}

function reviewVersion(version) {
  if (!version) return "";
  const fields = [version.location, version.function_text, version.anatomy].filter(Boolean)
    .map((value) => '<p>' + esc(value) + '</p>').join("");
  const cards = Array.isArray(version.cards) ? version.cards.map((card) =>
    '<li><strong>' + esc(card.front) + '</strong><p>' + esc(card.back) + '</p></li>').join("") : "";
  const questions = Array.isArray(version.questions) ? version.questions.map((question) =>
    '<li><strong>' + esc(question.prompt || question.promptVi || question.question) + '</strong>' +
    (Array.isArray(question.options) ? '<ul>' + question.options.map((choice, i) => {
      const name = typeof choice === "string" ? choice : choice.label;
      const correct = typeof choice === "string" ? question.correctIndex === i : choice.id === question.correctOptionId;
      return '<li>' + esc(name) + (correct ? ' · ' + badge("Đáp án đúng", "good") : "") + '</li>';
    }).join("") + '</ul>' : "") +
    (question.explanationVi ? '<p>' + esc(question.explanationVi) + '</p>' : "") + '</li>').join("") : "";
  const mediaButtons = (version.resources || []).filter(({ kind, partFiles }) =>
    partFiles?.length || ['model', 'svg', 'image', 'pdf', 'video', 'animation'].includes(kind)).map((entry) =>
    button((entry.partFiles?.length || entry.kind === 'model' ? 'Xem mô hình 3D · ' : 'Xem tài nguyên · ') + entry.title,
      'data-review-model="' + esc(entry.id) + '" data-review-version="' + esc(version.id) + '"')).join('');
  return '<section class="panel"><h3>' + esc(version.title) + '</h3><p>Phiên bản ' +
    esc(version.version_number) + '</p>' + fields + (cards || questions ? '<ol>' + cards + questions + '</ol>' : '') +
    mediaButtons + '</section>';
}

async function loadReviewVersions(items) {
  const ids = [...new Set(items.flatMap((item) => [item.version_id, item.compared_version_id]).filter(Boolean))];
  const rows = await Promise.all(ids.map((id) => readAdminRows("content_versions", {
    id: "eq." + id, select: versionSelect,
  })));
  return new Map(rows.flat().map((entry) => [entry.id, entry]));
}

function reviewRecord(item, kind, versions) {
  return { ...item, kind, versions, title: kind === "content" ? versions.get(item.version_id)?.title : item.requested_name,
    note: kind === "content" ? item.review_reason : item.note };
}

function showReview(item, versions, refresh) {
  const details = '<p>' + esc(item.note || reviewStatuses[item.status] || item.status) + '</p>' +
    (item.kind === "suggestion" && item.response_vi ? '<p>' + esc(item.response_vi) + '</p>' : "") +
    reviewVersion(versions.get(item.version_id)) +
    (item.compared_version_id ? '<details><summary>Phiên bản trước</summary>' +
      reviewVersion(versions.get(item.compared_version_id)) + '</details>' : '');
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
  modal.querySelectorAll('[data-review-model]').forEach((control) => {
    control.onclick = () => run(control, async () => {
      const version = versions.get(control.dataset.reviewVersion);
      const entry = version?.resources?.find(({ id }) => id === control.dataset.reviewModel);
      if (!entry) return;
      const [media] = entry.partFiles?.length ? [prepareModelBundle(entry, version.id)] :
        await lessonResources(version.organ_id, [entry], true, { linkedOnly: true, versionId: version.id });
      if (media) openLessonMedia(media, control);
      else dialog('Xem tài nguyên', empty('Tài nguyên hiện chưa có bản xem trước.'));
    });
  });
}

async function reviews(root, refresh) {
  const filter = new URLSearchParams(location.search);
  if (filter.has("system") && filter.has("type")) {
    const published = await callAdmin("cloud_admin_published_coverage", {
      p_system: filter.get("system"), p_kind: filter.get("type"),
    });
    const items = published.map((version) => ({ id: version.id, version_id: version.id,
      title: version.title, status: "published", kind: "content" }));
    const versions = new Map(published.map((version) => [version.id, version]));
    root.innerHTML = '<div class="actions">' + link("admin-dashboard", "Về độ phủ học liệu") +
      link("admin-review-queue", "Mở hàng đợi duyệt") + '</div>' +
      section("Học liệu đã xuất bản", items.map((item, index) => row(item.title, coverageTypes[filter.get("type")],
        button("Xem chi tiết", 'data-entry="' + index + '"'))).join("") || empty("Hệ chưa có loại học liệu này."));
    actionList(root, "[data-entry]", items, (item) => showReview(item, versions, refresh));
    return;
  }
  const status = filter.get("status");
  const constraints = status && Object.hasOwn(reviewStatuses, status) ? { status: "eq." + status } : {};
  const [content, suggestions] = await Promise.all([
    readAdminRows("moderation_requests", { select: reviewSelect, order: "created_at.desc", limit: "100", ...constraints }),
    readAdminRows("topic_suggestions", { assignee_id: "is.null", select: suggestionSelect, order: "created_at.desc",
      limit: "100", ...constraints }),
  ]);
  const versions = await loadReviewVersions(content);
  const items = [...content.map((item) => reviewRecord(item, "content", versions)),
    ...suggestions.map((item) => reviewRecord(item, "suggestion", versions))];
  root.innerHTML = '<form method="get" class="filters">' + select("Trạng thái", "status", option("", "Tất cả") +
    Object.entries(reviewStatuses).map(([key, label]) => option(key, label, status)).join("")) + '<button>Áp dụng</button></form>' +
    '<div class="stack">' + (items.map((item, index) => row(item.title || "Học liệu", reviewStatuses[item.status] || item.status,
      button("Xem chi tiết", 'data-entry="' + index + '"'))).join("") || empty("Chưa có yêu cầu xét duyệt.")) + '</div>';
  actionList(root, "[data-entry]", items, (item) => showReview(item, versions, refresh));
}

const screens = {
  "admin-dashboard": dashboard, "admin-user-management": accounts,
  "admin-body-system-config": taxonomy, "admin-review-queue": reviews, "admin-system-settings": settings,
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
