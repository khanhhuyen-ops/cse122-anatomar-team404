import { table } from "./assignment-pages.js";
import { lessonResources, openLessonMedia, prepareModelBundle } from "./lesson-media.js";
import { badge, button, empty, esc, run } from "./role-ui.js";

const lines = (entries) => entries.filter(Boolean).join("\n");
const parts = (entries) => entries.filter(Boolean).join(" · ");
const array = (value) => Array.isArray(value) ? value : [];
const collection = (entries, describe) => array(entries).map(describe).join("\n\n");
const prompt = (question) => question.promptVi || question.prompt || question.question;
const scope = { class: "Theo lớp", students: "Sinh viên", public: "Công khai", private: "Riêng tư" };
const questionTypes = { svg: "Định vị SVG", model3d: "Định vị 3D" };

function versionFields(v) {
  if (!v) return {};
  return {
    "Tiêu đề": v.title,
    "Cơ quan": v.organ_name || v.organ_id,
    "Tên khoa học": v.metadata?.scientificName,
    "Hệ cơ quan": v.system_name || v.system_id,
    "Phạm vi": parts([scope[v.visibility], ...array(v.class_names || v.class_ids)]),
    "Vị trí": v.location,
    "Chức năng": v.function_text,
    "Cấu tạo": v.anatomy,
    "Tóm tắt": v.metadata?.summary,
    "Nguồn lý thuyết": v.source_url,
    "Chú thích": collection(v.annotations, (a) => parts([a.labelVi, a.organId, a.regionId, a.noteVi])),
    "Trắc nghiệm": collection(v.questions, (q) => lines([
      parts([prompt(q), questionTypes[q.kind], q.organId, q.modelId]),
      ...array(q.options).map((o) => typeof o === "string" ? o : parts([o.id, o.label, o.regionId, o.structureId])),
      "Đáp án đúng " + (q.correctOptionId ?? q.options?.[q.correctIndex] ?? "—"), q.explanationVi,
    ])),
    "Thẻ ghi nhớ": collection(v.cards, (c) => parts([c.organId, c.front, c.back])),
    "Tài nguyên": collection(v.resources, (r) => lines([
      parts([r.title, r.kind, r.url || r.upload?.name || r.resourceId, r.author, r.sourceUrl, r.license, scope[r.visibility]]),
      array(r.classIds).length ? parts(["Lớp được xem tài nguyên", ...array(r.classIds).map((id) => v.resource_class_names?.[id] || id)]) : "",
      parts([r.altText, r.modelLocation, r.modelFunction]),
      ...array(r.partFiles).flatMap((p) => [p.upload?.name || p.resourceId,
        ...array(p.meshes).map((m) => parts([m.name, m.modelLocation, m.modelFunction, m.structureId]))]),
    ])),
  };
}

export function reviewComparison(before, after, pinned) {
  if (!after) return empty("Không tìm thấy phiên bản yêu cầu.");
  const previous = versionFields(before);
  const differences = Object.entries(versionFields(after)).filter(([label, value]) =>
    (value || "") !== (previous[label] || ""));
  const cell = (value) => '<div class="body-copy">' + esc(value || "—") + '</div>';
  return '<section class="panel"><h3>Đối chiếu phiên bản</h3>' +
    (before ? '<p>Bản ' + esc(before.version_number) + ' → bản ' + esc(after.version_number) + '</p>' +
      '<p>' + pinned.length + ' nhiệm vụ đang dùng bản trước.</p>' + (pinned.length ? '<ul>' +
        pinned.map((a) => '<li>' + esc(a.title) + ' · ' + esc(a.class_name) + '</li>').join("") + '</ul>' : "") :
      '<p>Chưa có phiên bản đối chiếu trong hồ sơ.</p>') +
    (differences.length ? table(before ? ["Hạng mục", "Bản trước", "Bản đang xem"] : ["Hạng mục", "Bản đang xem"],
      differences.map(([label, value]) => before ? [esc(label), cell(previous[label]), cell(value)] :
        [esc(label), cell(value)])) : empty("Các trường đang theo dõi giống nhau.")) + '</section>';
}

export function reviewVersion(version) {
  if (!version) return "";
  const fields = [version.location, version.function_text, version.anatomy].filter(Boolean)
    .map((value) => '<p>' + esc(value) + '</p>').join("");
  const cards = array(version.cards).map((card) =>
    '<li><strong>' + esc(card.front) + '</strong><p>' + esc(card.back) + '</p></li>').join("");
  const questions = array(version.questions).map((q, index) =>
    '<li><strong>' + esc(prompt(q)) + '</strong>' + (Array.isArray(q.options) ? '<ul>' + q.options.map((choice, i) => {
      const label = typeof choice === "string" ? choice : choice.label;
      const correct = typeof choice === "string" ? q.correctIndex === i : choice.id === q.correctOptionId;
      return '<li>' + esc(label) + (correct ? ' · ' + badge("Đáp án đúng", "good") : "") + '</li>';
    }).join("") + '</ul>' : "") + (q.explanationVi ? '<p>' + esc(q.explanationVi) + '</p>' : "") +
    (questionTypes[q.kind] && q.options?.length ? '<div>' + button("Xem " + questionTypes[q.kind],
      'data-review-question="' + index + '" data-review-version="' + esc(version.id) + '"') + '<div></div></div>' : "") +
    '</li>').join("");
  const media = array(version.resources).filter(({ kind, partFiles }) =>
    partFiles?.length || ["model", "svg", "image", "pdf", "video", "animation"].includes(kind)).map((entry) =>
    button((entry.partFiles?.length || entry.kind === "model" ? "Xem mô hình 3D · " : "Xem tài nguyên · ") + entry.title,
      'data-review-model="' + esc(entry.id) + '" data-review-version="' + esc(version.id) + '"')).join("");
  return '<section class="panel"><h3>' + esc(version.title) + '</h3><p>Phiên bản ' +
    esc(version.version_number) + '</p>' + fields + (cards || questions ? '<ol>' + cards + questions + '</ol>' : "") +
    media + '</section>';
}

export function bindReviewMedia(modal, versions) {
  for (const control of modal.querySelectorAll("[data-review-model]")) {
    control.onclick = () => run(control, async () => {
      const version = versions.get(control.dataset.reviewVersion);
      const entry = array(version?.resources).find(({ id }) => id === control.dataset.reviewModel);
      if (!entry) return;
      const [media] = entry.partFiles?.length ? [prepareModelBundle(entry, version.id)] :
        await lessonResources(version.organ_id, [entry], true, { linkedOnly: true, versionId: version.id });
      if (!modal.isConnected) return;
      if (media) openLessonMedia(media, control);
      else {
        control.hidden = true;
        control.insertAdjacentHTML("afterend", '<p role="status">Chưa có bản xem trước.</p>');
      }
    });
  }
  let anatomy;
  for (const control of modal.querySelectorAll("[data-review-question]")) {
    control.onclick = () => run(control, async () => {
      const version = versions.get(control.dataset.reviewVersion);
      const question = version.questions[Number(control.dataset.reviewQuestion)];
      const { questionMedia, quizAnatomy, mountQuestionMedia } = await import("./cloud-quiz.js");
      try {
        anatomy ||= await quizAnatomy();
      } catch {
        control.nextElementSibling.innerHTML = '<p role="status">Chưa tải được học liệu để xem trước.</p>';
        return;
      }
      if (!control.isConnected) return;
      const preview = control.nextElementSibling;
      preview.innerHTML = questionMedia(question);
      mountQuestionMedia(preview, question, anatomy, version.system_id, null, question.correctOptionId ?? "");
      control.hidden = true;
    });
  }
}
