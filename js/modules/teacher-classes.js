import { ApiError } from "../services/http-client.js";
import { createTeachingClass, publishCloudQuiz, teacherClasses, teacherClassMaterials } from "../services/classroom-service.js";
import { cloudClassMembers, setCloudClassMember, teacherClassReport } from "../services/cloud-study-service.js";
import { cloudTeacherAssignments } from "../services/cloud-assignment-service.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { archiveCloudClass, editCloudClass } from "./cloud-study.js";
import { teacherAssignmentRows, table } from "./assignment-pages.js";
import { exportTeacherClassProgress, teacherClassMetrics } from "./teacher-progress.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { bindOrganMediaCards, organMediaCards } from "./organ-learning.js";
import { lessonResources } from "./lesson-media.js";
import { badge, button, date, dialog, empty, esc, feedback, field, filterText, heading, href, link, option,
  run, select, textarea, value } from "./role-ui.js";

const page = "teacher-class-management";
const tabs = { overview: "Tổng quan", members: "Thành viên", assignments: "Nhiệm vụ", materials: "Học liệu", progress: "Tiến độ" };
const panel = (name, contents) => '<section class="panel stack"><h2>' + esc(name) + '</h2>' + contents + '</section>';
const classStatus = (status) => status === "open" ? badge("Đang mở", "good") : badge("Đã lưu trữ", "info");
const description = (text = "") => textarea("Mô tả", "description", text, 'rows="3" maxlength="1200"');

function bindFilters(search, status, paint) {
  search.oninput = paint;
  if (status) status.onchange = paint;
  paint();
}

async function previewMaterial(classId, material) {
  const data = await teacherClassMaterials(classId, material);
  const version = data.version;
  if (version.content_type === "quiz") {
    dialog(data.title, table(["Câu hỏi", "Phương án và đáp án đúng"], version.questions.map((question) => [
      esc(question.promptVi || question.prompt),
      '<ul>' + question.options.map((item, index) => {
        const title = esc(typeof item === "string" ? item : item.label);
        const correct = typeof item === "string" ? index === question.correctIndex : item.id === question.correctOptionId;
        return '<li>' + (correct ? '<strong>' + title + '</strong> ' + badge("Đáp án đúng", "good") : title) + '</li>';
      }).join("") + '</ul>',
    ])));
    return;
  }
  if (version.content_type === "flash") {
    dialog(data.title, table(["Mặt trước", "Mặt sau"], version.cards.map((card) => [
      esc(card.front || card.frontVi), esc(card.back || card.backVi),
    ])));
    return;
  }
  const atlas = version.content_type === "visual" ? await publicAnatomy() : null;
  const references = (version.resources || []).filter(({ id }) => !data.resourceId || id === data.resourceId);
  const media = await lessonResources(version.organ_id, references, true, { linkedOnly: true, versionId: version.id });
  const facts = [["Vị trí", version.location], ["Chức năng", version.function_text], ["Nội dung giải phẫu", version.anatomy]]
    .filter(([, text]) => text);
  const modal = dialog(data.title,
    '<div class="stack">' + (atlas ? bodyAtlasMarkup() + '<ul>' + (version.annotations || []).map((entry) =>
      '<li>' + esc(entry.labelVi) + '</li>').join("") + '</ul>' : "") +
    (facts.length ? '<dl class="facts">' + facts.map(([label, text]) =>
      '<div><dt>' + esc(label) + '</dt><dd>' + esc(text) + '</dd></div>').join("") + '</dl>' : "") +
    (media.length ? '<div class="grid two">' + organMediaCards(media) + '</div>' :
      data.resourceId ? empty("Tài nguyên hiện chưa có bản xem trước.") : "") + '</div>');
  if (atlas) {
    await mountBodyAtlas(modal.querySelector("[data-svg-atlas]"), atlas, version.system_id, null, () => "#", {
      readOnly: true, revealActiveLayer: true,
    });
  }
  bindOrganMediaCards(modal, media);
}

async function classTab(group, tab) {
  const open = group.status === "open";
  const id = group.id;
  if (tab === "overview") {
    return panel("Thông tin lớp", (group.description ? '<p class="body-copy">' + esc(group.description) + '</p>' : "") +
      (open ? field("Mã tham gia", "joinCode", group.joinCode, "text", "readonly") +
        '<div class="actions">' + button("Sao chép mã", "data-copy-class") +
        button("Chỉnh sửa thông tin lớp", "data-edit-class") +
        button("Lưu trữ lớp", "data-archive-class", "danger-outline") + '</div>' :
        '<p>Lớp đã lưu trữ' + (group.archivedAt ? ' ngày ' + esc(date(group.archivedAt)) : '') + '.</p>'));
  }
  if (tab === "members") {
    const members = await cloudClassMembers(id);
    return panel("Thành viên", field("Tìm thành viên", "memberSearch", "", "search") +
      (open ? button("Thêm sinh viên", "data-add-member", "primary") : "") +
      '<div data-members>' +
      (members.length ? table(["Sinh viên", "Email", "Thao tác"], members.map((member) => [esc(member.name), esc(member.email),
        open ? button("Gỡ khỏi lớp", 'data-remove-member="' + esc(member.id) + '"', "danger-outline") : "—",
      ])) : empty("Lớp chưa có thành viên.")) +
      '</div><p role="status" data-member-empty hidden>Không có thành viên khớp tìm kiếm.</p>');
  }
  if (tab === "assignments") {
    const { entries, groups } = await cloudTeacherAssignments();
    return panel("Nhiệm vụ của lớp", (open ? '<div class="actions">' +
      link("teacher-assignments", "Giao nhiệm vụ", { new: "1", class: id }, "primary") +
      button("Soạn và giao bài", "data-publish") + button("Giao từ ngân hàng", "data-bank-assignment") + '</div>' : "") +
      teacherAssignmentRows(entries.filter((entry) => entry.classId === id), groups));
  }
  if (tab === "materials") {
    const entries = await teacherClassMaterials(id);
    return panel("Học liệu dành riêng cho lớp", entries.length ? table(["Học liệu", ""], entries.map((material) => [
      esc(material.title), button("Xem trước", 'data-preview-class-material="' + esc(material.contentId) +
        '" data-preview-resource="' + esc(material.resourceId || "") + '"'),
    ])) : empty("Lớp chưa có học liệu riêng."));
  }
  const report = await teacherClassReport(id);
  const values = teacherClassMetrics(report);
  return panel("Tiến độ lớp", '<dl class="facts">' + [
    ["Ghi nhớ trung bình", values.memorized], ["Điểm bài làm", values.grade], ["Hoàn thành nhiệm vụ", values.completion],
  ].map(([label, count]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(count) + '</dd></div>').join("") + '</dl>' +
    link("teacher-student-progress", "Mở báo cáo chi tiết", { class: id }));
}

async function renderDetail(root, group, tab, refresh) {
  if (!Object.hasOwn(tabs, tab)) throw new ApiError("Không tìm thấy tab của lớp.", { status: 404 });
  const id = group.id;
  const contents = await classTab(group, tab);
  root.innerHTML = link(page, "Về danh sách lớp") + heading(group.name, group.studentCount + " sinh viên",
    '<div class="actions">' + classStatus(group.status) + button("Xuất báo cáo (.csv)", "data-export-class-csv") + '</div>') +
    '<nav class="segmented" aria-label="Chi tiết lớp">' + Object.entries(tabs).map(([key, label]) =>
      '<a class="button ' + (key === tab ? 'selected" aria-current="page' : 'secondary') + '" href="' +
      esc(href(page, { class: id, tab: key })) + '">' + esc(label) + '</a>').join("") + '</nav>' + contents;
  const bind = (selector, action) => {
    const control = root.querySelector(selector);
    if (control) control.onclick = () => action(control);
  };
  bind("[data-export-class-csv]", (control) => run(control, () => exportTeacherClassProgress(id)));
  bind("[data-copy-class]", (control) => run(control, async () => {
    await navigator.clipboard.writeText(group.joinCode);
    feedback("Đã sao chép mã tham gia.");
  }));
  bind("[data-edit-class]", (control) => run(control, () => editCloudClass(id, refresh)));
  bind("[data-archive-class]", (control) => run(control, () => archiveCloudClass(id, refresh)));
  bind("[data-publish]", () => quizEditor([group], refresh));
  bind("[data-bank-assignment]", (control) => run(control, async () => {
    const { chooseBankAssignment } = await import("./cloud-quiz.js");
    await chooseBankAssignment([group], refresh);
  }));
  bind("[data-add-member]", () => dialog("Thêm sinh viên", field("Email đã đăng ký", "email", "", "email",
    'required maxlength="254"'), async (form) => {
    await setCloudClassMember(id, value(form, "email"), true);
    return () => refresh("Đã thêm sinh viên.");
  }, "Thêm vào lớp"));
  const roster = root.querySelector("[data-members]");
  if (roster) {
    const search = root.querySelector("[name=memberSearch]");
    const rows = [...roster.querySelectorAll("tbody tr")];
    bindFilters(search, null, () => {
      const query = filterText(search.value.trim());
      for (const row of rows) row.hidden = !filterText(row.textContent).includes(query);
      root.querySelector("[data-member-empty]").hidden = !rows.length || rows.some((row) => !row.hidden);
    });
    for (const control of roster.querySelectorAll("[data-remove-member]")) {
      control.onclick = () => dialog("Gỡ sinh viên khỏi lớp",
        '<p>Gỡ ' + esc(control.closest("tr").querySelector("th").textContent) + ' khỏi ' + esc(group.name) + '?</p>',
        async () => {
          await setCloudClassMember(id, control.dataset.removeMember, false);
          return () => refresh("Đã gỡ sinh viên khỏi lớp.");
        }, "Gỡ khỏi lớp", true);
    }
  }
  for (const control of root.querySelectorAll("[data-preview-class-material]")) {
    control.onclick = () => run(control, () => previewMaterial(id, { contentId: control.dataset.previewClassMaterial,
      resourceId: control.dataset.previewResource }));
  }
}

function renderList(root, groups, query) {
  root.innerHTML = heading("Quản lý lớp", "Các lớp do bạn phụ trách.", button("Tạo lớp", "data-create-class", "primary")) +
    '<div class="filters">' + field("Tìm lớp", "classSearch", query.get("q") || "", "search") +
    select("Trạng thái lớp", "classStatus", option("", "Tất cả trạng thái") + option("open", "Đang mở", query.get("status")) +
      option("archived", "Đã lưu trữ", query.get("status"))) + '</div>' +
    panel("Danh sách", '<div id="my-classes" data-class-list></div>');
  const search = root.querySelector("[name=classSearch]");
  const status = root.querySelector("[name=classStatus]");
  const list = root.querySelector("[data-class-list]");
  bindFilters(search, status, () => {
    const text = filterText(search.value.trim());
    list.innerHTML = groups.filter((group) => filterText(group.name).includes(text) &&
      (!status.value || group.status === status.value)).map((group) =>
      '<article class="record"><div><strong>' + esc(group.name) + '</strong><small>' + group.studentCount +
      ' sinh viên</small></div>' + classStatus(group.status) + link(page, "Xem lớp", { class: group.id }) +
      '</article>').join("") || empty(groups.length ? "Không có lớp khớp bộ lọc." : "Bạn chưa tạo lớp nào.");
  });
  const create = root.querySelector("[data-create-class]");
  create.onclick = () => dialog("Tạo lớp", field("Tên lớp học", "name", "", "text", 'required minlength="2" maxlength="120"') +
    description(), async (form) => {
      const created = await createTeachingClass(value(form, "name"), value(form, "description"));
      return () => location.assign(href(page, { class: created.id }));
    }, "Tạo lớp");
  if (query.has("new")) {
    query.delete("new");
    history.replaceState(null, "", href(page, Object.fromEntries(query)));
    create.click();
  }
}

export async function mountTeacherClasses(root) {
  async function refresh(message = "") {
    root.innerHTML = '<p role="status">Đang tải lớp học…</p>';
    try {
      const query = new URLSearchParams(location.search);
      const groups = await teacherClasses();
      if (query.has("class")) {
        const group = groups.find(({ id }) => id === query.get("class"));
        if (!group) throw new ApiError("Không tìm thấy lớp bạn phụ trách.", { status: 404 });
        await renderDetail(root, group, query.get("tab") || "overview", refresh);
      } else renderList(root, groups, query);
      if (message) feedback(message);
    } catch (error) {
      if (error.status === 401 || error.status === 403) throw error;
      root.innerHTML = heading("Chưa tải được lớp học", error.message,
        link(page, "Về danh sách lớp") + button("Thử lại", "data-retry-classes"));
      root.querySelector("[data-retry-classes]").onclick = () => void refresh();
    }
  }
  await refresh();
}

function quizEditor(classes, refresh) {
  const classOptions = classes.map((entry) => option(entry.id, entry.name)).join("");
  const modal = dialog("Soạn và giao trắc nghiệm",
    '<div class="stack">' +
      select("Lớp học", "classId", classOptions, "required") +
      field("Tên bài", "title", "", "text", 'required maxlength="160"') +
      field("Hạn nộp", "dueAt", "", "datetime-local", "required") +
      '<div class="stack" data-questions></div>' +
      button("Thêm câu hỏi", "data-add-question") +
    '</div>',
    async (form) => {
      const due = new Date(form.elements.dueAt.value);
      if (!Number.isFinite(due.valueOf()) || due <= new Date()) {
        throw new ApiError("Chọn hạn nộp trong tương lai.", { status: 422 });
      }
      const questions = [...form.querySelectorAll("[data-question-editor]")].map((row) => ({
        prompt: row.querySelector("[name=prompt]").value.trim(),
        options: [...row.querySelectorAll("[name=answer]")].map((input) => input.value.trim()),
        correctIndex: Number(row.querySelector("[name=correct]").value),
      }));
      if (questions.some((question) => !question.prompt || question.options.some((answer) => !answer))) {
        throw new ApiError("Điền đủ nội dung câu hỏi và các lựa chọn.", { status: 422 });
      }
      await publishCloudQuiz(form.elements.classId.value, form.elements.title.value.trim(), due.toISOString(), questions);
      return () => refresh("Đã giao bài cho lớp.");
    }, "Giao bài");
  const questions = modal.querySelector("[data-questions]");
  const add = modal.querySelector("[data-add-question]");
  function insertQuestion() {
    const row = document.createElement("fieldset");
    row.className = "panel cloud-quiz-question";
    row.dataset.questionEditor = "";
    row.innerHTML = '<legend></legend>' +
      textarea("Nội dung câu hỏi", "prompt", "", 'required maxlength="400" rows="2"') +
      ['A', 'B', 'C', 'D'].map((name) =>
        field("Lựa chọn " + name, "answer", "", "text", 'required maxlength="200"')
      ).join("") +
      select("Đáp án đúng", "correct", ['A', 'B', 'C', 'D'].map((name, index) => option(index, name)).join("")) +
      button("Xóa câu hỏi", "data-remove-question");
    questions.append(row);
    row.querySelector("[data-remove-question]").onclick = () => {
      row.remove();
      updateQuestionControls();
      add.focus();
    };
    updateQuestionControls();
  }
  function updateQuestionControls() {
    const rows = [...questions.children];
    rows.forEach((row, i) => {
      row.querySelector("legend").textContent = "Câu " + (i + 1);
      row.querySelector("[data-remove-question]").disabled = rows.length === 1;
    });
    add.disabled = rows.length >= 50;
  }
  add.onclick = insertQuestion;
  insertQuestion();
}
