import { badge, button, dialog, empty, esc, feedback, field, formError, heading, link, option, options,
  run, select, textarea, value } from "./role-ui.js";
import { teacherMaterials } from "../services/cloud-material-service.js";
import {
  answerCloudQuestion, answerCloudSuggestion, assignedCloudSuggestions, classLessonFaqs, cloudClass,
  cloudNotes, deleteCloudNote, handleCloudSuggestion, ownLessonQuestions, saveCloudNote, saveTextbookNote, sendCloudQuestion,
  cloudStudyClasses, teacherCloudProgress, teacherLessonQuestions, unflagCloudNote, updateCloudClass,
} from "../services/cloud-study-service.js";

const cloud = { source: "cloud" };

async function renderSection(root, renderer) {
  try {
    await renderer();
  } catch (error) {
    if (!root.isConnected) return;
    root.innerHTML = '<p role="alert">' + esc(error.message || "Chưa tải được dữ liệu Cloud.") + '</p>' +
      button("Thử lại", "data-section-retry");
    root.querySelector("[data-section-retry]").onclick = () => renderSection(root, renderer);
  }
}

export function mountCloudNoteList(root, userId, loadCatalog) {
  if (!root) return;
  let filter = 'all';
  let system = '';
  return renderSection(root, async function renderNotebook() {
    const [notes, { systems }] = await Promise.all([cloudNotes(userId), loadCatalog()]);
    if (!root.isConnected) return;
    const filters = { all: 'Tất cả', flagged: 'Hay nhầm / Cần xem trước thi', noted: 'Có ghi chú' };
    root.innerHTML = '<div class="section-heading"><h2>Sổ tay ôn thi</h2>' +
      link('student-system-view', 'Mở giáo trình', { view: 'textbook' }) + '</div>' +
      '<div class="exam-notebook-controls">' +
      select('Lọc theo hệ cơ quan', 'notebookSystem', option('', 'Tất cả hệ', system) +
        options(systems, system) + option('general', 'Chung / Giáo trình', system)) +
      '<div class="segmented" role="group" aria-label="Lọc sổ tay ôn thi">' +
      Object.entries(filters).map(([id, label]) => button(label, 'data-note-filter="' + id + '"')).join('') +
      '</div></div><div class="exam-notebook-list" data-note-list></div>';
    const list = root.querySelector('[data-note-list]');
    const controls = root.querySelectorAll('[data-note-filter]');
    const paint = () => {
      controls.forEach((control) => {
        const selected = control.dataset.noteFilter === filter;
        control.setAttribute('aria-pressed', String(selected));
        control.classList.toggle('selected', selected);
      });
      const entries = notes.filter((note) => {
        if (filter === 'flagged' && !note.flagged) return false;
        if (filter === 'noted' && !note.note) return false;
        if (!system) return true;
        if (system === 'general') return note.kind === 'textbook' || (!note.system_id && !note.system_ids?.length);
        return note.system_id === system || note.system_ids?.includes(system);
      });
      list.innerHTML = entries.map((note) => {
        const textbook = note.kind === 'textbook';
        return '<article class="preview-item exam-notebook-item"><h3>' + esc(note.title || 'Ghi chú') + '</h3>' +
          (note.flagged ? badge('Cần xem trước thi', 'warn') : '') +
          (note.note ? '<p class="body-copy">' + esc(note.note) + '</p>' : '') + '<div class="actions">' +
          (textbook ? link('student-system-view', 'Mở trang giáo trình', { view: 'textbook', section: note.target_id })
            : link('student-organ-model', 'Mở bài cơ quan', { organ: note.target_id })) +
          (note.flagged ? button('Bỏ gắn cờ', 'data-note-unflag="' + esc(note.id) + '"') : '') +
          button('Xóa mục', 'data-note-delete="' + esc(note.id) + '"', 'danger-outline') + '</div></article>';
      }).join('') || empty(notes.length ? 'Không có mục phù hợp với bộ lọc.' :
        'Mở bài cơ quan hoặc giáo trình để thêm ghi chú hoặc gắn cờ ôn thi.');
      list.querySelectorAll('[data-note-unflag]').forEach((control) => {
        control.onclick = () => run(control, async () => {
          await unflagCloudNote(userId, control.dataset.noteUnflag);
          await renderSection(root, renderNotebook);
          feedback('Đã bỏ gắn cờ.');
        });
      });
      list.querySelectorAll('[data-note-delete]').forEach((control) => {
        control.onclick = () => dialog('Xóa ghi chú', '<p>Xóa ghi chú này khỏi tài khoản của bạn?</p>', async () => {
          await deleteCloudNote(userId, control.dataset.noteDelete);
          return () => renderSection(root, renderNotebook);
        }, 'Xóa ghi chú', true);
      });
    };
    root.querySelector('[name=notebookSystem]').onchange = (event) => {
      system = event.currentTarget.value;
      paint();
    };
    controls.forEach((control) => {
      control.onclick = () => {
        filter = control.dataset.noteFilter;
        paint();
      };
    });
    paint();
  });
}

export function mountCloudNote(root, userId, targetId, kind = "organ") {
  return renderSection(root, async () => {
    const [note] = await cloudNotes(userId, targetId, kind);
    if (!root.isConnected) return;
    root.innerHTML = '<h2>Ghi chú học tập</h2><form class="stack">' +
      textarea("Ghi chú của tôi", "note", note?.note || "", 'maxlength="600" rows="4"') +
      '<label><input type="checkbox" name="flagged"' + (note?.flagged ? ' checked' : '') + '> Đánh dấu để ôn lại</label>' +
      formError + '<div class="actions"><button type="submit" class="primary">Lưu ghi chú</button>' +
      (note ? button("Xóa ghi chú", "data-delete-note", "danger-outline") : '') + '</div></form>';
    const form = root.querySelector("form");
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const noteText = value(form, "note");
      const flagged = form.elements.flagged.checked;
      run(event.submitter, async () => {
        if (!noteText.trim() && !flagged) throw new Error("Nhập ghi chú hoặc đánh dấu ôn lại.");
        const controls = [form.elements.note, form.elements.flagged, form.querySelector("[data-delete-note]")].filter(Boolean);
        controls.forEach((control) => { control.disabled = true; });
        try {
          const save = kind === "textbook" ? saveTextbookNote : saveCloudNote;
          await save(targetId, noteText, flagged);
          await mountCloudNote(root, userId, targetId, kind);
          feedback("Đã lưu ghi chú.");
        } finally {
          controls.forEach((control) => { control.disabled = false; });
        }
      }, form.querySelector(".form-message"));
    };
    root.querySelector("[data-delete-note]")?.addEventListener("click", () => dialog(
      "Xóa ghi chú", "<p>Xóa ghi chú này khỏi tài khoản của bạn?</p>", async () => {
        await deleteCloudNote(userId, note.id);
        return () => mountCloudNote(root, userId, targetId, kind);
      }, "Xóa ghi chú",
    ));
  });
}

function mountCloudDiscussion(root, userId, organ) {
  return renderSection(root, async () => {
    const [classes, questions, faqs] = await Promise.all([
      cloudStudyClasses(), ownLessonQuestions(userId, organ), classLessonFaqs(organ),
    ]);
    if (!root.isConnected) return;
    root.innerHTML = '<h2>Hỏi đáp bài cơ quan</h2>' + (classes.length
      ? '<form class="stack">' + select("Lớp học", "classId", options(classes, "", "name"), "required") +
        textarea("Câu hỏi", "question", "", 'required minlength="5" maxlength="1000" rows="3"') +
        formError + '<button type="submit" class="primary">Gửi câu hỏi</button></form>'
      : '<p>Tham gia một lớp đang mở để gửi câu hỏi cho giảng viên.</p>') +
      '<h3>Câu hỏi của tôi</h3>' + (questions.length ? questions.map((row) =>
        '<article><strong>' + esc(row.question_text) + '</strong><p>' + esc(row.answer || "Chờ giảng viên trả lời.") +
        '</p></article>').join("") : empty("Chưa có câu hỏi.")) +
      (faqs.length ? '<h3>FAQ của lớp</h3>' + faqs.map((row) => '<article><strong>' +
        esc(row.question_text) + '</strong><p>' + esc(row.answer) + '</p><small>' + esc(row.class_name) +
        '</small></article>').join("") : "");
    const form = root.querySelector("form");
    if (!form) return;
    let requestId = crypto.randomUUID();
    form.addEventListener("input", () => { requestId = crypto.randomUUID(); });
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      run(event.submitter, async () => {
        await sendCloudQuestion(requestId, organ, value(form, "classId"), value(form, "question"));
        await mountCloudDiscussion(root, userId, organ);
        feedback("Đã gửi câu hỏi cho giảng viên.");
      }, form.querySelector(".form-message"));
    };
  });
}

export function mountCloudOrganStudy(root, studentId, organ) {
  if (!root || !studentId || !organ) return;
  root.innerHTML = '<section class="panel stack" data-organ-note></section>' +
    '<section class="panel stack" data-organ-discussion></section>';
  void mountCloudNote(root.querySelector("[data-organ-note]"), studentId, organ);
  void mountCloudDiscussion(root.querySelector("[data-organ-discussion]"), studentId, organ);
}

const suggestionLabels = { pending: "Chờ xử lý", accepted: "Đã tiếp nhận", rejected: "Đã từ chối", fulfilled: "Đã bổ sung" };

export function mountCloudTeacherTasks(root, profile, classes) {
  return renderSection(root, async () => {
    const [suggestions, questions] = await Promise.all([
      assignedCloudSuggestions(profile.id), teacherLessonQuestions(classes.map((entry) => entry.id)),
    ]);
    if (!root.isConnected) return;
    const classNames = new Map(classes.map((entry) => [entry.id, entry.name]));
    root.innerHTML = '<h2>Đề xuất được giao</h2>' + (suggestions.length ? suggestions.map((row) =>
      '<article class="panel stack"><h3>' + esc(row.requested_name) + '</h3>' +
      badge(suggestionLabels[row.status] || row.status) + '<p>' + esc(row.note) + '</p>' +
      (row.response_vi ? '<p>' + esc(row.response_vi) + '</p>' : '') +
      '<div class="actions">' + button("Phản hồi đề xuất", 'data-suggestion="' + esc(row.id) + '"') +
      (row.source === 'student' && ['pending', 'accepted'].includes(row.status)
        ? button('Chuyển quản trị viên', 'data-transfer-suggestion="' + esc(row.id) + '"') : '') +
      (row.source === 'student' && row.status === 'accepted'
        ? link('teacher-visual-builder', row.target_content_id ? 'Mở học liệu liên kết' : 'Biên soạn học liệu', {
          edit: row.target_content_id, new: !row.target_content_id && row.topic_type !== 'system' ? '1' : '',
          diagram: !row.target_content_id && row.topic_type === 'system' ? '1' : '',
          system: row.system_id, organ: row.organ_id,
        }) + button('Liên kết học liệu', 'data-link-suggestion="' + esc(row.id) + '"') : '') +
      '</div></article>').join("")
      : empty("Chưa có đề xuất được giao.")) +
      '<h2>Câu hỏi của lớp</h2>' + (questions.length ? questions.map((row) =>
        '<article class="panel stack"><small>' + esc(classNames.get(row.class_id) || "") + '</small><h3>' +
        esc(row.question_text) + '</h3><p>' + esc(row.answer || "Chưa trả lời.") + '</p>' +
        button(row.answer ? "Sửa câu trả lời" : "Trả lời", 'data-question="' + esc(row.id) + '"') +
        '</article>').join("") : empty("Chưa có câu hỏi của lớp."));
    root.querySelectorAll("[data-suggestion]").forEach((control) => {
      control.onclick = () => {
        const row = suggestions.find((entry) => entry.id === control.dataset.suggestion);
        const statuses = ({ pending: ["accepted", "rejected", "fulfilled"], accepted: ["accepted", "rejected", "fulfilled"] })[row.status] || [row.status];
        dialog("Phản hồi đề xuất", select("Trạng thái", "status", options(
          statuses.map((id) => ({ id, label: suggestionLabels[id] })), statuses.includes(row.status) ? row.status : statuses[0], "label",
        )) + textarea("Phản hồi", "response", row.response_vi || "", 'required minlength="2" maxlength="1200"'),
        async (form) => {
          await answerCloudSuggestion(row.id, value(form, "status"), value(form, "response"));
          return () => mountCloudTeacherTasks(root, profile, classes);
        }, "Lưu phản hồi");
      };
    });
    root.querySelectorAll('[data-transfer-suggestion]').forEach((control) => {
      control.onclick = () => dialog('Chuyển quản trị viên',
        '<p>Đề xuất sẽ trở lại hàng đợi của quản trị viên.</p>' +
        textarea('Phản hồi cho sinh viên', 'response', '', 'maxlength="1200"'), async (form) => {
          await handleCloudSuggestion(control.dataset.transferSuggestion, 'transfer', null, value(form, 'response'));
          return () => mountCloudTeacherTasks(root, profile, classes);
        }, 'Chuyển đề xuất');
    });
    root.querySelectorAll('[data-link-suggestion]').forEach((control) => {
      control.onclick = () => run(control, async () => {
        const row = suggestions.find(({ id }) => id === control.dataset.linkSuggestion);
        const { entries } = await teacherMaterials();
        const kind = row.topic_type === 'system' ? 'visual' : 'organ';
        const matches = entries.filter((entry) => !entry.archivedAt && entry.kind === kind &&
          entry.version.system_id === row.system_id && (kind === 'visual' || entry.version.organ_id === row.organ_id));
        if (!matches.length) {
          dialog('Liên kết học liệu', empty('Hãy soạn học liệu phù hợp trước khi liên kết.'));
          return;
        }
        dialog('Liên kết học liệu', select('Học liệu', 'target',
          options(matches.map(({ id, version }) => ({ id, title: version.title })), row.target_content_id, 'title'), 'required') +
          textarea('Phản hồi cho sinh viên', 'response', row.response_vi || '', 'maxlength="1200"'), async (form) => {
          await handleCloudSuggestion(row.id, 'link', value(form, 'target'), value(form, 'response'));
          return () => mountCloudTeacherTasks(root, profile, classes);
        }, 'Lưu liên kết');
      });
    });
    root.querySelectorAll("[data-question]").forEach((control) => {
      control.onclick = () => {
        const row = questions.find((entry) => entry.id === control.dataset.question);
        dialog("Trả lời câu hỏi", '<p>' + esc(row.question_text) + '</p>' +
          textarea("Câu trả lời", "answer", row.answer || "", 'required minlength="2" maxlength="2000"') +
          '<label><input type="checkbox" name="faq"' + (row.is_faq ? ' checked' : '') + '> Ghim vào FAQ của lớp</label>',
        async (form) => {
          await answerCloudQuestion(row.id, value(form, "answer"), form.elements.faq.checked);
          return () => mountCloudTeacherTasks(root, profile, classes);
        }, "Lưu câu trả lời");
      };
    });
  });
}

export function mountTeacherCloudProgress(root, classes) {
  if (!classes.length) {
    root.innerHTML = empty("Chưa có lớp để xem tiến độ.");
    return;
  }
  const requested = new URLSearchParams(location.search).get("class");
  const selected = classes.some((entry) => entry.id === requested) ? requested : classes[0].id;
  root.innerHTML = select("Lớp học", "progressClass", options(classes, selected, "name")) +
    '<div class="stack" data-progress-rows aria-live="polite"></div>';
  const input = root.querySelector("[name=progressClass]");
  const output = root.querySelector("[data-progress-rows]");
  let generation = 0;
  function load() {
    const current = ++generation;
    output.innerHTML = '<p role="status">Đang tải tiến độ…</p>';
    return renderSection(output, async () => {
      const rows = await teacherCloudProgress(input.value);
      if (!output.isConnected || generation !== current) return;
      output.innerHTML = rows.length ? button("Xuất báo cáo CSV", "data-progress-csv") +
        '<ul>' + rows.map((row) => '<li><strong>' + esc(row.name) +
        '</strong> · ' + esc(row.memorized) + ' cơ quan đã thuộc · ' + esc(row.itemsCompleted) +
        ' mục đã hoàn thành · Điểm quiz ' + esc(row.quizAverage == null ? "chưa có" : row.quizAverage + "%") +
        '</li>').join("") + '</ul>' : empty("Lớp chưa có sinh viên.");
      const exportButton = output.querySelector("[data-progress-csv]");
      if (exportButton) exportButton.onclick = () => {
        const heading = ["Sinh viên", "Cơ quan đã thuộc", "Mục đã hoàn thành", "Điểm quiz (%)"];
        const cells = rows.map((row) => [row.name, row.memorized, row.itemsCompleted, row.quizAverage ?? ""]);
        const csv = [heading, ...cells].map((row) => row.map((cell) => {
          const text = String(cell);
          const safe = /^[=+@-\s]/.test(text) ? "'" + text : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        }).join(",")).join("\r\n");
        const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "anatomar-tien-do.csv";
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    });
  }
  input.onchange = () => void load();
  void load();
}

export async function editCloudClass(id, refresh) {
  const entry = await cloudClass(id);
  if (!entry) throw new Error("Không tìm thấy lớp.");
  dialog("Chỉnh thông tin lớp", field("Tên lớp", "name", entry.name, "text", 'required minlength="2" maxlength="120"') +
    textarea("Mô tả", "description", entry.description || "", 'maxlength="1200"'), async (form) => {
    await updateCloudClass(id, value(form, "name"), value(form, "description"), false);
    return () => refresh("Đã lưu thông tin lớp.");
  }, "Lưu thông tin lớp");
}

export async function archiveCloudClass(id, refresh) {
  const entry = await cloudClass(id);
  if (!entry) throw new Error("Không tìm thấy lớp.");
  dialog("Lưu trữ lớp", "<p>Lưu trữ lớp <strong>" + esc(entry.name) + "</strong>?</p>", async () => {
    await updateCloudClass(id, entry.name, entry.description || "", true);
    return () => refresh("Đã lưu trữ lớp.");
  }, "Lưu trữ");
}
