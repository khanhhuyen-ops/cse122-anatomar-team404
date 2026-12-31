import { mountCloudMock } from "./cloud-mock.js";
import { badge, button, date, dialog, empty, esc, feedback, field, formError, heading, href, link,
  option, options, run, select, textarea } from "./role-ui.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { svgRegionIds } from "./atlas-regions.js";
import { getQuiz3DModel } from "./role-content.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { classroomConfigured, classroomSignIn, classroomSignOut, hasClassroomSession } from "../services/classroom-service.js";
import { archiveQuiz, assignBankQuiz, getQuizBank, getStudyResult, saveBankQuiz, startStudyQuiz, submitStudyQuiz }
  from "../services/cloud-quiz-service.js";
import { ApiError } from "../services/http-client.js";

const cloud = { source: "cloud" };
const quizPage = "student-memory-quiz";
const resultPage = "student-quiz-result";
const listLink = () => link(quizPage, "Về ngân hàng quiz", cloud);
const stateLabel = { draft: "Bản nháp", pending: "Chờ duyệt", published: "Đã xuất bản", rejected: "Bị từ chối" };

function signIn(root, back, refresh, available) {
  const preview = available?.length ? '<section class="panel"><h2>Quiz công khai</h2><ul>' +
    available.map((entry) => '<li>' + esc(entry.title) + ' · ' + esc(entry.count) + ' câu</li>').join("") +
    "</ul></section>" : "";
  root.innerHTML = '<section class="panel cloud-resource-auth">' +
    heading("Đăng nhập trắc nghiệm Cloud", "Dùng tài khoản Supabase do nhóm cấp.") +
    '<form class="stack">' + field("Email", "email", "", "email", 'required autocomplete="username"') +
    field("Mật khẩu", "password", "", "password", 'required autocomplete="current-password"') + formError +
    '<div class="actions"><button type="submit" class="primary">Đăng nhập</button>' + back +
    "</div></form></section>" + preview;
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

function selectAnswer(root, value) {
  const input = [...root.querySelectorAll('[name="answer"]')].find((entry) => entry.value === value);
  input?.click();
}

function questionMedia(question) {
  if (question.kind === "svg") return bodyAtlasMarkup();
  if (question.kind !== "model3d") return "";
  return '<div class="viewer compact-viewer quiz-3d-viewer" data-cloud-quiz-viewer aria-busy="true">' +
    '<div class="viewer-stage" data-organ-stage><p role="status">Đang tải mô hình 3D…</p></div>' +
    '<div class="viewer-controls" data-organ-controls></div></div>' +
    '<p class="notice" hidden role="status">Không mở được mô hình 3D. Bạn vẫn đọc được các phương án.</p>';
}

function mountQuestionMedia(root, question, anatomy, systemId, selected, correct) {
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
    const model = getQuiz3DModel(anatomy, question);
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
          form.addEventListener("change", sync);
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

function studyQuiz(root, attempt, anatomy) {
  const answers = Object.create(null);
  let index = 0;
  function render(moveFocus) {
    const question = attempt.questions[index];
    const picked = answers[question.id];
    root.innerHTML = heading(attempt.title, "Câu " + (index + 1) + " / " + attempt.questions.length, listLink()) +
      '<form class="panel stack"><h2 tabindex="-1">' + esc(question.promptVi) + '</h2>' + questionMedia(question) +
      '<fieldset class="answer-list"><legend>Chọn một đáp án</legend>' + question.options.map((entry) =>
        '<label class="answer"><input type="radio" name="answer" value="' + esc(entry.id) + '"' +
        (entry.id === picked ? " checked" : "") + '><span>' + esc(entry.label) + "</span></label>").join("") +
      '</fieldset><p role="status" data-answered></p>' + formError + '<div class="actions">' +
      button("Câu trước", "data-prev" + (index === 0 ? " disabled" : "")) +
      button("Câu tiếp", "data-next" + (index === attempt.questions.length - 1 ? " disabled" : "")) +
      '<button type="submit" class="primary">Nộp trắc nghiệm</button></div></form>';
    const form = root.querySelector("form");
    const status = form.querySelector("[data-answered]");
    const sync = () => {
      const count = Object.keys(answers).length;
      status.textContent = count + "/" + attempt.questions.length + " câu đã trả lời";
      form.querySelector('[type="submit"]').disabled = count !== attempt.questions.length;
      const active = question.options.find((entry) => entry.id === answers[question.id]);
      for (const region of root.querySelectorAll("[data-choice]")) {
        if (region.dataset.choice === active?.id) region.setAttribute("aria-current", "true");
        else region.removeAttribute("aria-current");
      }
    };
    form.addEventListener("change", () => {
      if (form.elements.answer.value) answers[question.id] = form.elements.answer.value;
      sync();
    });
    form.querySelector("[data-prev]").onclick = () => { index--; render(true); };
    form.querySelector("[data-next]").onclick = () => { index++; render(true); };
    form.onsubmit = (event) => {
      event.preventDefault();
      run(event.submitter, async () => {
        const result = await submitStudyQuiz(attempt.id, answers);
        location.assign(href(resultPage, { ...cloud, attempt: result.id }));
      }, form.querySelector(".form-message"));
    };
    sync();
    mountQuestionMedia(root, question, anatomy, attempt.systemId, picked);
    if (moveFocus) root.querySelector("h2").focus();
  }
  render(true);
}

function showResult(root, result, anatomy) {
  const details = (result.details || []).map(({ question, selected, correct, explanation }, index) => {
    const label = (id) => question.options.find((option) => option.id === id)?.label || "";
    return '<article class="panel"><h2>' + esc(question.promptVi) + '</h2><p>Bạn chọn · ' +
      esc(label(selected)) + '</p><p>Đáp án · ' + esc(label(correct)) + '</p><p>' + esc(explanation) + '</p>' +
      (question.kind === "svg" || question.kind === "model3d"
        ? '<details data-result-media="' + index + '"><summary>Xem vị trí đáp án</summary><div></div></details>' : "") +
      "</article>";
  }).join("");
  root.innerHTML = heading(result.title, result.correct + "/" + result.total + " câu đúng · " + result.score + "%", listLink()) +
    '<div class="stack">' + details + '</div>';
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

function newQuestion() {
  return { id: crypto.randomUUID(), kind: "choice", options: ["A", "B", "C", "D"].map((id) => ({ id, label: "" })) };
}

function editor(quiz, bank, anatomy, refresh) {
  const modal = dialog(quiz ? "Sửa bộ câu hỏi" : "Tạo bộ câu hỏi",
    field("Tên bộ câu hỏi", "title", quiz?.title || "", "text", 'required maxlength="160"') +
    select("Hệ cơ quan", "system", option("", "Chọn sau") + options(anatomy.systems, quiz?.systemId || "")) +
    select("Phạm vi", "classId", option("", "Sinh viên") + options(bank.classes, quiz?.classId || "", "name")) +
    '<div class="stack" data-question-list></div>' + button("Thêm câu hỏi", "data-add-question") +
    '<label><input type="checkbox" name="submit"> Gửi duyệt sau khi lưu</label>',
    async (form) => {
      const questions = [...form.querySelectorAll("[data-question]")].map((row) => {
        const read = (name) => row.querySelector('[name="' + name + '"]').value.trim();
        const template = row.templateQuestion;
        const kind = read("kind");
        const answer = read("correct");
        const choices = template.options.map((o, i) => ({
          id: o.id, label: read("choice-" + i),
          ...(kind === "svg" ? { regionId: read("region-" + i) } : {}),
          ...(kind === "model3d" ? { structureId: read("structure-" + i) } : {}),
        }));
        const question = {
          id: template.id, kind, promptVi: read("prompt"), explanationVi: read("explanation"),
          options: choices, correctOptionId: answer,
        };
        if (kind === "svg" && choices.some(({ regionId }) => !svgRegionIds.has(regionId))) {
          throw new ApiError("Mỗi phương án cần mã cơ quan có vùng trên Atlas.", { status: 422 });
        }
        if (kind === "model3d") {
          question.organId = read("organ");
          question.modelId = template.modelId || "bundled";
          question.structureId = choices.find(({ id }) => id === answer)?.structureId;
          if (!getQuiz3DModel(anatomy, question)) {
            throw new ApiError("Các mã cấu trúc phải thuộc cùng bộ GLB đang hỗ trợ.", { status: 422 });
          }
        }
        return question;
      });
      await saveBankQuiz(quiz, { title: form.elements.title.value.trim(), system: form.elements.system.value,
        classId: form.elements.classId.value, questions, submit: form.elements.submit.checked });
      return refresh;
    }, "Lưu bộ câu hỏi");
  const rows = modal.querySelector("[data-question-list]");
  function add(question) {
    const row = document.createElement("fieldset");
    row.className = "panel stack";
    row.dataset.question = "";
    row.templateQuestion = question;
    row.innerHTML = '<legend>Câu hỏi</legend>' +
      select("Dạng câu hỏi", "kind", option("choice", "Trắc nghiệm", question.kind) +
        option("svg", "Định vị SVG", question.kind) + option("model3d", "Định vị 3D", question.kind)) +
      textarea("Nội dung", "prompt", question.promptVi || "", 'required maxlength="400"') +
      '<div data-model-fields>' + select("Cơ quan 3D", "organ", option("", "Chọn cơ quan") +
        options(anatomy.organs, question.organId || "")) + '</div>' +
      question.options.map((entry, i) =>
        field("Lựa chọn " + entry.id, "choice-" + i, entry.label, "text", 'required maxlength="200"') +
        '<div data-svg-fields>' + select("Vùng SVG · " + entry.id, "region-" + i,
          option("", "Chọn vùng") + options(anatomy.organs.filter(({ id }) => svgRegionIds.has(id)), entry.regionId || "")) +
        '</div><div data-model-fields>' + field("Mã cấu trúc 3D · " + entry.id, "structure-" + i, entry.structureId || "") +
        "</div>").join("") +
      select("Đáp án đúng", "correct", question.options.map(({ id }) => option(id, id, question.correctOptionId)).join("")) +
      textarea("Giải thích", "explanation", question.explanationVi || "", 'required maxlength="1500"') +
      button("Bỏ câu này", "data-remove-question", "danger-outline");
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
  }
  (quiz?.questions?.length ? quiz.questions : [newQuestion()]).forEach(add);
  modal.querySelector("[data-add-question]").onclick = () => {
    if (rows.childElementCount < 50) add(newQuestion());
  };
}

function renderBank(root, bank, anatomy, teacher, back, refresh) {
  const collection = teacher ? bank.mine : bank.available;
  const actions = '<div class="actions">' + back + button("Đăng xuất Cloud", "data-cloud-logout") +
    (teacher ? button("Tạo bộ câu hỏi", "data-create-quiz", "primary") +
      link("teacher-assignments", "Nhiệm vụ Cloud", cloud) : link("student-dashboard", "Lớp học Cloud", cloud)) + "</div>";
  root.innerHTML = heading(teacher ? "Soạn trắc nghiệm Cloud" : "Ngân hàng trắc nghiệm Cloud", "", actions) +
    '<div class="stack">' + (collection.map((entry) => '<article class="panel cloud-resource-card"><h2>' +
      esc(entry.title) + '</h2><div class="actions">' + (teacher
        ? badge(stateLabel[entry.state] || entry.state) +
          button("Sửa", 'data-edit="' + esc(entry.id) + '"' + (entry.state === "pending" ? " disabled" : "")) +
          button("Lưu trữ", 'data-archive="' + esc(entry.id) + '"' + (entry.state === "pending" ? " disabled" : ""))
        : button("Bắt đầu", 'data-study="' + esc(entry.id) + '"', "primary") + badge(entry.count + " câu")) +
      '</div></article>').join("") || empty("Chưa có bộ trắc nghiệm.")) + '</div>' +
    (teacher ? "" : '<section class="panel stack" data-cloud-mock></section>' +
      '<section class="panel"><h2>Lịch sử làm bài</h2>' +
      (bank.history.length ? "<ul>" + bank.history.map((entry) => '<li>' +
        link(resultPage, entry.title, { ...cloud, attempt: entry.id }) + ' · ' + esc(entry.score) + '% · ' +
        esc(date(entry.submittedAt)) + "</li>").join("") + "</ul>" : empty("Chưa có lượt đã nộp.")) + "</section>");
  const mock = root.querySelector("[data-cloud-mock]");
  if (mock) void mountCloudMock(mock);
  const logout = root.querySelector("[data-cloud-logout]");
  logout.onclick = () => run(logout, async () => { await classroomSignOut(); await refresh(); });
  if (teacher) {
    root.querySelector("[data-create-quiz]").onclick = () => editor(null, bank, anatomy, refresh);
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
    for (const control of root.querySelectorAll("[data-study]")) {
      control.onclick = () => run(control, async () => studyQuiz(root, await startStudyQuiz(control.dataset.study), anatomy));
    }
  }
}

export function chooseBankAssignment(classes, refresh) {
  return getQuizBank().then((bank) => {
    const available = bank.available.filter((entry) => bank.mine.some(({ id }) => id === entry.id));
    if (!available.length) throw new ApiError("Cần một bộ câu hỏi Cloud đã được duyệt.", { status: 422 });
    return dialog("Giao bài từ ngân hàng Cloud",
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
  const back = link(page, "Bản Demo", { source: "demo" });
  const teacher = page === "teacher-quiz-builder";
  const result = page === resultPage;
  async function refresh() {
    if (!classroomConfigured()) {
      root.innerHTML = heading("Chưa cấu hình Supabase", "Kiểm tra URL và khóa publishable.", back);
      return;
    }
    root.innerHTML = '<p class="loading" role="status">Đang tải trắc nghiệm…</p>';
    try {
      if (!hasClassroomSession()) {
        const available = !teacher && !result ? (await getQuizBank()).available : [];
        signIn(root, back, refresh, available);
        return;
      }
      if (result) {
        const id = new URLSearchParams(location.search).get("attempt");
        if (!id) {
          root.innerHTML = heading("Chọn lượt làm trong lịch sử", "", listLink() + back);
          return;
        }
        const [attempt, anatomy] = await Promise.all([getStudyResult(id), publicAnatomy()]);
        showResult(root, attempt, anatomy);
        return;
      }
      const [bank, anatomy] = await Promise.all([getQuizBank(), publicAnatomy()]);
      if (bank.role !== (teacher ? "teacher" : "student")) {
        root.innerHTML = heading("Tài khoản chưa đúng vai trò", "", back + button("Đổi tài khoản", "data-relogin"));
        const control = root.querySelector("[data-relogin]");
        control.onclick = () => run(control, async () => { await classroomSignOut(); await refresh(); });
        return;
      }
      renderBank(root, bank, anatomy, teacher, back, refresh);
    } catch (error) {
      if (error.status === 401 && hasClassroomSession()) {
        await classroomSignOut();
        signIn(root, back, refresh);
        feedback("Phiên Cloud đã hết hạn. Hãy đăng nhập lại.", true);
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
