import { ApiError } from "../services/http-client.js";
import { assignedCloudSuggestions, teacherClassReport, teacherDashboardReports, remindClassStudents } from "../services/cloud-study-service.js";
import { teacherMaterials } from "../services/cloud-material-service.js";
import { teacherAssignmentRows, table } from "./assignment-pages.js";
import { badge, button, date, dialog, empty, esc, feedback, href, link, option, options,
  progressLine, select } from "./role-ui.js";

const page = "teacher-student-progress";
const small = (label) => '<small>' + esc(label) + '</small>';
const panel = (title, body) => '<section class="panel stack"><h2>' + esc(title) + '</h2>' + body + '</section>';
const ratio = (number, total) => total ? Math.round(number * 100 / total) + "%" : "—";
const average = (marks) => ratio(marks.reduce((sum, mark) => sum + mark, 0), marks.length);
const score = (attempt) => attempt.total > 0 && Number.isFinite(attempt.correct)
  ? attempt.correct / attempt.total : attempt.score / 100;
const itemInSystem = (item, system) => !system || item.systemId === system || item.systemIds?.includes(system);

function filterReport(report, { assignment, system, student }) {
  const selected = report.rows.find(({ id }) => id === student);
  if (student && !selected) throw new ApiError("Sinh viên không thuộc lớp này.", { status: 404 });
  const systems = report.systems.filter(({ id }) => !system || id === system);
  const tasks = report.tasks.filter((task) => (!assignment || task.id === assignment) &&
    task.items.some((item) => itemInSystem(item, system)));
  const scoped = (activity) => (!system || activity.systemId === system) && (!assignment || activity.assignmentId === assignment);
  const rows = (selected ? [selected] : report.rows).map((row) => ({
    ...row, quizzes: row.quizzes.filter(scoped), reviews: row.reviews.filter(scoped),
    memory: system ? row.bySystem.find(({ id }) => id === system) : row.memory,
  }));
  return { systems, tasks, rows };
}

function completions(tasks, row) {
  return tasks.flatMap((task) => row.tasks[task.id] || []);
}

function metrics(rows, tasks) {
  const assigned = rows.flatMap((row) => completions(tasks, row));
  return {
    memorized: average(rows.filter(({ memory }) => memory?.total).map(({ memory }) => memory.known / memory.total)),
    grade: average(rows.flatMap(({ quizzes }) => quizzes.map(score)).filter(Number.isFinite)),
    completion: ratio(assigned.filter(({ status }) => status === "complete").length, assigned.length),
  };
}

export function teacherClassMetrics(report) {
  return metrics(report.rows, report.tasks);
}

function memoryBars(systems, rows) {
  return systems.map((entry) => {
    const counts = rows.flatMap((row) => row.bySystem.find(({ id }) => id === entry.id) || []);
    return progressLine({ nameVi: entry.nameVi, known: counts.reduce((sum, item) => sum + item.known, 0),
      total: counts.reduce((sum, item) => sum + item.total, 0) });
  }).join("") || empty("Chưa có dữ liệu ghi nhớ cho hệ đã chọn.");
}

function flashcardStatus(reviews) {
  const done = reviews.filter(({ status }) => status === "completed");
  const source = done.length ? done : reviews;
  const planned = source.reduce((sum, entry) => sum + entry.total, 0);
  if (!planned) return "—";
  if (!done.length) return 'Đang ôn (' + source.reduce((sum, entry) => sum + entry.rated, 0) + '/' + planned + ' thẻ)';
  const known = done.reduce((sum, entry) => sum + entry.known, 0);
  return ratio(known, planned) + ' (' + known + '/' + planned + ' thẻ)';
}

function readingStatus(tasks, row, system) {
  const reading = tasks.flatMap((task) => task.items
    .filter((item) => item.kind === "reading" && itemInSystem(item, system))
    .map((item) => row.tasks[task.id]?.rows.find(({ itemId }) => itemId === item.id)));
  if (!reading.length) return "—";
  const confirmed = reading.filter((item) => item?.completedAt).length;
  const state = confirmed ? "Đã xác nhận" : reading.some(Boolean) ? "Đã mở, chưa xác nhận" : "Chưa mở";
  return state + " (" + confirmed + "/" + reading.length + ")";
}

function assignmentStatus(tasks, row) {
  const assigned = completions(tasks, row);
  if (!assigned.length) return "—";
  const complete = assigned.filter(({ status }) => status === "complete").length;
  const overdue = assigned.filter(({ status, late }) => status !== "complete" && late).length;
  if (assigned.length === 1) {
    const [progress] = assigned;
    const state = complete ? (progress.late ? "Hoàn thành muộn" : "Đã hoàn thành") :
      (overdue ? "Quá hạn · " : "") + (progress.status === "started" ? "Đang thực hiện" : "Chưa bắt đầu");
    return state + " (" + progress.completed + "/" + progress.total + ")";
  }
  return "Hoàn thành " + complete + "/" + assigned.length + (overdue ? " (" + overdue + " quá hạn)" : "");
}

function downloadReport(report, scoped, system) {
  const headers = ["Họ tên", "Email", "Tỷ lệ ghi nhớ cơ quan", "Điểm trắc nghiệm trung bình", "Tiến độ thẻ",
    "Xác nhận bài đọc", "Trạng thái nhiệm vụ"];
  const lines = scoped.rows.map((row) => {
    const data = metrics([row], scoped.tasks);
    return [row.name, row.email, data.memorized, data.grade, flashcardStatus(row.reviews),
      readingStatus(scoped.tasks, row, system), assignmentStatus(scoped.tasks, row)];
  });
  const cell = (input) => {
    const text = String(input ?? "");
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = '\uFEFF' + [headers, ...lines].map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const slug = report.group.name.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = ["tien-do", slug, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })]
    .filter(Boolean).join("-") + ".csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportTeacherClassProgress(classId) {
  const report = await teacherClassReport(classId);
  downloadReport(report, filterReport(report, {}));
}

function renderStudent(row, { systems, tasks }, group) {
  const missed = [...new Set(row.quizzes.flatMap(({ outcomes }) => outcomes.filter(({ correct }) => !correct)
    .map(({ label }) => label)).filter(Boolean))].slice(0, 5);
  const ownTasks = tasks.flatMap((task) => row.tasks[task.id] ? [{ ...task, result: row.tasks[task.id] }] : []);
  return panel(row.name, memoryBars(systems, [row])) +
    panel("Thẻ ghi nhớ và nội dung cần ôn", row.reviews.length
      ? table(["Nhóm thẻ", "Đã thuộc", "Cần ôn lại", "Chưa đánh giá"], row.reviews.map((review) => [
        esc(review.title), review.known, review.rated - review.known, review.total - review.rated,
      ])) : empty("Chưa có lượt ôn.")) +
    panel("Lịch sử trắc nghiệm", row.quizzes.length ? table(["Bài làm", "Số câu đúng", "Điểm", "Ngày nộp"], row.quizzes.map((quiz) => [
      esc(quiz.title), quiz.total > 0 ? quiz.correct + "/" + quiz.total : "—", ratio(score(quiz), 1), esc(date(quiz.submittedAt)),
    ])) : empty("Chưa làm bài.")) +
    (missed.length ? panel("Câu hỏi cần ôn lại", '<ul>' + missed.map((label) => '<li>' + esc(label) + '</li>').join("") + '</ul>') : "") +
    panel("Tiến độ nhiệm vụ", teacherAssignmentRows(ownTasks, [group]));
}

function commonMisses(rows) {
  const questions = new Map();
  for (const row of rows) {
    const seen = new Set();
    for (const quiz of row.quizzes) {
      const group = JSON.stringify([quiz.versionId || quiz.quizId, quiz.assignmentId, quiz.itemId]);
      if (seen.has(group)) continue;
      seen.add(group);
      for (const outcome of quiz.outcomes) {
        const key = JSON.stringify([group, outcome.id]);
        const item = questions.get(key) || { ...outcome, quiz, wrong: 0, total: 0 };
        item.total += 1;
        if (!outcome.correct) item.wrong += 1;
        questions.set(key, item);
      }
    }
  }
  return [...questions.values()].filter(({ wrong }) => wrong)
    .sort((a, b) => b.wrong / b.total - a.wrong / a.total).slice(0, 5);
}

function renderClass(report, scoped, selection) {
  const { group, choices } = report;
  const { rows, tasks, systems } = scoped;
  if (!rows.length) return panel("Thành viên", empty("Lớp chưa có thành viên."));
  const data = metrics(rows, tasks);
  const totals = [["Sinh viên", rows.length], ["Ghi nhớ trung bình", data.memorized],
    ["Điểm trắc nghiệm trung bình", data.grade], ["Hoàn thành nhiệm vụ", data.completion]];
  const missed = commonMisses(rows);
  return panel(group.name, '<dl class="facts">' + totals.map(([label, count]) =>
    '<div><dt>' + esc(label) + '</dt><dd>' + esc(count) + '</dd></div>').join("") + '</dl>') +
    (group.status === "open" ? '<div data-at-risk-slot></div>' : "") +
    panel("Ghi nhớ theo hệ", memoryBars(systems, rows)) +
    panel("Danh sách sinh viên", table(["Sinh viên", "Ghi nhớ", "Trắc nghiệm", "Hoàn thành nhiệm vụ"], rows.map((row) => {
      const result = metrics([row], tasks);
      return [link(page, row.name, { ...selection, student: row.id }), result.memorized, result.grade, result.completion];
    }))) +
    panel("Câu hỏi thường trả lời sai", missed.length ? '<p>Lấy lượt nộp cuối của mỗi sinh viên theo phiên bản bài và mục nhiệm vụ.</p>' +
      table(["Câu hỏi và bài", "Sai / đã nộp", "Chưa nộp", "Củng cố"], missed.map((entry) => {
        const matches = choices.filter((choice) => choice.systemId === entry.quiz.systemId);
        const lesson = matches.find((choice) => choice.type === "organ" && choice.organId === entry.organId) ||
          matches.find((choice) => choice.type === "flash" && choice.relatedOrganIds?.includes(entry.organId)) ||
          matches.find((choice) => choice.type === "flash") || matches[0];
        const version = entry.quiz.versionNumber ? "Bản " + entry.quiz.versionNumber : "";
        return [esc(entry.label) + small([entry.quiz.title, version].filter(Boolean).join(" · ")),
          entry.wrong + "/" + entry.total + " · " + ratio(entry.wrong, entry.total), rows.length - entry.total,
          lesson ? link("teacher-assignments", "Soạn bài củng cố", {
            new: "1", class: group.id, type: lesson.type, material: lesson.contentId, followup: "1",
          }) : "—"];
      })) : empty("Chưa có câu trả lời sai trong phạm vi đã chọn."));
}

const riskLabels = { all: "Tất cả", due_soon: "Sắp đến hạn ≤ 48 giờ", overdue: "Quá hạn",
  low_quiz: "Điểm trắc nghiệm dưới ngưỡng" };
const riskTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function describeRisk(signal) {
  if (signal.reason === "low_quiz") return signal.title + " · " + signal.correct + "/" + signal.total +
    " câu đúng · Ngưỡng " + signal.threshold + "%";
  return signal.title + " · " + signal.completed + "/" + signal.total + " mục · Hạn " + riskTime.format(new Date(signal.dueAt));
}

export function mountClassRiskPanel(root, reports) {
  if (!root) return;
  let reason = "all";
  let classId = "";
  function render(refocus) {
    const scope = reports.filter(({ group }) => !classId || group.id === classId);
    const all = scope.flatMap((report) => report.risks.map((row) => ({ ...row, report })));
    if (!reports.some(({ risks }) => risks.length)) {
      root.innerHTML = panel("Sinh viên cần chú ý", empty("Chưa có sinh viên cần chú ý trong phạm vi hiện tại."));
      return;
    }
    const eligible = (row, key) => key === "all" || row.signals.some((signal) => signal.reason === key);
    const visible = all.filter((row) => eligible(row, reason));
    const count = new Set(visible.map(({ id }) => id)).size;
    const multi = reports.length > 1;
    root.innerHTML = '<section class="panel at-risk-panel has-risks"><div class="section-heading"><div>' +
      '<h2>Sinh viên cần chú ý</h2>' + small("Dùng lượt nộp gần nhất và ngưỡng tối thiểu của mục đã giao. Ngưỡng mặc định là 70%.") +
      '</div><div class="actions">' + button("Nhắc " + count + " sinh viên", "data-bulk-remind" + (count ? "" : " disabled"), "primary") +
      '</div></div><div class="at-risk-controls"><div class="segmented at-risk-filters" role="group" aria-label="Lọc nhóm sinh viên cần chú ý">' +
      Object.entries(riskLabels).map(([key, label]) => button(label + " (" + all.filter((row) => eligible(row, key)).length + ")",
        'data-risk-filter="' + key + '" aria-pressed="' + String(reason === key) + '"', reason === key ? "selected" : "secondary")).join("") +
      '</div>' + (multi ? select("Lớp", "riskClass", option("", "Tất cả lớp đang mở") +
        options(reports.map(({ group }) => group), classId, "name")) : "") + '</div><div data-at-risk-list>' +
      (visible.length ? table(["Sinh viên", ...(multi ? ["Lớp"] : []), "Cảnh báo", "Chi tiết"], visible.map((row) => {
        const signals = row.signals.filter((signal) => reason === "all" || signal.reason === reason);
        return [link(page, row.name, { ...row.report.selection, class: row.report.group.id, student: row.id }),
          ...(multi ? [esc(row.report.group.name)] : []),
          '<div class="at-risk-badges">' + [...new Set(signals.map((item) => item.reason))].map((key) =>
            badge(key === "due_soon" && signals.some((signal) => signal.urgency === 1)
              ? "Sắp đến hạn ≤ 24 giờ" : riskLabels[key], key === "overdue" ? "bad" : "warn")).join("") + '</div>',
          '<div class="at-risk-detail">' + signals.map((signal) => small(describeRisk(signal))).join("") + '</div>'];
      })) : empty("Chưa có sinh viên khớp bộ lọc.")) + '</div></section>';
    for (const control of root.querySelectorAll("[data-risk-filter]")) {
      control.onclick = () => {
        reason = control.dataset.riskFilter;
        render('[data-risk-filter="' + reason + '"]');
      };
    }
    const classSelect = root.querySelector("[name=riskClass]");
    if (classSelect) classSelect.onchange = () => {
      classId = classSelect.value;
      render("[name=riskClass]");
    };
    root.querySelector("[data-bulk-remind]").onclick = () => dialog("Nhắc sinh viên",
      '<p>Gửi thông báo trong ứng dụng cho ' + count + ' sinh viên trong phạm vi đang xem.</p>', async () => {
        const responses = await Promise.allSettled(scope.filter((report) => visible.some((row) => row.report === report)).map((report) => remindClassStudents(report.group.id,
          visible.filter((row) => row.report === report).map(({ id }) => id), report.selection || {}, reason)));
        const results = responses.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
        const failed = responses.length - results.length;
        if (failed && !results.length) throw responses[0].reason;
        return () => {
          const sent = results.reduce((sum, row) => sum + row.sent, 0);
          const skipped = results.reduce((sum, row) => sum + row.skipped, 0);
          const message = sent || skipped ? 'Đã gửi ' + sent + ' lời nhắc.' +
            (skipped ? ' Có ' + skipped + ' lời nhắc đã gửi hôm nay.' : '') :
            "Danh sách đã thay đổi. Hiện không có sinh viên cần nhắc.";
          feedback(message + (failed ? ' Có ' + failed + ' lớp cần thử lại.' : ''), Boolean(failed));
        };
      }, "Gửi lời nhắc");
    if (refocus) root.querySelector(refocus)?.focus();
  }
  render();
}

export async function mountTeacherCloudProgress(root, classes, query = new URLSearchParams(location.search)) {
  if (!classes.length) {
    root.innerHTML = panel("Lớp học", empty("Tạo lớp để xem tiến độ sinh viên.") + link("teacher-class-management", "Quản lý lớp"));
    return;
  }
  const selection = {
    class: query.get("class") || classes[0].id, student: query.get("student") || "",
    system: query.get("system") || "", assignment: query.get("assignment") || "",
  };
  const report = await teacherClassReport(selection.class, selection);
  const scoped = filterReport(report, selection);
  root.innerHTML = '<form class="filters" method="get">' +
    select("Lớp", "class", options(classes, selection.class, "name")) +
    select("Sinh viên", "student", option("", "Tất cả sinh viên") + options(report.rows, selection.student, "name")) +
    select("Hệ cơ quan", "system", option("", "Tất cả hệ") + options(report.systems, selection.system)) +
    select("Nhiệm vụ", "assignment", option("", "Tất cả nhiệm vụ") + options(report.tasks, selection.assignment, "title")) +
    '<button type="submit" class="primary">Áp dụng</button></form>' +
    '<div class="actions">' + button("Xuất báo cáo (.csv)", "data-export-csv") + '</div>' +
    (report.frozenAt ? '<p class="notice">Báo cáo chốt ngày ' + esc(date(report.frozenAt)) + '.</p>' :
      report.group.status === "archived" ? '<p class="notice">Lớp đã lưu trữ. Hiển thị dữ liệu hiện còn trong hệ thống.</p>' : "") +
    (selection.student ? renderStudent(scoped.rows[0], scoped, report.group) : renderClass(report, scoped, selection));
  root.querySelector("[name=class]").onchange = (event) => location.assign(href(page, { class: event.target.value }));
  root.querySelector("[data-export-csv]").onclick = () => downloadReport(report, scoped, selection.system);
  mountClassRiskPanel(root.querySelector("[data-at-risk-slot]"), [{ ...report, selection }]);
}

export async function mountTeacherDashboard(root, teacherId) {
  const [reports, { entries }, suggestions] = await Promise.all([
    teacherDashboardReports(), teacherMaterials(), assignedCloudSuggestions(teacherId),
  ]);
  const materials = entries.filter((entry) => !entry.archivedAt);
  const pending = materials.filter((entry) => entry.version.state === "pending");
  const rejected = materials.filter((entry) => entry.version.state === "rejected");
  const proposals = suggestions.filter(({ status }) => status === "pending");
  const tasks = reports.flatMap((report) => report.tasks.filter(({ state }) => state === "active"));
  const upcoming = tasks.filter((task) => Date.parse(task.dueAt) - Date.now() <= 3 * 86400000);
  const cards = [
    ["Lớp đang mở", reports.length, "teacher-class-management", { status: "open" }],
    ["Sinh viên", new Set(reports.flatMap((report) => report.rows.map(({ id }) => id))).size, "teacher-class-management"],
    ["Học liệu đã xuất bản", materials.filter((entry) => entry.publishedVersionId).length, "teacher-library", { status: "published" }],
    ["Học liệu chờ duyệt", pending.length, "teacher-library", { status: "pending" }],
    ["Đề xuất chưa xử lý", proposals.length, "teacher-proposals", { status: "pending" }],
    ["Nhiệm vụ đang hoạt động", tasks.length, "teacher-assignments", { status: "active" }],
  ];
  const action = (tag, route, title, params) => '<article class="record"><div><strong>' + esc(title) +
    '</strong>' + small(tag) + '</div>' + link(route, "Mở", params) + '</article>';
  const materialTask = (entry, state) => action(state, "teacher-library", entry.version.title, { edit: entry.id });
  const classRows = reports.map((report) => {
    const result = metrics(report.rows, report.tasks);
    const needStudy = report.systems.map((system) => {
      const missing = report.rows.flatMap((row) => row.bySystem.find(({ id }) => id === system.id) || [])
        .reduce((sum, one) => sum + one.total - one.known, 0);
      return { ...system, missing };
    }).filter(({ missing }) => missing).sort((a, b) => b.missing - a.missing).slice(0, 3);
    return [link(page, report.group.name, { class: report.group.id }), result.memorized, result.completion, result.grade,
      esc(needStudy.map(({ nameVi }) => nameVi).join(", ") || "—")];
  });
  root.innerHTML = '<div class="heading"><h1>Tổng quan giảng dạy</h1></div><div class="actions">' +
    link("teacher-library", "Tạo học liệu", {}, "primary") + link("teacher-class-management", "Tạo lớp học", { new: "1" }) +
    link("teacher-assignments", "Giao nhiệm vụ", { new: "1" }) + link("teacher-visual-builder", "Mở Atlas giảng dạy") + '</div>' +
    '<div class="grid three teaching-statistics">' + cards.map(([label, count, route, params]) =>
      '<a class="panel statistic" href="' + esc(href(route, params)) + '"><strong>' + count + '</strong><span>' + esc(label) + '</span></a>'
    ).join("") + '</div><div data-at-risk-slot></div>' +
    panel("Tiến độ theo lớp", classRows.length ? table(
      ["Lớp", "Ghi nhớ trung bình", "Hoàn thành nhiệm vụ", "Điểm trắc nghiệm", "Hệ cần ôn"], classRows) : empty("Chưa có lớp đang mở.")) +
    panel("Công việc cần xử lý", [
      ...proposals.map((entry) => action("Đề xuất mới", "teacher-proposals", entry.requested_name, { proposal: entry.id })),
      ...rejected.map((entry) => materialTask(entry, "Bị từ chối")),
      ...upcoming.map((entry) => action("Hạn " + date(entry.dueAt), "teacher-assignments", entry.title, { assignment: entry.id })),
      ...pending.map((entry) => materialTask(entry, "Chờ duyệt")),
    ].join("") || empty("Chưa có công việc cần xử lý."));
  mountClassRiskPanel(root.querySelector("[data-at-risk-slot]"), reports);
}
