import { heading, redirectToRoleLogin, progressLine, field, button, badge, link, dialog, empty, esc, run, feedback, value } from "./role-ui.js";
import {
  classroomSignOut,
  classroomState, cloudMemoryProgress, joinCloudClass, studentClassLibrary,
} from "../services/classroom-service.js";
import { mountRagChatbot, unmountRagChatbot } from "./rag-chatbot.js";

import { mountCloudNoteList, mountCloudTeacherTasks } from "./cloud-study.js";
import { mountTeacherCloudProgress, mountTeacherDashboard } from "./teacher-progress.js";
import { getCloudFlashcards } from "../services/cloud-flashcards-service.js";
import { getQuizBank } from "../services/cloud-quiz-service.js";
import { bodySystemIcon } from "./icons.js";
import { cloudStudentAssignments } from "../services/cloud-assignment-service.js";
import { studentAssignmentDetail, studentAssignmentRows } from "./assignment-pages.js";
import { cloudStudyClasses } from "../services/cloud-study-service.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { mountStudentSuggestions } from "./student-suggestions.js";

const cloud = { source: "cloud" };
function joinClassEditor(refresh) {
  dialog("Tham gia lớp học", field("Mã tham gia", "code", "", "text",
    'required maxlength="32" autocomplete="off" autocapitalize="characters"'), async (form) => {
    await joinCloudClass(value(form, "code").toUpperCase());
    return () => refresh("Đã tham gia lớp học.");
  }, "Tham gia");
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

export async function mountCloudClassroom(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  async function refresh(message = "") {
    feedback(message);
    root.innerHTML = '<p class="loading" role="status">Đang tải lớp học…</p>';
    try {
      const { profile, classes } = await classroomState();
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
        const progress = page === "teacher-student-progress";
        root.innerHTML = heading(progress ? "Tiến độ sinh viên" : "Đề xuất và hỏi đáp", profile.name, actions) +
          '<section class="stack panel" data-teaching-content></section>';
        const content = root.querySelector("[data-teaching-content]");
        if (progress) await mountTeacherCloudProgress(content, await cloudStudyClasses(), query);
        else void mountCloudTeacherTasks(content, profile);
      } else {
        root.innerHTML = heading("Bảng điều khiển", profile.name, actions) +
          '<section class="panel stack" id="my-classes">' +
            '<div class="section-heading student-classes-header">' +
              '<div><h2>Lớp của tôi</h2><small>' +
                (classes.length ? esc(classes.length) + ' lớp đang tham gia' : 'Nhập mã do giảng viên cung cấp để tham gia lớp') +
              '</small></div>' +
              button("Tham gia lớp", "data-class", "primary") +
            '</div>' +
            (classes.length
              ? '<div class="student-class-grid">' + classes.map((entry) =>
                  '<article class="student-class-card">' +
                    '<div class="student-class-card-head">' +
                      '<span class="badge good">Đang học</span>' +
                      (Number.isFinite(Number(entry.studentCount))
                        ? '<span class="student-class-card-meta">' + esc(entry.studentCount) + ' sinh viên</span>'
                        : '') +
                    '</div>' +
                    '<h3 class="student-class-card-title">' + esc(entry.name) + '</h3>' +
                    '<div class="student-class-card-footer">' +
                      link("student-dashboard", "Học liệu của lớp", { class: entry.id }) +
                    '</div>' +
                  '</article>'
                ).join("") + '</div>'
              : '<div class="student-class-empty">' + empty("Chưa có lớp học nào. Nhấn «Tham gia lớp» để nhập mã lớp.") + '</div>') +
          '</section>' +
          '<section class="panel"><h2>Nhiệm vụ được giao</h2><div data-student-tasks><p role="status">Đang tải…</p></div></section>' +
          '<div class="dashboard-grid"><section class="panel" data-memory-progress>' +
          '<p role="status">Đang tải tiến độ ghi nhớ…</p></section>' +
          '<div class="stack"><section class="panel" data-due-cards></section><section class="panel" data-recent-study></section></div></div>' +
          '<section><div class="section-heading"><h2>Học liệu theo hệ</h2>' +
          link("student-system-view", "Xem tất cả", { view: "svg" }) +
          '</div><div class="grid three" data-system-cards></div></section>' +
          '<section class="panel" id="exam-notebook" data-cloud-notes></section>' +
          '<section class="panel" id="requests" data-student-suggestions></section>';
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
        root.querySelector("[data-class]").onclick = () => joinClassEditor(refresh);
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
