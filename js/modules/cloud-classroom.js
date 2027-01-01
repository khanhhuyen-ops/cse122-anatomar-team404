import { heading, redirectToRoleLogin, progressLine, field, textarea, select, option, button, badge, link, dialog, empty, esc, formError, run, feedback, href, value } from "./role-ui.js";
import {
  classroomSignOut,
  classroomState, cloudMemoryProgress, createCloudClass, joinCloudClass, publishCloudQuiz, studentClassLibrary,
} from "../services/classroom-service.js";
import { ApiError } from "../services/http-client.js";
import { mountRagChatbot, unmountRagChatbot } from "./rag-chatbot.js";

import { archiveCloudClass, editCloudClass, mountCloudNoteList, mountCloudTeacherTasks } from "./cloud-study.js";
import { exportTeacherClassProgress, mountTeacherCloudProgress, mountTeacherDashboard } from "./teacher-progress.js";
import { getCloudFlashcards } from "../services/cloud-flashcards-service.js";
import { getQuizBank } from "../services/cloud-quiz-service.js";
import { bodySystemIcon } from "./icons.js";
import { cloudStudentAssignments } from "../services/cloud-assignment-service.js";
import { studentAssignmentDetail, studentAssignmentRows, table } from "./assignment-pages.js";
import { cloudClassMembers, cloudStudyClasses, setCloudClassMember } from "../services/cloud-study-service.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { mountStudentSuggestions } from "./student-suggestions.js";

const cloud = { source: "cloud" };
function classEditor(teacher, refresh) {
  const title = teacher ? "Tạo lớp học" : "Tham gia lớp học";
  const body = teacher
    ? field("Tên lớp học", "name", "", "text", 'required minlength="2" maxlength="120"')
    : field("Mã tham gia", "code", "", "text", 'required maxlength="32" autocomplete="off" autocapitalize="characters"');
  dialog(title, body, async (form) => {
    if (teacher) await createCloudClass(form.elements.name.value.trim());
    else await joinCloudClass(form.elements.code.value.trim().toUpperCase());
    return () => refresh(teacher ? "Đã tạo lớp học." : "Đã tham gia lớp học.");
  }, teacher ? "Tạo lớp" : "Tham gia");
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

async function showMemoryProgress(section) {
  try {
    const systems = await cloudMemoryProgress();
    section.innerHTML = '<h2>Tiến độ theo hệ</h2>' + (systems.length
      ? systems.map((system) => progressLine({ nameVi: system.systemName,
        known: system.memorized, total: system.total })).join("")
      : empty("Chưa có cơ quan để theo dõi."));
    const list = document.querySelector("[data-system-cards]");
    if (list) list.innerHTML = systems.map((system) => '<article class="panel system-card"><h3 class="system-label">' +
      bodySystemIcon(system.systemId) + esc(system.systemName) + '</h3><p class="card-metadata">' +
      esc(system.memorized) + '/' + esc(system.total) + ' cơ quan đã thuộc</p>' +
      link("student-system-view", "Mở sơ đồ", { view: "svg", system: system.systemId }) + '</article>').join("");
  } catch {
    section.innerHTML = '<h2>Tiến độ theo hệ</h2><p role="alert">Chưa tải được tiến độ.</p>' +
      button("Thử lại", "data-memory-retry");
    section.querySelector("[data-memory-retry]").onclick = (event) =>
      run(event.currentTarget, () => showMemoryProgress(section));
  }
}

async function showStudyOverview(root) {
  const history = root.querySelector("[data-recent-study]");
  const cards = root.querySelector("[data-due-cards]");
  const retry = (section, message) => {
    section.innerHTML += '<p role="alert">' + esc(message) + '</p>' + button("Thử lại", "data-overview-retry");
    section.querySelector("[data-overview-retry]").onclick = () => showStudyOverview(root);
  };
  const [bank, flashcards] = await Promise.allSettled([getQuizBank(), getCloudFlashcards()]);
  history.innerHTML = "<h2>Lần làm trắc nghiệm gần nhất</h2>";
  if (bank.status === "fulfilled") {
    const recent = bank.value.history[0];
    history.innerHTML += recent
      ? '<p>' + esc(recent.title) + " · " + esc(recent.score) + '%</p>' +
        link("student-quiz-result", "Xem kết quả", { attempt: recent.id }) +
        link("student-memory-quiz", "Xem lịch sử")
      : empty("Chưa có lượt làm.") + link("student-memory-quiz", "Mở ngân hàng trắc nghiệm");
  } else retry(history, "Chưa tải được lịch sử.");

  cards.innerHTML = "<h2>Thẻ đến hạn ôn</h2>";
  if (flashcards.status === "fulfilled") {
    const now = Date.now();
    const dueDecks = flashcards.value.map((deck) => ({
      ...deck, due: deck.cards.filter(({ id }) => !deck.ratedAt[id] || now >= Date.parse(deck.ratedAt[id]) +
        (deck.ratings[id] === true ? 3 : 1) * 86400000).length,
    })).filter((deck) => deck.due);
    cards.innerHTML += dueDecks.length ? '<ul>' + dueDecks.map((deck) => '<li>' +
      link("student-flashcards", deck.title + " · " + deck.due + " thẻ", { group: deck.id, focus: "due" }) +
      '</li>').join("") + '</ul>' : empty("Chưa có thẻ đến hạn.");
  } else retry(cards, "Chưa tải được danh sách thẻ.");
}

const classMaterialLabels = {
  organ: "Bài cơ quan", visual: "Sơ đồ SVG", quiz: "Trắc nghiệm", flash: "Thẻ ghi nhớ",
};
const attachmentLabels = { svg: "Sơ đồ SVG", image: "Minh họa 2D", pdf: "Tài liệu PDF", model: "Mô hình 3D",
  video: "Video", animation: "Hoạt ảnh" };

function classMaterialLink(material) {
  const scope = { system: material.systemId, organ: material.organId };
  switch (material.kind) {
    case "organ": return link("student-organ-model", "Mở bài cơ quan", { ...scope, lesson: material.id });
    case "resource": return link("student-organ-model", "Mở tài nguyên", {
      ...scope, lesson: material.id, resource: material.resourceId,
    });
    case "visual": return link("student-system-view", "Mở sơ đồ", { ...scope, view: "svg", diagram: material.id });
    case "quiz": return link("student-memory-quiz", "Làm trắc nghiệm", { quiz: material.id });
    case "flash": return link("student-flashcards", "Ôn thẻ", { group: material.id });
    default: return "";
  }
}

async function showStudentClassLibrary(root, classId) {
  const [group, tasks] = await Promise.all([studentClassLibrary(classId), cloudStudentAssignments()]);
  root.innerHTML = link("student-dashboard", "Về tổng quan") +
    heading(group.name, group.teacher ? "Giảng viên · " + group.teacher : "",
      badge(group.status === "open" ? "Đang mở" : "Đã lưu trữ", group.status === "open" ? "good" : "info")) +
    '<section class="panel stack"><h2>Học liệu của lớp</h2>' +
    (group.materials.map((material) => '<article class="record"><div><strong>' + esc(material.title) +
      '</strong><small>' + esc(classMaterialLabels[material.kind] || attachmentLabels[material.resourceKind]) +
      '</small></div>' + classMaterialLink(material) + '</article>').join("") ||
      empty("Chưa có học liệu được cấp qua lớp này.")) + '</section>' +
    '<section class="panel"><h2>Nhiệm vụ được giao</h2>' +
    studentAssignmentRows(tasks.filter((task) => task.classId === classId)) + '</section>' +
    link("student-system-view", "Khám phá học liệu công khai", { view: "svg" });
}

async function classMembers(group, onChange) {
  const members = await cloudClassMembers(group.id);
  const modal = dialog("Thành viên · " + group.name,
    '<p>' + members.length + ' sinh viên</p>' +
    (members.length ? table(["Sinh viên", "Email", "Thao tác"], members.map((member) => [
      esc(member.name), esc(member.email), group.joinCode
        ? button("Gỡ khỏi lớp", 'data-member="' + esc(member.id) + '"', "danger-outline") : "",
    ])) : empty("Lớp chưa có sinh viên.")) +
    (group.joinCode ? button("Thêm sinh viên", "data-add-member", "primary") : ""));
  const repaint = () => { modal.close(); return onChange(); };
  modal.querySelector("[data-add-member]")?.addEventListener("click", () => {
    dialog("Thêm sinh viên", field("Email đã đăng ký", "email", "", "email", "required maxlength=254"), async (form) => {
      await setCloudClassMember(group.id, value(form, "email"), true);
      return repaint;
    }, "Thêm vào lớp");
  });
  modal.querySelectorAll("[data-member]").forEach((control) => {
    control.onclick = () => {
      const member = members.find((entry) => entry.id === control.dataset.member);
      dialog("Gỡ sinh viên khỏi lớp", "<p>Gỡ " + esc(member.name) + " khỏi " + esc(group.name) + "?</p>", async () => {
        await setCloudClassMember(group.id, member.id, false);
        return repaint;
      }, "Gỡ khỏi lớp", true);
    };
  });
}

export async function mountCloudClassroom(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  async function refresh(message = "") {
    feedback(message);
    root.innerHTML = '<p class="loading" role="status">Đang tải lớp học…</p>';
    try {
      const { profile, classes } = await classroomState();
      const teacher = profile.role === "teacher";
      const correctRole = profile.role === (page.startsWith("teacher-") ? "teacher" : "student");
      const studyLinks = profile.role === "student"
        ? link("student-system-view", "Atlas 3D", { source: "cloud" }) +
          link("student-system-view", "Giáo trình", { source: "cloud", view: "textbook" }) +
          link("student-flashcards", "Ôn thẻ", { source: "cloud" }) +
          link("student-memory-quiz", "Tự luyện", { source: "cloud" }) +
          (page === "student-dashboard" ? '<a class="button secondary" href="#exam-notebook">Sổ tay ôn thi</a>' : '')
        : profile.role === "teacher"
          ? link("teacher-flashcard-builder", "Soạn thẻ", { source: "cloud" }) +
            link("teacher-quiz-builder", "Ngân hàng trắc nghiệm", cloud) +
            link("teacher-class-management", "Quản lý lớp", cloud) +
            link("teacher-student-progress", "Tiến độ sinh viên", cloud) +
            link("teacher-proposals", "Đề xuất và hỏi đáp", cloud) : "";
      const actions = '<div class="actions">' + studyLinks + '</div>';
      const query = new URLSearchParams(location.search);
      if (page === "teacher-dashboard" && correctRole) {
        await mountTeacherDashboard(root, profile.id);
        return;
      }
      const selectedTask = page === "student-dashboard" && query.get("assignment");
      const selectedClass = page === "student-dashboard" && query.get("class");
      if (selectedTask && correctRole) {
        const tasks = await cloudStudentAssignments();
        const entry = tasks.find((item) => item.id === selectedTask);
        if (!entry) throw new Error("Không tìm thấy nhiệm vụ đã giao cho tài khoản này.");
        studentAssignmentDetail(root, entry);
        return;
      }
      if (selectedClass && correctRole) {
        await showStudentClassLibrary(root, selectedClass);
        return;
      }
      if (!correctRole) {
        const alternate = { student: "student-dashboard", teacher: "teacher-class-management" }[profile.role];
        root.innerHTML = heading("Không có quyền vào trang này", "Trang yêu cầu tài khoản đúng vai trò.", actions) +
          (alternate ? link(alternate, "Về lớp học của tôi", { source: "cloud" }) : "");
      } else if (["teacher-student-progress", "teacher-proposals"].includes(page)) {
        const owned = await cloudStudyClasses();
        const progress = page === "teacher-student-progress";
        root.innerHTML = heading(progress ? "Tiến độ sinh viên" : "Đề xuất và hỏi đáp", profile.name, actions) +
          '<section class="stack panel" data-teaching-content></section>';
        const content = root.querySelector("[data-teaching-content]");
        if (progress) await mountTeacherCloudProgress(content, owned, query);
        else void mountCloudTeacherTasks(content, profile, owned);
      } else {
        root.innerHTML = heading(page === "student-dashboard" ? "Bảng điều khiển" : "Quản lý lớp", profile.name, actions) +
          '<section class="panel stack" id="my-classes"><h2>Lớp của tôi</h2>' +
            '<div class="actions">' + button(teacher ? "Tạo lớp" : "Tham gia lớp", "data-class", "primary") + '</div>' +
            (classes.length ? '<ul>' + classes.map((entry) => '<li><strong>' + esc(entry.name) + '</strong>' +
              (teacher ? ' · ' + esc(entry.studentCount) + ' sinh viên ' +
              button('Thành viên', 'data-class-members="' + esc(entry.id) + '"') +
              link('teacher-student-progress', 'Tiến độ', { class: entry.id }) +
              (page === 'teacher-class-management' ? button('Xuất báo cáo (.csv)', 'data-class-export="' + esc(entry.id) + '"') : '') +
              (entry.joinCode
                ? ' · Mã <code>' + esc(entry.joinCode) + '</code> ' +
                  button("Chỉnh sửa lớp", 'data-class-edit="' + esc(entry.id) + '"') +
                  button("Lưu trữ lớp", 'data-class-archive="' + esc(entry.id) + '"')
                : ' · Đã lưu trữ') : ' ' + link('student-dashboard', 'Học liệu của lớp', { class: entry.id })) +
              '</li>').join("") + '</ul>' : empty("Chưa có lớp học.")) + '</section>' +
          (teacher && classes.some((entry) => entry.joinCode)
            ? '<section class="panel stack"><h2>Bài tập của lớp</h2><div class="actions">' +
              link("teacher-assignments", "Nhiệm vụ học tập", {}, "primary") +
              button("Soạn và giao bài", "data-publish") +
              button("Giao từ ngân hàng", "data-bank-assignment") + '</div></section>' : "") +
          (page === "student-dashboard"
            ? '<section class="panel"><h2>Nhiệm vụ được giao</h2><div data-student-tasks><p role="status">Đang tải…</p></div></section>' +
                '<div class="dashboard-grid"><section class="panel" data-memory-progress>' +
                '<p role="status">Đang tải tiến độ ghi nhớ…</p></section>' +
                '<div class="stack"><section class="panel" data-due-cards></section><section class="panel" data-recent-study></section></div></div>' +
                '<section><div class="section-heading"><h2>Học liệu theo hệ</h2>' +
                link("student-system-view", "Xem tất cả", { view: "svg" }) +
                '</div><div class="grid three" data-system-cards></div></section>' +
                '<section class="panel" id="exam-notebook" data-cloud-notes></section>' +
                '<section class="panel" id="requests" data-student-suggestions></section>' : '');
        const tasks = root.querySelector("[data-student-tasks]");
        if (tasks) {
          async function loadTasks() {
            try {
              tasks.innerHTML = studentAssignmentRows(await cloudStudentAssignments());
            } catch (error) {
              tasks.innerHTML = '<p role="alert">' + esc(error.message) + '</p>' + button("Thử lại", "data-retry-tasks");
              tasks.querySelector("[data-retry-tasks]").onclick = loadTasks;
            }
          }
          void loadTasks();
        }
        for (const control of root.querySelectorAll("[data-class-export]")) {
          control.onclick = () => run(control, () => exportTeacherClassProgress(control.dataset.classExport));
        }
        for (const control of root.querySelectorAll("[data-class-members]")) {
          control.onclick = () => run(control, () => classMembers(
            classes.find((group) => group.id === control.dataset.classMembers), refresh));
        }
        const progress = root.querySelector("[data-memory-progress]");
        if (progress) {
          void showMemoryProgress(progress);
          void showStudyOverview(root);
        }
        const notebook = root.querySelector("[data-cloud-notes]");
        const suggestions = root.querySelector("[data-student-suggestions]");
        if (notebook && suggestions) {
          void mountCloudNoteList(notebook, profile.id, publicAnatomy);
          void mountStudentSuggestions(suggestions, profile.id, publicAnatomy);
          if (location.hash === "#exam-notebook" || location.hash === "#requests") {
            document.getElementById(location.hash.slice(1)).scrollIntoView();
          }
        }
        root.querySelectorAll("[data-class-edit]").forEach((control) => {
          control.onclick = () => run(control, () => editCloudClass(control.dataset.classEdit, refresh));
        });
        root.querySelectorAll("[data-class-archive]").forEach((control) => {
          control.onclick = () => run(control, () => archiveCloudClass(control.dataset.classArchive, refresh));
        });
        const classButton = root.querySelector("[data-class]");
        classButton.onclick = () => classEditor(teacher, refresh);
        if (page === "teacher-class-management" && query.has("new")) {
          query.delete("new");
          history.replaceState(null, "", href("teacher-class-management", Object.fromEntries(query)));
          classButton.click();
        }
        const openClasses = classes.filter((entry) => entry.joinCode);
        root.querySelector("[data-publish]")?.addEventListener("click", () => quizEditor(openClasses, refresh));
        const fromBank = root.querySelector("[data-bank-assignment]");
        if (fromBank) fromBank.onclick = () => run(fromBank, async () => {
          const { chooseBankAssignment } = await import("./cloud-quiz.js");
          await chooseBankAssignment(openClasses, refresh);
        });

      }
      if (correctRole && profile.role === "student") {
        mountRagChatbot(profile);
      } else {
        unmountRagChatbot();
      }
    } catch (error) {
      if (error.status === 401) {
        unmountRagChatbot();
        await classroomSignOut();
        redirectToRoleLogin();
        return;
      }
      root.innerHTML = heading("Chưa tải được lớp học", "Kiểm tra kết nối và thử lại.",
        '<div class="actions">' + button("Thử lại", "data-retry", "primary") + '</div>');
      root.querySelector("[data-retry]").onclick = () => refresh();
    }
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refresh();
  });
  await refresh();
}
