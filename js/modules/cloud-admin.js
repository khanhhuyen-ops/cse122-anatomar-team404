import { button, dialog, empty, esc, feedback, field, filterText, formError, heading, link, option, run, select, textarea, value } from "./role-ui.js";
import { classroomConfigured, classroomSignIn, classroomSignOut, classroomState, hasClassroomSession } from "../services/classroom-service.js";
import { callAdmin, createCloudAccount, readAdminRows, saveAdminRow } from "../services/cloud-admin-service.js";
import { ApiError } from "../services/http-client.js";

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
const nav = (active) => '<nav class="actions" aria-label="Quản trị Cloud">' + Object.entries(pages).map(([page, label]) =>
  link(page, label, { source: "cloud" }, page === active ? "primary" : "secondary")).join("") + '</nav>';

function actionList(root, selector, records, edit) {
  root.querySelectorAll(selector).forEach((control) => {
    control.onclick = () => edit(records[Number(control.dataset.entry)]);
  });
}

async function saveRow(table, previous, body) {
  const rows = await saveAdminRow(table, previous?.id, body, previous?.updated_at);
  if (!rows?.length) throw new ApiError("Bản ghi vừa thay đổi. Hãy tải lại trang.", { status: 409 });
}

async function dashboard(root) {
  const totals = await callAdmin("cloud_admin_overview");
  root.innerHTML = '<div class="grid two">' + [
    ["Tài khoản đang hoạt động", totals.accounts, "admin-user-management"],
    ["Hệ cơ quan công khai", totals.systems, "admin-body-system-config"],
    ["Tài nguyên đã công bố trên R2", totals.resources, "admin-model-library"],
    ["Nội dung chờ duyệt", totals.reviews, "admin-review-queue"],
    ["Đề xuất cần tiếp nhận", totals.suggestions, "admin-review-queue"],
  ].map(([title, count, page]) => section(title, '<p>' + esc(count) + '</p>' +
    link(page, "Xem danh sách", { source: "cloud" }))).join("") + '</div>';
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
    '<li>' + esc(question.prompt || question.promptVi || question.question) + '</li>').join("") : "";
  return '<section class="panel"><h3>' + esc(version.title) + '</h3><p>Phiên bản ' +
    esc(version.version_number) + '</p>' + fields + (cards || questions ? '<ol>' + cards + questions + '</ol>' : '') + '</section>';
}

async function reviews(root, refresh) {
  const [content, suggestions] = await Promise.all([
    readAdminRows("moderation_requests", { select: "id,content_type,version_id,compared_version_id,status,decided_at,review_reason", order: "created_at.desc", limit: "100" }),
    readAdminRows("topic_suggestions", { assignee_id: "is.null", select: "id,requested_name,note,status,response_vi,decided_at", order: "created_at.desc", limit: "100" }),
  ]);
  const versionIds = [...new Set(content.flatMap((item) => [item.version_id, item.compared_version_id]).filter(Boolean))];
  const values = await Promise.all(versionIds.map((id) => readAdminRows("content_versions", {
    id: "eq." + id, select: "id,title,state,visibility,version_number,location,function_text,anatomy,questions,cards",
  })));
  const versions = new Map(values.flat().map((entry) => [entry.id, entry]));
  const items = [...content.map((entry) => ({
    ...entry, kind: "content", title: versions.get(entry.version_id)?.title, note: entry.review_reason,
  })),
    ...suggestions.map((entry) => ({ ...entry, kind: "suggestion", title: entry.requested_name }))];
  const statuses = { pending: "Đang chờ", accepted: "Đã tiếp nhận", published: "Đã xuất bản", rejected: "Đã từ chối", withdrawn: "Đã rút", fulfilled: "Đã hoàn thành" };
  root.innerHTML = '<div class="stack">' + (items.map((item, index) => row(item.title || "Học liệu", statuses[item.status] || item.status,
    button("Xem chi tiết", 'data-entry="' + index + '"'))).join("") || empty("Chưa có yêu cầu xét duyệt.")) + '</div>';
  actionList(root, "[data-entry]", items, (item) => {
    const decide = async (form) => {
      await callAdmin("cloud_admin_decide_review", {
        p_kind: item.kind, p_id: item.id, p_approve: value(form, "decision") === "approve", p_note: value(form, "note"),
      });
      return refresh;
    };
    const details = '<p>' + esc(item.note || item.response_vi || statuses[item.status] || item.status) + '</p>' +
      reviewVersion(versions.get(item.version_id)) +
      (item.compared_version_id ? '<details><summary>Phiên bản trước</summary>' +
        reviewVersion(versions.get(item.compared_version_id)) + '</details>' : '');
    if (item.status !== "pending") {
      dialog(item.title || "Học liệu", details);
      return;
    }
    dialog(item.title || "Học liệu", details +
      select("Quyết định", "decision", option("approve", item.kind === "content" ? "Xuất bản" : "Tiếp nhận") + option("reject", "Từ chối")) +
      textarea("Phản hồi", "note", "", 'maxlength="1000"'), decide, "Lưu quyết định");
  });
}

const screens = {
  "admin-dashboard": dashboard, "admin-user-management": accounts,
  "admin-body-system-config": taxonomy, "admin-review-queue": reviews, "admin-system-settings": settings,
};

export async function mountCloudAdmin(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const back = link(page, "Về bản mô phỏng", { source: "demo" });
  async function refresh() {
    if (!classroomConfigured()) {
      root.innerHTML = heading("Chưa cấu hình Supabase", "", back);
      return;
    }
    if (!hasClassroomSession()) {
      root.innerHTML = '<section class="panel cloud-resource-auth">' + heading("Đăng nhập quản trị Cloud") +
        '<form class="stack">' + field("Email", "email", "", "email", 'required autocomplete="username"') +
        field("Mật khẩu", "password", "", "password", 'required autocomplete="current-password"') + formError +
        '<div class="actions"><button class="primary" type="submit">Đăng nhập</button>' + back + '</div></form></section>';
      const form = root.querySelector("form");
      form.onsubmit = (event) => {
        event.preventDefault();
        run(event.submitter, async () => {
          await classroomSignIn(value(form, "email"), form.elements.password.value);
          form.elements.password.value = "";
          await refresh();
        }, form.querySelector(".form-message"));
      };
      return;
    }
    root.innerHTML = '<p role="status">Đang kiểm tra quyền quản trị…</p>';
    try {
      const { profile } = await classroomState();
      const logout = '<div class="actions">' + back + button("Đăng xuất Cloud", "data-cloud-logout") + '</div>';
      if (profile.role === "admin") {
        root.innerHTML = heading(pages[page], "Quản trị Cloud", logout) + nav(page) + '<div class="stack" data-admin-body></div>';
      } else {
        root.innerHTML = heading("Bạn không có quyền quản trị", "Vui lòng dùng tài khoản quản trị viên.", logout);
      }
      root.querySelector("[data-cloud-logout]").onclick = async () => {
        await classroomSignOut();
        await refresh();
      };
      if (profile.role === "admin") await screens[page](root.querySelector("[data-admin-body]"), refresh);
    } catch (error) {
      if (error.status === 401) {
        await classroomSignOut();
        await refresh();
        return;
      }
      root.innerHTML = heading("Chưa tải được quản trị Cloud", error.message, back + button("Thử lại", "data-retry"));
      root.querySelector("[data-retry]").onclick = refresh;
    }
  }
  await refresh();
}
