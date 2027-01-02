import { badge, button, date, dialog, empty, esc, feedback, field, formError, heading, href, link, redirectToRoleLogin, rolePageDestination,
  option, options, run, select, textarea } from "./role-ui.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { svgRegionIds } from "./atlas-regions.js";
import { getQuiz3DModel, listOrgan3DModels, listSeparable3DOrgans } from "./role-content.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { publishedAtlasLessons } from "../services/cloud-material-service.js";
import { prepareModelBundle } from "./lesson-media.js";
import { finishAssignedQuiz, getAssignedQuizResult, openAssignedQuiz, saveAssignedQuiz, startAssignedQuiz }
  from "../services/cloud-assignment-service.js";
import { classroomSignOut, hasClassroomSession } from "../services/classroom-service.js";
import { archiveQuiz, assignBankQuiz, getQuizBank, getStudyResult, openStudyQuiz, saveBankQuiz, saveStudyProgress,
  startStudyQuiz, submitStudyQuiz, getMockExamMenu, startMockExam, openMockExam, saveMockProgress, finishMockExam }
  from "../services/cloud-quiz-service.js";
import { ApiError, isCloudConnectionError } from "../services/http-client.js";
import { formatCountdown, formatDuration } from "./student-study-tools.js";
import { assignmentReference, studentAssignmentLink } from "./assignment-pages.js";
import { openBulkImportDialog } from "./teacher-import.js";

const cloud = {};
const quizPage = "student-memory-quiz";
const resultPage = "student-quiz-result";
const listLink = () => link(quizPage, "Về ngân hàng quiz", cloud);
const stateLabel = { draft: "Bản nháp", pending: "Chờ duyệt", published: "Đã xuất bản", rejected: "Bị từ chối" };

function signIn(root, back, available) {
  const preview = available?.length ? '<section class="panel"><h2>Quiz công khai</h2><ul>' +
    available.map((entry) => '<li>' + esc(entry.title) + ' · ' + esc(entry.count) + ' câu</li>').join("") +
    "</ul></section>" : "";
  root.innerHTML = '<section class="panel cloud-resource-auth">' +
    heading("Đăng nhập để làm trắc nghiệm", "", link("login", "Đăng nhập", { next: rolePageDestination() }, "primary") + back) + '</section>' + preview;
}

function selectAnswer(root, value) {
  const input = [...root.querySelectorAll('[name="answer"]')].find((entry) => entry.value === value);
  input?.click();
}

export function questionMedia(question) {
  if (question.kind === "svg") return bodyAtlasMarkup();
  if (question.kind !== "model3d") return "";
  return '<div class="viewer compact-viewer quiz-3d-viewer" data-cloud-quiz-viewer aria-busy="true">' +
    '<div class="viewer-stage" data-organ-stage><p role="status">Đang tải mô hình 3D…</p></div>' +
    '<div class="viewer-controls" data-organ-controls></div></div>' +
    '<p class="notice" hidden role="status">Không mở được mô hình 3D. Bạn vẫn đọc được các phương án.</p>';
}

export async function quizAnatomy() {
  const [anatomy, { lessons }] = await Promise.all([publicAnatomy(), publishedAtlasLessons('organ', null)]);
  return { ...anatomy, lessons: lessons.map((lesson) => ({ ...lesson,
    resources: (lesson.resources || []).filter(({ partFiles }) => partFiles?.length)
      .map((entry) => prepareModelBundle(entry, lesson.versionId)),
  })) };
}

export function mountQuestionMedia(root, question, anatomy, systemId, selected, correct, scope) {
  const interactive = correct === undefined;
  if (question.kind === "svg") {
    const choices = new Map(question.options.map((entry) => [entry.regionId, entry]));
    void mountBodyAtlas(root.querySelector("[data-svg-atlas]"), anatomy, systemId,
      question.options.find((entry) => entry.id === (correct ?? selected))?.regionId, () => "#", {
        choices, onOrgan: (_system, organ) => {
          if (interactive) selectAnswer(root, choices.get(organ.id)?.id);
        },
      });
  }
  if (question.kind === "model3d") {
    const stage = root.querySelector("[data-cloud-quiz-viewer]");
    const fallback = () => {
      if (!stage.isConnected) return;
      stage.setAttribute("aria-busy", "false");
      stage.hidden = true;
      stage.nextElementSibling.hidden = false;
    };
    const model = getQuiz3DModel(anatomy, question, scope);
    if (!model) { fallback(); return; }
    const selection = (value) => question.options.find((entry) => entry.id === value)?.structureId || "";
    import("./role-viewer.js").then(({ mountOrganModel }) => {
      if (!stage.isConnected) return;
      return mountOrganModel(stage, model.modelEntry, {
        isCurrent: () => stage.isConnected, quizMode: interactive, reviewMode: !interactive, hideLabels: true,
        initialSpread: interactive ? 45 : 55, allowedPartIds: question.options.map((entry) => entry.structureId),
        selectedPartId: selection(selected), correctPartId: selection(correct),
        onReady(api) {
          if (!stage.isConnected) return;
          stage.setAttribute("aria-busy", "false");
          if (!interactive) return;
          const form = root.querySelector("form");
          const sync = () => api.setSelected(selection(form.elements.answer.value));
          form.addEventListener("answer-saved", sync);
          sync();
        },
        onPick(partId) {
          if (interactive) selectAnswer(root, question.options.find((entry) => entry.structureId === partId)?.id);
        },
        onError: fallback,
      });
    }).catch(fallback);
  }
}

function studyQuiz(root, attempt, anatomy, timed = false) {
  const routeKey = timed ? "mock" : "attempt";
  const resultLink = href(resultPage, { ...cloud, [routeKey]: attempt.id });
  if (attempt.submitted) {
    location.replace(resultLink);
    return;
  }
  history.replaceState(null, "", href(quizPage, { ...cloud, [routeKey]: attempt.id }));
  const deadline = timed ? performance.now() + Date.parse(attempt.expiresAt) - Date.parse(attempt.serverNow) : null;
  const remaining = () => Math.max(0, deadline - performance.now());
  const save = timed ? saveMockProgress : attempt.assignmentId ? saveAssignedQuiz : saveStudyProgress;
  const submit = timed ? finishMockExam : attempt.assignmentId ? finishAssignedQuiz : submitStudyQuiz;
  const back = attempt.assignmentId ? studentAssignmentLink(attempt.assignmentId) : listLink();
  let automaticSubmission = false;
  let answers = attempt.answers || {};
  let index = Math.min(attempt.questions.length - 1, Math.max(0, attempt.index || 0));
  function render(moveFocus) {
    const question = attempt.questions[index];
    const picked = answers[question.id];
    root.innerHTML = heading(attempt.title, "Câu " + (index + 1) + " / " + attempt.questions.length, back) +
      '<form class="panel stack"><h2 tabindex="-1">' + esc(question.promptVi) + '</h2>' + questionMedia(question) +
      '<fieldset class="answer-list"><legend>Chọn một đáp án</legend>' + question.options.map((entry) =>
        '<label class="answer"><input type="radio" name="answer" value="' + esc(entry.id) + '"' +
        (entry.id === picked ? " checked" : "") + '><span>' + esc(entry.label) + "</span></label>").join("") +
      '</fieldset><p role="status" data-answered></p>' + (timed ? '<p>Thời gian còn lại <strong data-exam-timer></strong></p>' : '') +
      formError + button("Thử lại", "data-save-retry hidden") + '<div class="actions">' +
      button("Câu trước", "data-prev" + (index === 0 ? " disabled" : "")) +
      button("Câu tiếp", "data-next" + (index === attempt.questions.length - 1 ? " disabled" : "")) +
      '<button type="submit" class="primary">' + (timed ? "Nộp bài thi thử" : "Nộp trắc nghiệm") + '</button></div></form>';
    const form = root.querySelector("form");
    const status = form.querySelector("[data-answered]");
    const errorBox = form.querySelector(".form-message");
    const retry = form.querySelector("[data-save-retry]");
    let saving = false;
    const sync = () => {
      const count = Object.keys(answers).length;
      status.textContent = count + "/" + attempt.questions.length + " câu đã trả lời";
      form.querySelector('[type="submit"]').disabled = !timed && (count !== attempt.questions.length || !retry.hidden);
      const active = question.options.find((entry) => entry.id === answers[question.id]);
      for (const region of root.querySelectorAll("[data-choice]")) {
        if (region.dataset.choice === active?.id) region.setAttribute("aria-current", "true");
        else region.removeAttribute("aria-current");
      }
    };

    async function persist(nextIndex, choice) {
      if (saving) return;
      saving = true;
      retry.hidden = true;
      errorBox.hidden = true;
      const controls = [...form.querySelectorAll('input:not(:disabled), button:not(:disabled)')];
      controls.forEach((control) => { control.disabled = true; });
      form.setAttribute("aria-busy", "true");
      try {
        const saved = await save(attempt.id, nextIndex, choice);
        if (saved.submitted) {
          location.replace(resultLink);
          return;
        }
        answers = saved.answers;
        if (saved.index !== index) {
          index = saved.index;
          render(true);
          return;
        }
      } catch (error) {
        errorBox.textContent = isCloudConnectionError(error) ? "Mất kết nối Supabase. Lựa chọn chưa được lưu." : error.message;
        errorBox.hidden = false;
        retry.hidden = false;
        retry.onclick = () => persist(nextIndex, choice);
      } finally {
        saving = false;
        controls.forEach((control) => { control.disabled = false; });
        form.removeAttribute("aria-busy");
        for (const radio of form.querySelectorAll('[name="answer"]')) radio.checked = radio.value === answers[question.id];
        if (form.isConnected) {
          sync();
          form.dispatchEvent(new Event("answer-saved"));
        }
      }
    }

    form.addEventListener("change", () => {
      if (form.elements.answer.value) void persist(index, form.elements.answer.value);
    });
    form.querySelector("[data-prev]").onclick = () => persist(index - 1);
    form.querySelector("[data-next]").onclick = () => persist(index + 1);
    form.onsubmit = (event) => {
      event.preventDefault();
      run(event.submitter, async () => {
        await submit(attempt.id);
        location.assign(resultLink);
      }, form.querySelector(".form-message"));
    };
    sync();
    if (timed) form.querySelector("[data-exam-timer]").textContent = formatCountdown(remaining());
    mountQuestionMedia(root, question, anatomy, attempt.systemId, picked);
    if (moveFocus) root.querySelector("h2").focus();
  }
  render(true);
  if (timed) {
    const timer = setInterval(() => {
      const output = root.querySelector("[data-exam-timer]");
      if (!output) { clearInterval(timer); return; }
      const left = remaining();
      output.textContent = formatCountdown(left);
      const form = output.closest("form");
      const submitButton = form.querySelector('[type="submit"]');
      if (left === 0 && !automaticSubmission && !submitButton.disabled && form.getAttribute("aria-busy") !== "true") {
        automaticSubmission = true;
        form.requestSubmit(submitButton);
      }
    }, 250);
  }
}

function showResult(root, result, anatomy) {
  const details = (result.details || []).map(({ question, selected, correct, explanation }, index) => {
    const label = (id) => question.options.find((option) => option.id === id)?.label || "";
    const state = selected == null ? "blank" : selected === correct ? "correct" : "incorrect";
    return '<article class="panel" data-result-state="' + state + '"><h2>' + esc(question.promptVi) + '</h2><p>Bạn chọn · ' +
      esc(label(selected) || "Bỏ trống") + '</p><p>Đáp án · ' + esc(label(correct)) + '</p><p>' + esc(explanation) + '</p>' +
      (question.organId ? link("student-organ-model", "Ôn lại cơ quan", { organ: question.organId }) : "") +
      (question.kind === "svg" || question.kind === "model3d"
        ? '<details data-result-media="' + index + '"><summary>Xem vị trí đáp án</summary><div></div></details>' : "") +
      "</article>";
  }).join("");
  const summary = result.correct + "/" + result.total + " câu đúng · " + result.score + "%";
  const timing = result.elapsedSeconds == null ? "" : `<p>${esc(formatDuration(result.elapsedSeconds))}${result.autoSubmitted ? " · Đã tự nộp khi hết giờ" : ""}</p>`;
  root.innerHTML = heading(result.title, summary, result.assignmentId ? studentAssignmentLink(result.assignmentId) : listLink()) + timing +
    (details ? select("Lọc câu hỏi", "resultState", option("", "Tất cả") +
      option("incorrect", "Trả lời sai") + option("blank", "Bỏ trống") + option("correct", "Trả lời đúng")) : "") +
    '<div class="stack">' + details + '</div>';
  const filter = root.querySelector('[name="resultState"]');
  if (filter) filter.onchange = () => {
    for (const row of root.querySelectorAll("[data-result-state]")) {
      row.hidden = Boolean(filter.value && row.dataset.resultState !== filter.value);
    }
  };
  for (const panel of root.querySelectorAll("[data-result-media]")) {
    panel.ontoggle = () => {
      const host = panel.querySelector("div");
      if (!panel.open) { host.replaceChildren(); return; }
      const item = result.details[Number(panel.dataset.resultMedia)];
      host.innerHTML = questionMedia(item.question);
      mountQuestionMedia(host, item.question, anatomy, result.systemId, item.selected, item.correct);
    };
  }
}

async function mountMockExamPanel(slot, root, anatomy) {
  slot.innerHTML = '<p class="loading" role="status">Đang tải thi thử…</p>';
  try {
    const { systems, history: attempts } = await getMockExamMenu();
    if (!slot.isConnected) return;
    const choices = [5, 10, 15, 20];
    const unfinished = attempts.find((exam) => !exam.submitted);
    slot.innerHTML = '<h2>Thi thử tổng hợp có bấm giờ</h2>' + (systems.length ?
      '<form class="mock-exam-form"><fieldset class="mock-system-fieldset"><legend>Chọn hệ cơ quan</legend><div class="mock-system-grid">' +
      systems.map((system) => '<label class="check mock-system-choice"><input type="checkbox" name="systems" value="' +
        esc(system.id) + '"> ' + esc(system.nameVi) + ' · ' + esc(system.count) + ' câu</label>').join("") + '</div></fieldset>' +
      '<div class="mock-exam-options">' + select("Số câu tối đa", "count", choices.map((n) => option(n, n)).join("")) +
      select("Thời gian (phút)", "minutes", [...choices, 30].map((n) => option(n, n)).join("")) + '</div>' + formError +
      '<div class="mock-exam-footer">' + (unfinished ? link(quizPage, "Tiếp tục thi thử", { ...cloud, mock: unfinished.id }) : '') +
      '<button class="primary" type="submit">Bắt đầu thi thử</button></div></form>' : empty("Chưa có câu hỏi đã duyệt để tạo đề.")) +
      (attempts.length ? '<details><summary>Lịch sử thi thử</summary><ul>' + attempts.map((exam) => '<li>' +
        link(exam.submitted ? resultPage : quizPage, exam.title, { ...cloud, mock: exam.id }) +
        (exam.submitted ? ' · ' + esc(exam.score) + '%' : '') + '</li>').join("") + '</ul></details>' : '');
    const form = slot.querySelector("form");
    if (!form) return;
    let pending;
    form.onsubmit = (event) => {
      event.preventDefault();
      run(event.submitter, async () => {
        const fields = new FormData(form);
        const selected = fields.getAll("systems");
        if (!selected.length) throw new ApiError("Chọn ít nhất một hệ cơ quan.", { status: 422 });
        const count = Number(fields.get("count"));
        const duration = Number(fields.get("minutes"));
        const key = JSON.stringify([selected, count, duration]);
        if (pending?.key !== key) pending = { key, id: crypto.randomUUID() };
        studyQuiz(root, await startMockExam(pending.id, selected, count, duration), anatomy, true);
      }, form.querySelector(".form-message"));
    };
    if (location.hash === "#mock-exam") slot.scrollIntoView();
  } catch (error) {
    if (!slot.isConnected) return;
    slot.innerHTML = '<h2>Thi thử tổng hợp có bấm giờ</h2><p class="form-message" role="alert">' + esc(error.message) +
      '</p>' + button("Thử lại", "data-mock-retry");
    slot.querySelector("[data-mock-retry]").onclick = () => mountMockExamPanel(slot, root, anatomy);
  }
}

function newQuestion() {
  return { id: crypto.randomUUID(), kind: "choice", options: ["A", "B", "C", "D"].map((id) => ({ id, label: "" })) };
}

function editorScope(form) {
  const classId = form.elements.classId.value;
  return classId ? { visibility: "class", classIds: [classId] } : { visibility: "students" };
}

function readEditorQuestions(form) {
  return [...form.querySelectorAll("[data-question]")].map((row) => {
    const read = (name) => row.querySelector('[name="' + name + '"]').value.trim();
    const template = row.templateQuestion;
    const kind = read("kind");
    const answer = read("correct");
    const choices = template.options.map(({ id }, i) => ({
      id, label: read("choice-" + i),
      ...(kind === "svg" ? { regionId: read("region-" + i) } : {}),
      ...(kind === "model3d" ? { structureId: read("structure-" + i) } : {}),
    }));
    return {
      id: template.id, kind, promptVi: read("prompt"), explanationVi: read("explanation"),
      options: choices, correctOptionId: answer,
      ...(template.reference ? { reference: template.reference } : {}),
      ...(kind === "model3d" ? {
        organId: read("organ"), modelId: read("model3d"),
        structureId: choices.find(({ id }) => id === answer)?.structureId,
      } : template.organId ? { organId: template.organId } : {}),
    };
  });
}

function previewEditorQuestions(form, anatomy) {
  const questions = readEditorQuestions(form);
  const preview = dialog(form.elements.title.value.trim() || "Xem trước bộ câu hỏi", questions.map((question, index) =>
    '<section class="preview-item"><h3>' + esc(question.promptVi || "Câu " + (index + 1)) + '</h3><ul>' +
    question.options.map(({ id, label }) => '<li>' + esc(id + " · " + (label || "Chưa nhập")) +
      (id === question.correctOptionId ? ' · ' + badge("Đáp án đúng", "good") : "") + '</li>').join("") +
    '</ul>' + (question.explanationVi ? '<p>' + esc(question.explanationVi) + '</p>' : "") +
    (question.kind === "choice" ? "" : button(question.kind === "svg" ? "Xem sơ đồ" : "Xem mô hình 3D",
      'data-quiz-preview="' + index + '"') + '<div></div>') + '</section>').join(""));
  for (const control of preview.querySelectorAll("[data-quiz-preview]")) {
    control.onclick = () => {
      const question = questions[Number(control.dataset.quizPreview)];
      const slot = control.nextElementSibling;
      slot.innerHTML = questionMedia(question);
      mountQuestionMedia(slot, question, anatomy, form.elements.system.value, null, question.correctOptionId, editorScope(form));
      control.disabled = true;
    };
  }
}

async function pickEditorStructure(model, fields, originalControl, fill) {
  const remaining = fields.findIndex(({ value }) => !value);
  const slotOptions = fields.map((_, index) => option(String(index), "Phương án " + String.fromCharCode(65 + index),
    String(Math.max(0, remaining))));
  const picker = dialog("Chọn cấu trúc 3D", select("Gán vào", "slot", slotOptions) + questionMedia({ kind: "model3d" }) +
    select("Danh sách cấu trúc", "fallback", option("", "Chọn cấu trúc") + options(model.parts, "", "labelVi")) +
    '<div class="actions">' + button("Gán cấu trúc", "data-assign-part") + '</div><p role="status" data-part-status></p>');
  picker.addEventListener("close", () => originalControl.focus(), { once: true });
  const stage = picker.querySelector("[data-cloud-quiz-viewer]");
  const slot = picker.querySelector("[name=slot]");
  const fallback = picker.querySelector("[name=fallback]");
  const status = picker.querySelector("[data-part-status]");
  let controller;
  const assign = (partId) => {
    const index = Number(slot.value);
    const part = model.parts.find(({ id }) => id === partId);
    if (!part) { status.textContent = "Chọn một cấu trúc."; return; }
    if (fields.some((field, i) => i !== index && field.value === partId)) {
      status.textContent = "Cấu trúc này đã được gán cho phương án khác.";
      controller?.setSelected(fields[index].value);
      return;
    }
    fill(index, part);
    controller?.setSelected(partId);
    status.textContent = slot.selectedOptions[0].textContent + " · " + part.labelVi;
    const next = fields.findIndex(({ value }) => !value);
    if (next >= 0) slot.value = String(next);
  };
  picker.querySelector("[data-assign-part]").onclick = () => assign(fallback.value);
  const unavailable = () => {
    if (!picker.open) return;
    stage.setAttribute("aria-busy", "false");
    stage.hidden = true;
    stage.nextElementSibling.hidden = false;
    stage.nextElementSibling.textContent = "Không mở được mô hình 3D. Chọn cấu trúc trong danh sách.";
  };
  try {
    const { mountOrganModel } = await import("./role-viewer.js");
    if (!picker.open) return;
    await mountOrganModel(stage, model.modelEntry, {
      isCurrent: () => picker.open, quizMode: true, hideLabels: true, initialSpread: 65,
      allowedPartIds: model.parts.map(({ id }) => id), onPick: assign, onError: unavailable,
      onReady(api) {
        controller = api;
        stage.setAttribute("aria-busy", "false");
      },
    });
  } catch {
    unavailable();
  }
}

function editor(quiz, bank, anatomy, refresh) {
  const modal = dialog(quiz ? "Sửa bộ câu hỏi" : "Tạo bộ câu hỏi",
    field("Tên bộ câu hỏi", "title", quiz?.title || "", "text", 'required maxlength="160"') +
    select("Hệ cơ quan", "system", option("", "Chọn sau") + options(anatomy.systems, quiz?.systemId || "")) +
    select("Phạm vi", "classId", option("", "Sinh viên") + options(bank.classes, quiz?.classId || "", "name")) +
    '<div class="stack" data-question-list></div><div class="actions">' + button("Thêm câu hỏi", "data-add-question") +
    button("Nhập hàng loạt (CSV / JSON)", "data-import-questions") + button("Xem trước", "data-preview-questions") + '</div>' +
    '<label><input type="checkbox" name="submit"> Gửi duyệt sau khi lưu</label>',
    async (form) => {
      const questions = readEditorQuestions(form);
      for (const question of questions) {
        if (question.kind === "svg" && question.options.some(({ regionId }) => !svgRegionIds.has(regionId))) {
          throw new ApiError("Mỗi phương án cần mã cơ quan có vùng trên Atlas.", { status: 422 });
        }
        if (question.kind === "model3d") {
          const structures = question.options.map(({ structureId }) => structureId);
          if (structures.some((part) => !part) || new Set(structures).size !== structures.length ||
            !getQuiz3DModel(anatomy, question, editorScope(form))) {
            throw new ApiError("Chọn các cấu trúc khác nhau từ cùng một mô hình GLB.", { status: 422 });
          }
        }
      }
      await saveBankQuiz(quiz, { title: form.elements.title.value.trim(), system: form.elements.system.value,
        classId: form.elements.classId.value, questions, submit: form.elements.submit.checked });
      return refresh;
    }, "Lưu bộ câu hỏi");
  const rows = modal.querySelector("[data-question-list]");
  const form = modal.querySelector("form");
  modal.querySelector("[data-preview-questions]").onclick = () => previewEditorQuestions(form, anatomy);
  function add(question) {
    const row = document.createElement("fieldset");
    row.className = "panel stack";
    row.dataset.question = "";
    row.templateQuestion = question;
    row.innerHTML = '<legend>Câu hỏi</legend>' +
      select("Dạng câu hỏi", "kind", option("choice", "Trắc nghiệm", question.kind) +
        option("svg", "Định vị SVG", question.kind) + option("model3d", "Định vị 3D", question.kind)) +
      textarea("Nội dung", "prompt", question.promptVi || "", 'required maxlength="400"') +
      '<div data-model-fields class="grid two">' + select("Cơ quan 3D", "organ", option("", "Chọn cơ quan") +
        options(listSeparable3DOrgans(anatomy), question.organId || "")) +
        select("Mô hình 3D", "model3d", option("", "Chọn mô hình")) +
        button("Chọn trên mô hình 3D", "data-pick-structure") + '</div>' +
      question.options.map((entry, i) =>
        field("Lựa chọn " + entry.id, "choice-" + i, entry.label, "text", 'required maxlength="200"') +
        '<div data-svg-fields>' + select("Vùng SVG · " + entry.id, "region-" + i,
          option("", "Chọn vùng") + options(anatomy.organs.filter(({ id }) => svgRegionIds.has(id)), entry.regionId || "")) +
        '</div><div data-model-fields>' + select("Cấu trúc 3D · " + entry.id, "structure-" + i,
          option("", "Chọn cấu trúc")) + "</div>").join("") +
      select("Đáp án đúng", "correct", question.options.map(({ id }) => option(id, id, question.correctOptionId)).join("")) +
      textarea("Giải thích", "explanation", question.explanationVi || "", 'required maxlength="1500"') +
      button("Bỏ câu này", "data-remove-question", "danger-outline");
    const organ = row.querySelector('[name="organ"]');
    const modelChoice = row.querySelector('[name="model3d"]');
    const pickerControl = row.querySelector("[data-pick-structure]");
    const partFields = question.options.map((_, index) => row.querySelector('[name="structure-' + index + '"]'));
    function refreshParts(models, picks = []) {
      const model = models.find((entry) => entry.id === modelChoice.value);
      const allParts = model?.parts || [];
      for (const [index, control] of partFields.entries()) {
        const selected = picks[index] || "";
        control.innerHTML = option("", "Chọn cấu trúc") + options(allParts, selected, "labelVi");
        control.onchange = () => {
          const label = row.querySelector('[name="choice-' + index + '"]');
          if (!label.value.trim()) label.value = allParts.find(({ id }) => id === control.value)?.labelVi || "";
        };
      }
    }
    function refreshModels(modelId, picks) {
      const models = listOrgan3DModels(anatomy, organ.value, editorScope(form));
      const selected = models.some(({ id }) => id === modelId) ? modelId : models[0]?.id;
      modelChoice.innerHTML = option("", "Chọn mô hình") + options(models, selected, "nameVi");
      modelChoice.onchange = () => refreshParts(models);
      refreshParts(models, picks);
    }
    pickerControl.onclick = () => {
      const model = listOrgan3DModels(anatomy, organ.value, editorScope(form)).find(({ id }) => id === modelChoice.value);
      if (!model) return void run(pickerControl, () => { throw new ApiError("Chọn cơ quan và mô hình 3D trước.", { status: 422 }); });
      void pickEditorStructure(model, partFields, pickerControl, (index, part) => {
        const field = partFields[index];
        const label = row.querySelector('[name="choice-' + index + '"]');
        const previous = model.parts.find(({ id }) => id === field.value);
        if (!label.value.trim() || label.value === previous?.labelVi) label.value = part.labelVi;
        field.value = part.id;
      });
    };
    organ.onchange = () => refreshModels();
    modal.querySelector('[name=classId]').addEventListener('change', () =>
      refreshModels(modelChoice.value, partFields.map(({ value }) => value)));
    refreshModels(question.modelId, question.options.map(({ structureId }) => structureId));
    const sync = () => {
      const mode = row.querySelector('[name="kind"]').value;
      for (const node of row.querySelectorAll("[data-svg-fields]")) node.hidden = mode !== "svg";
      for (const node of row.querySelectorAll("[data-model-fields]")) node.hidden = mode !== "model3d";
    };
    row.querySelector('[name="kind"]').onchange = sync;
    row.querySelector("[data-remove-question]").onclick = () => {
      if (rows.childElementCount > 1) row.remove();
    };
    rows.append(row);
    sync();
    return row;
  }
  (quiz?.questions?.length ? quiz.questions : [newQuestion()]).forEach(add);
  modal.querySelector("[data-add-question]").onclick = () => {
    if (rows.childElementCount < 50) add(newQuestion());
  };
  modal.querySelector("[data-import-questions]").onclick = () => openBulkImportDialog("quiz", {
    existingCount: rows.childElementCount, organs: anatomy.organs, systemId: modal.querySelector("[name=system]").value,
    svgRegionIds,
    onImport(items) {
      const blank = rows.childElementCount === 1 &&
        ![...rows.firstElementChild.querySelectorAll('textarea, input[type="text"]')].some((input) => input.value.trim());
      if (rows.childElementCount - Number(blank) + items.length > 50) {
        throw new ApiError("Mỗi bộ trắc nghiệm tối đa 50 câu hỏi.", { status: 422 });
      }
      if (blank) rows.firstElementChild.remove();
      const added = items.map((item) => add({ ...item, id: crypto.randomUUID() }));
      return () => added[0]?.querySelector("[name=prompt]").focus();
    },
  });
}

function renderBank(root, bank, anatomy, teacher, back, refresh, initialEdit) {
  const requestedQuiz = new URLSearchParams(location.search).get("quiz");
  const selected = !teacher && requestedQuiz && bank.available.find(({ id }) => id === requestedQuiz);
  const collection = teacher ? bank.mine : selected ? [selected] : bank.available;
  const actions = '<div class="actions">' + back +
    (teacher ? button("Tạo bộ câu hỏi", "data-create-quiz", "primary") +
      link("teacher-assignments", "Nhiệm vụ học tập", cloud) : link("student-dashboard", "Lớp học", cloud)) +
    (selected ? link(quizPage, "Xem tất cả bộ câu hỏi") : "") + "</div>";
  root.innerHTML = heading(teacher ? "Soạn trắc nghiệm" : "Ngân hàng trắc nghiệm", "", actions) +
    (!teacher && requestedQuiz && !selected ? '<p role="status">Bộ câu hỏi đã chọn hiện không khả dụng.</p>' : '') +
    '<div class="grid three" data-quiz-cards>' + (collection.map((entry) => '<article class="panel cloud-resource-card"><h2>' +
      esc(entry.title) + '</h2><div class="actions">' + (teacher
        ? badge(stateLabel[entry.state] || entry.state) +
          button("Sửa", 'data-edit="' + esc(entry.id) + '"' + (entry.state === "pending" ? " disabled" : "")) +
          button("Lưu trữ", 'data-archive="' + esc(entry.id) + '"' + (entry.state === "pending" ? " disabled" : ""))
        : button("Bắt đầu", 'data-study="' + esc(entry.id) + '"', "primary") + badge(entry.count + " câu")) +
      '</div></article>').join("") || empty("Chưa có bộ trắc nghiệm.")) + '</div>' +
    (teacher ? "" : '<section class="panel"><h2>Lịch sử làm bài</h2>' +
      (bank.history.length ? "<ul>" + bank.history.map((entry) => '<li>' +
        link(resultPage, entry.title, { ...cloud, attempt: entry.id }) + ' · ' + esc(entry.score) + '% · ' +
        esc(date(entry.submittedAt)) + "</li>").join("") + "</ul>" : empty("Chưa có lượt đã nộp.")) + "</section>" +
      '<section class="panel mock-exam-panel" id="mock-exam"></section>');

  if (teacher) {
    root.querySelector("[data-create-quiz]").onclick = () => editor(null, bank, anatomy, refresh);
    const requested = collection.find((quiz) => quiz.id === initialEdit && quiz.state !== "pending");
    if (requested) editor(requested, bank, anatomy, refresh);
    for (const control of root.querySelectorAll("[data-edit]")) {
      control.onclick = () => editor(collection.find(({ id }) => id === control.dataset.edit), bank, anatomy, refresh);
    }
    for (const control of root.querySelectorAll("[data-archive]")) {
      const quiz = collection.find(({ id }) => id === control.dataset.archive);
      control.onclick = () => dialog("Lưu trữ bộ câu hỏi", "<p>" + esc(quiz.title) + "</p>", async () => {
        await archiveQuiz(quiz);
        return refresh;
      }, "Lưu trữ");
    }
  } else {
    void mountMockExamPanel(root.querySelector("#mock-exam"), root, anatomy);
    for (const control of root.querySelectorAll("[data-study]")) {
      control.onclick = () => run(control, async () => studyQuiz(root, await startStudyQuiz(control.dataset.study), anatomy));
    }
  }
}

export function chooseBankAssignment(classes, refresh) {
  return getQuizBank().then((bank) => {
    const available = bank.available.filter((entry) => bank.mine.some(({ id }) => id === entry.id));
    if (!available.length) throw new ApiError("Cần một bộ câu hỏi đã được duyệt.", { status: 422 });
    return dialog("Giao bài từ ngân hàng",
      select("Lớp", "classId", options(classes, "", "name"), "required") +
      select("Bộ câu hỏi", "quiz", options(available, "", "title"), "required") +
      field("Hạn nộp", "dueAt", "", "datetime-local", "required"), async (form) => {
        const quiz = available.find(({ id }) => id === form.elements.quiz.value);
        const due = new Date(form.elements.dueAt.value);
        if (Number.isNaN(due.valueOf())) throw new ApiError("Hạn nộp không hợp lệ.", { status: 422 });
        await assignBankQuiz(quiz, form.elements.classId.value, due.toISOString());
        return refresh;
      }, "Giao bài");
  });
}

export async function mountCloudQuiz(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const back = page === "teacher-quiz-builder" ? link("teacher-library", "Về kho học liệu") : link("student-dashboard", "Về tổng quan");
  const teacher = page === "teacher-quiz-builder";
  const result = page === resultPage;
  let initialEdit = new URLSearchParams(location.search).get("edit");
  async function refresh() {
    root.innerHTML = '<p class="loading" role="status">Đang tải trắc nghiệm…</p>';
    try {
      if (!hasClassroomSession()) {
        const available = !teacher && !result ? (await getQuizBank()).available : [];
        signIn(root, back, available);
        return;
      }
      if (result) {
        const query = new URLSearchParams(location.search);
        const mock = query.get("mock");
        const id = query.get("attempt");
        if (mock) {
          const [exam, anatomy] = await Promise.all([openMockExam(mock), quizAnatomy()]);
          if (!exam.submitted) location.replace(href(quizPage, { ...cloud, mock }));
          else showResult(root, { ...exam.result, title: exam.title, systemId: exam.systemId, autoSubmitted: exam.autoSubmitted }, anatomy);
          return;
        }
        if (!id) {
          root.innerHTML = heading("Chọn lượt làm trong lịch sử", "", listLink() + back);
          return;
        }
        const [attempt, anatomy] = await Promise.all([
          !id.startsWith("quiz.study.") ? getAssignedQuizResult(id) : getStudyResult(id), quizAnatomy(),
        ]);
        showResult(root, attempt, anatomy);
        return;
      }
      const [bank, anatomy] = await Promise.all([getQuizBank(), quizAnatomy()]);
      if (bank.role !== (teacher ? "teacher" : "student")) {
        root.innerHTML = heading("Tài khoản chưa đúng vai trò", "", back + button("Đổi tài khoản", "data-relogin"));
        const control = root.querySelector("[data-relogin]");
        control.onclick = () => run(control, async () => { await classroomSignOut(); await refresh(); });
        return;
      }
      const attemptId = new URLSearchParams(location.search).get("attempt");
      const mock = new URLSearchParams(location.search).get("mock");
      const reference = assignmentReference();
      if (!teacher && mock) {
        studyQuiz(root, await openMockExam(mock), anatomy, true);
        return;
      }
      if (!teacher && attemptId) {
        const open = attemptId.startsWith("quiz.assigned.") ? openAssignedQuiz : openStudyQuiz;
        studyQuiz(root, await open(attemptId), anatomy);
        return;
      }
      if (!teacher && reference) {
        studyQuiz(root, await startAssignedQuiz(reference), anatomy);
        return;
      }
      renderBank(root, bank, anatomy, teacher, back, refresh, initialEdit);
      initialEdit = null;
    } catch (error) {
      if (error.status === 401 && hasClassroomSession()) {
        await classroomSignOut();
        redirectToRoleLogin();
        return;
      }
      root.innerHTML = heading("Chưa tải được trắc nghiệm", error.status === 404
        ? "Không tìm thấy dữ liệu hoặc dự án Supabase chưa có migration Cloud Quiz."
        : "Kiểm tra kết nối và thử lại.", back + button("Thử lại", "data-retry-quiz"));
      const control = root.querySelector("[data-retry-quiz]");
      control.onclick = () => run(control, refresh);
    }
  }
  await refresh();
}
