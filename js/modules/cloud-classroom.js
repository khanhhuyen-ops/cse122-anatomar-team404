import { heading, field, textarea, select, option, button, badge, link, dialog, empty, esc, formError, run, feedback } from "./role-ui.js";
import {
  classroomConfigured, hasClassroomSession, classroomSignIn, classroomSignOut,
  classroomState, cloudMemoryProgress, createCloudClass, joinCloudClass, openCloudQuiz, publishCloudQuiz, submitCloudQuiz,
} from "../services/classroom-service.js";
import { ApiError } from "../services/http-client.js";
import { getHostedRagApiBaseUrl } from "./rag-api.js";
import { clearRagChatSession, mountRagChatbot, unmountRagChatbot } from "./rag-chatbot.js";

import { archiveCloudClass, editCloudClass, mountCloudNoteList, mountCloudTeacherTasks,
  mountTeacherCloudProgress } from "./cloud-study.js";
import { cloudStudyClasses } from "../services/cloud-study-service.js";

const cloud = { source: "cloud" };
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const scoreText = ({ correct, total, score }) => correct + "/" + total + " câu đúng · " + score + "%";

function renderSignIn(root, back, refresh) {
  root.innerHTML = '<section class="panel cloud-resource-auth">' +
    heading("Đăng nhập lớp học Cloud", "Dùng tài khoản AnatomAR Cloud.") +
    '<form class="stack">' + field("Email", "email", "", "email", 'required autocomplete="username"') +
    field("Mật khẩu", "password", "", "password", 'required autocomplete="current-password"') + formError +
    '<div class="actions"><button type="submit" class="primary">Đăng nhập</button>' + link("register", "Tạo tài khoản", cloud) +
    link("forgot-password", "Quên mật khẩu", cloud) + back + '</div></form></section>';
  const form = root.querySelector("form");
  form.onsubmit = (event) => {
    event.preventDefault();
    run(event.submitter, async () => {
      await classroomSignIn(form.elements.email.value.trim(), form.elements.password.value);
      form.elements.password.value = "";
      await refresh();
    }, form.querySelector(".form-message"));
  };
}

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

function studentQuiz(quiz, refresh) {
  const questions = quiz.questions.map((question, i) =>
    '<fieldset class="panel cloud-quiz-question"><legend>Câu ' + (i + 1) + '. ' + esc(question.prompt) + '</legend>' +
    question.options.map((answer, index) =>
      '<label class="check"><input type="radio" required name="q-' + i + '" value="' + index +
      '"> ' + esc(answer) + '</label>'
    ).join("") + '</fieldset>'
  ).join("");
  dialog(quiz.title, '<div class="stack">' + questions + '</div>', async (form) => {
    const data = new FormData(form);
    if (quiz.questions.some((_, i) => !data.has("q-" + i))) {
      throw new ApiError("Chọn đủ đáp án trước khi nộp bài.", { status: 422 });
    }
    const answers = Object.fromEntries(quiz.questions.map((question, i) => [question.id, Number(data.get("q-" + i))]));
    const result = await submitCloudQuiz(quiz.id, answers);
    return () => refresh("Đã nộp bài. " + scoreText(result));
  }, "Nộp bài");
}

function renderAssignments(entries, classes, teacher) {
  if (!entries.length) return empty(teacher ? "Chưa giao bài cho lớp." : "Chưa có bài được giao.");
  const names = new Map(classes.map((entry) => [entry.id, entry.name]));
  return entries.map((entry) => {
    const status = entry.status === "closed" ? badge("Đã đóng", "warn") : badge("Đang mở", "good");
    const results = entry.results ?? [];
    let details;
    if (teacher) {
      details = '<details><summary>Kết quả đã nộp (' + results.length + ')</summary>' +
        (results.length ? '<ul>' + results.map((result) =>
          '<li>' + esc(result.studentName) + ' · ' + esc(scoreText(result)) + '</li>'
        ).join("") + '</ul>' : empty("Chưa có sinh viên nộp bài.")) + '</details>';
    } else if (entry.result) {
      details = '<p>' + badge("Đã nộp", "good") + ' ' + esc(scoreText(entry.result)) + '</p>';
    } else {
      details = entry.status === "assigned"
        ? button("Làm bài", 'data-quiz="' + esc(entry.id) + '"', "primary")
        : '<p class="muted">Đã hết thời hạn nộp bài.</p>';
    }
    return '<article class="panel cloud-resource-card"><h3>' + esc(entry.title) + '</h3><p>' +
      esc(names.get(entry.classId) || "Lớp học") + ' · ' + esc(entry.questionCount) + ' câu</p><p>' +
      status + (entry.dueAt ? ' <time datetime="' + esc(entry.dueAt) + '">' +
        esc(dateTime.format(new Date(entry.dueAt))) + '</time>' : '') + '</p>' + details + '</article>';
  }).join("");
}

async function showMemoryProgress(section) {
  try {
    const systems = await cloudMemoryProgress();
    section.innerHTML = heading("Ghi nhớ theo hệ") + (systems.length
      ? '<ul>' + systems.map((system) => '<li>' + esc(system.systemName) + ' · ' +
        esc(system.memorized) + '/' + esc(system.total) + ' cơ quan đã thuộc</li>').join("") + '</ul>'
      : empty("Chưa có cơ quan trong danh mục Cloud."));
  } catch {
    section.innerHTML = heading("Ghi nhớ theo hệ", "Chưa tải được tiến độ.",
      button("Thử lại", "data-memory-retry"));
    section.querySelector("[data-memory-retry]").onclick = (event) =>
      run(event.currentTarget, () => showMemoryProgress(section));
  }
}

export async function mountCloudClassroom(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const back = link(page, "Về bản mô phỏng", { source: "demo" });

  async function refresh(message = "") {
    feedback(message);
    if (!classroomConfigured()) {
      root.innerHTML = heading("Chưa cấu hình Supabase", "", back);
      return;
    }
    if (!hasClassroomSession()) {
      unmountRagChatbot();
      renderSignIn(root, back, refresh);
      return;
    }
    root.innerHTML = '<p class="loading" role="status">Đang tải lớp học…</p>';
    try {
      const { profile, classes, assignments } = await classroomState();
      const teacher = profile.role === "teacher";
      const correctRole = profile.role === (page.startsWith("teacher-") ? "teacher" : "student");
      const studyLinks = profile.role === "student"
        ? link("student-system-view", "Atlas Cloud", { source: "cloud" }) +
          link("student-system-view", "Giáo trình", { source: "cloud", view: "textbook" }) +
          link("student-flashcards", "Ôn thẻ Cloud", { source: "cloud" }) +
          link("student-memory-quiz", "Tự luyện Cloud", { source: "cloud" })
        : profile.role === "teacher"
          ? link("teacher-flashcard-builder", "Soạn thẻ Cloud", { source: "cloud" }) +
            link("teacher-quiz-builder", "Ngân hàng quiz Cloud", cloud) +
            link("teacher-class-management", "Quản lý lớp", cloud) +
            link("teacher-student-progress", "Tiến độ sinh viên", cloud) +
            link("teacher-proposals", "Đề xuất và hỏi đáp", cloud) : "";
      const accountLinks = link("profile", "Hồ sơ", cloud) + link("settings", "Cài đặt", cloud) +
        link("notifications", "Thông báo", cloud);
      const actions = '<div class="actions">' + studyLinks + accountLinks + button("Đăng xuất", "data-logout") + back + '</div>';
      if (!correctRole) {
        const alternate = { student: "student-dashboard", teacher: "teacher-class-management" }[profile.role];
        root.innerHTML = heading("Không có quyền vào trang này", "Trang yêu cầu tài khoản đúng vai trò.", actions) +
          (alternate ? link(alternate, "Về lớp học Cloud của tôi", { source: "cloud" }) : "");
      } else if (["teacher-student-progress", "teacher-proposals"].includes(page)) {
        const owned = await cloudStudyClasses();
        const progress = page === "teacher-student-progress";
        root.innerHTML = heading(progress ? "Tiến độ sinh viên" : "Đề xuất và hỏi đáp", profile.name, actions) +
          '<section class="stack panel" data-teaching-content></section>';
        const content = root.querySelector("[data-teaching-content]");
        if (progress) mountTeacherCloudProgress(content, owned);
        else void mountCloudTeacherTasks(content, profile, owned);
      } else {
        const completed = assignments.filter((entry) => entry.result).length;
        root.innerHTML = heading(page === "teacher-dashboard" ? "Tổng quan giảng dạy" : "Lớp học Cloud", profile.name, actions) +
          '<section class="panel stack"><h2>Lớp học</h2>' +
            '<div class="actions">' + button(teacher ? "Tạo lớp" : "Tham gia lớp", "data-class", "primary") + '</div>' +
            (classes.length ? '<ul>' + classes.map((entry) => '<li><strong>' + esc(entry.name) + '</strong>' +
              (teacher ? ' · ' + esc(entry.studentCount) + ' sinh viên' + (entry.joinCode
                ? ' · Mã <code>' + esc(entry.joinCode) + '</code> ' +
                  button("Chỉnh sửa lớp", 'data-class-edit="' + esc(entry.id) + '"') +
                  button("Lưu trữ lớp", 'data-class-archive="' + esc(entry.id) + '"')
                : ' · Đã lưu trữ') : '') +
              '</li>').join("") + '</ul>' : empty("Chưa có lớp học.")) + '</section>' +
          '<section class="stack"><h2>Bài tập trắc nghiệm</h2>' +
            (teacher
              ? (classes.length ? '<div class="actions">' + button("Soạn và giao bài", "data-publish", "primary") +
                button("Giao từ ngân hàng", "data-bank-assignment") + '</div>' : "")
              : '<p>Đã nộp ' + completed + '/' + assignments.length + ' bài.</p>') +
            renderAssignments(assignments, classes, teacher) + '</section>' +
          (page === "student-dashboard"
            ? '<section class="panel" data-memory-progress><p role="status">Đang tải tiến độ ghi nhớ…</p></section>' +
                '<section class="panel" data-cloud-notes></section>' : '');
        const progress = root.querySelector("[data-memory-progress]");
        if (progress) void showMemoryProgress(progress);
        void mountCloudNoteList(root.querySelector("[data-cloud-notes]"), profile.id);
        root.querySelectorAll("[data-class-edit]").forEach((control) => {
          control.onclick = () => run(control, () => editCloudClass(control.dataset.classEdit, refresh));
        });
        root.querySelectorAll("[data-class-archive]").forEach((control) => {
          control.onclick = () => run(control, () => archiveCloudClass(control.dataset.classArchive, refresh));
        });
        root.querySelector("[data-class]").onclick = () => classEditor(teacher, refresh);
        root.querySelector("[data-publish]")?.addEventListener("click", () => quizEditor(classes, refresh));
        const fromBank = root.querySelector("[data-bank-assignment]");
        if (fromBank) fromBank.onclick = () => run(fromBank, async () => {
          const { chooseBankAssignment } = await import("./cloud-quiz.js");
          await chooseBankAssignment(classes, refresh);
        });
        root.querySelectorAll("[data-quiz]").forEach((control) => {
          control.onclick = () => run(control, async () => studentQuiz(await openCloudQuiz(control.dataset.quiz), refresh));
        });
      }
      if (correctRole && profile.role === "student" && getHostedRagApiBaseUrl()) {
        mountRagChatbot(profile, { mode: "cloud" });
      } else {
        unmountRagChatbot();
      }
      root.querySelector("[data-logout]").onclick = () => run(root.querySelector("[data-logout]"), async () => {
        clearRagChatSession(profile.id);
        unmountRagChatbot();
        await classroomSignOut();
        await refresh();
      });
    } catch (error) {
      if (error.status === 401) {
        unmountRagChatbot();
        await classroomSignOut();
        renderSignIn(root, back, refresh);
        feedback("Phiên đã hết hạn. Vui lòng đăng nhập lại.", true);
        return;
      }
      root.innerHTML = heading("Chưa tải được lớp học", "Kiểm tra kết nối và thử lại.",
        '<div class="actions">' + back + button("Thử lại", "data-retry", "primary") + '</div>');
      root.querySelector("[data-retry]").onclick = () => refresh();
    }
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refresh();
  });
  await refresh();
}
