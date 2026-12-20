import { check, now, withRole } from '../api.js';
import { ownedClass } from './role-content.js';
import { assignmentReports, assignmentStudentProgress, queueStudyReminders, studyDay } from './role-assignments.js';
import { classProgressRows, studyInClass } from './role-learning.js';

const quizThreshold = 70;
const hour = 3_600_000;
const riskOrder = { overdue: 0, within24h: 1, within48h: 2, low_quiz: 3 };
const riskFields = { overdue: 'overdueItems', due_soon: 'dueSoonItems', low_quiz: 'lowQuizItems' };

const itemInSystem = (entry, systemId) => !systemId || entry.systemId === systemId || entry.systemIds?.includes(systemId);
const assignmentInSystem = (entry, systemId) => !systemId || entry.items.some((item) => itemInSystem(item, systemId));

function latestLowQuizAttempts(db, attempts) {
  const latest = new Map();
  for (const attempt of attempts) {
    const key = JSON.stringify([attempt.quizId, attempt.assignmentId, attempt.itemId]);
    if (!latest.has(key) || latest.get(key).submittedAt < attempt.submittedAt) latest.set(key, attempt);
  }
  return [...latest.values()].flatMap((attempt) => {
    const assigned = db.assignments.find((entry) => entry.id === attempt.assignmentId);
    const item = assigned?.items.find((entry) => entry.id === attempt.itemId);
    const threshold = item?.minimumScore ?? quizThreshold;
    const { correct, total } = attempt.result;
    const scorePercent = 100 * correct / total;
    return scorePercent < threshold ? [{
      title: attempt.title, assignmentId: assigned?.id, correct, total, scorePercent, threshold
    }] : [];
  });
}

export function classifyAtRiskFromDb(db, teacherId, filters = {}, time = now()) {
  const { classId, systemId, assignmentId, reason = 'all' } = filters;
  const classes = db.classes.filter((entry) => entry.teacherId === teacherId && entry.status === 'open' &&
    (!classId || entry.id === classId));
  const students = new Map(db.users.map((account) => [account.id, account]));
  const currentTime = Date.parse(time);
  const items = classes.flatMap((group) => {
    const assignments = db.assignments.filter((entry) => entry.classId === group.id && entry.status === 'assigned' &&
      (!entry.startsAt || entry.startsAt <= time) && (!assignmentId || entry.id === assignmentId) && assignmentInSystem(entry, systemId));
    const attempts = db.quizAttempts.filter((entry) => entry.status === 'submitted' && entry.result?.total > 0 &&
      (!systemId || entry.systemId === systemId) && (!assignmentId || entry.assignmentId === assignmentId) && studyInClass(db, entry, group.id));
    return group.studentIds.flatMap((studentId) => {
      const student = students.get(studentId);
      if (student?.role !== 'student' || student.status === 'disabled' || student.isActive === false) return [];
      const overdueItems = [];
      const dueSoonItems = [];
      for (const assignment of assignments) {
        const remaining = Date.parse(assignment.dueAt) - currentTime;
        if (!Number.isFinite(remaining) || remaining > 48 * hour) continue;
        const { completed, total } = assignmentStudentProgress(db, assignment, studentId, time);
        if (!total || completed === total) continue;
        const item = { assignmentId: assignment.id, title: assignment.title, dueAt: assignment.dueAt, completed, total };
        if (remaining < 0) overdueItems.push(item);
        else dueSoonItems.push({ ...item, within24h: remaining <= 24 * hour });
      }
      const lowQuizItems = latestLowQuizAttempts(db, attempts.filter((entry) => entry.studentId === studentId));
      const details = { overdueItems, dueSoonItems, lowQuizItems };
      const reasons = Object.keys(riskFields).filter((code) => details[riskFields[code]].length);
      if (!reasons.length || reason !== 'all' && !reasons.includes(reason)) return [];
      const urgency = overdueItems.length ? 'overdue' : dueSoonItems.some((item) => item.within24h) ? 'within24h' :
        dueSoonItems.length ? 'within48h' : 'low_quiz';
      return [{
        studentId, displayName: student.displayName || student.name, email: student.email,
        classId: group.id, className: group.name, ...details, reasons,
        urgency: riskOrder[urgency]
      }];
    });
  });
  return items.sort((left, right) => left.urgency - right.urgency || left.displayName.localeCompare(right.displayName, 'vi'));
}

export function teacherAtRiskStudents(filters = {}) {
  return withRole('teacher', (db, user) => classifyAtRiskFromDb(db, user.id, filters));
}

export function remindAtRiskStudents(filters, recipients) {
  return withRole('teacher', (db, user) => {
    const time = now();
    const shown = new Set(recipients.map((entry) => entry.classId + '|' + entry.studentId));
    const targets = classifyAtRiskFromDb(db, user.id, filters, time)
      .filter((entry) => shown.has(entry.classId + '|' + entry.studentId))
      .map((entry) => {
        const fields = filters.reason && filters.reason !== 'all' ? [riskFields[filters.reason]] : Object.values(riskFields);
        const assignmentIds = fields.flatMap((field) => entry[field].map((item) => item.assignmentId)).filter(Boolean);
        return { classId: entry.classId, studentId: entry.studentId, assignmentIds };
      });
    return queueStudyReminders(db, user, targets, time);
  }, true);
}

export function formatReminderFeedback({ sent, skipped }) {
  if (!sent && !skipped) return 'Danh sách đã thay đổi. Hiện không có sinh viên cần nhắc trong phạm vi đã chọn.';
  return 'Đã gửi ' + sent + ' lời nhắc.' + (skipped ? ' Bỏ qua ' + skipped + ' lời nhắc đã gửi hôm nay.' : '');
}

const csvHeaders = ['Họ tên', 'Email', 'Tỷ lệ ghi nhớ cơ quan', 'Điểm trắc nghiệm trung bình', 'Tiến độ thẻ',
  'Xác nhận bài đọc', 'Trạng thái nhiệm vụ'];

function csvCell(value) {
  const text = String(value ?? '');
  // Keep spreadsheet applications from evaluating names and other user-entered text as formulas.
  const literal = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return /[",\r\n]/.test(literal) ? '"' + literal.replace(/"/g, '""') + '"' : literal;
}

function filenamePart(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
}

function downloadCsv(csv, filename) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const percent = (known, total) => total > 0 ? Math.round(100 * known / total) + '%' : '—';

function flashcardStatus(reviews, open) {
  const total = reviews.reduce((sum, entry) => sum + entry.total, 0);
  if (total) {
    const known = reviews.reduce((sum, entry) => sum + entry.known, 0);
    return percent(known, total) + ' (' + known + '/' + total + ' thẻ)';
  }
  const planned = open.reduce((sum, entry) => sum + entry.cardIds.length, 0);
  const rated = open.reduce((sum, entry) => sum + Object.keys(entry.ratings).length, 0);
  return planned ? 'Đang ôn (' + rated + '/' + planned + ' thẻ)' : '—';
}

function readingStatus(assignments, studentId, systemId) {
  let planned = 0;
  let opened = 0;
  let confirmed = 0;
  for (const assignment of assignments) {
    const student = assignment.students.find((row) => row.id === studentId);
    for (const item of assignment.items.filter((entry) => entry.kind === 'reading' && itemInSystem(entry, systemId))) {
      planned += 1;
      const row = student?.rows.find((entry) => entry.itemId === item.id);
      if (row) opened += 1;
      if (row?.completedAt) confirmed += 1;
    }
  }
  if (!planned) return '—';
  const state = confirmed ? 'Đã xác nhận' : opened ? 'Đã mở, chưa xác nhận' : 'Chưa mở';
  return state + ' (' + confirmed + '/' + planned + ')';
}

function assignmentStatus(assignments, studentId) {
  const rows = assignments.flatMap((entry) => entry.students.filter((student) => student.id === studentId));
  if (!rows.length) return '—';
  if (rows.length > 1) {
    const done = rows.filter((row) => row.status === 'complete').length;
    const late = rows.filter((row) => row.late && row.status !== 'complete').length;
    return 'Hoàn thành ' + done + '/' + rows.length + (late ? ' (' + late + ' quá hạn)' : '');
  }
  const [row] = rows;
  const state = row.status === 'complete' ? (row.late ? 'Hoàn thành muộn' : 'Đã hoàn thành') :
    (row.late ? 'Quá hạn · ' : '') + (row.status === 'started' ? 'Đang thực hiện' : 'Chưa bắt đầu');
  return state + ' (' + row.completed + '/' + row.total + ')';
}

export function buildStudentExportFromDb(db, teacherId, { classId, studentId, systemId, assignmentId }) {
  const group = ownedClass(db, { id: teacherId }, classId);
  check(!studentId || group.studentIds.includes(studentId), 404, 'Sinh viên không thuộc lớp này.');
  const system = db.bodySystems.find((entry) => entry.id === systemId);
  check(!systemId || system, 404, 'Không tìm thấy hệ cơ quan.');
  const allAssignments = group.assignmentSnapshot || assignmentReports(db, group);
  const assignment = allAssignments.find((entry) => entry.id === assignmentId);
  check(!assignmentId || assignment, 404, 'Nhiệm vụ không thuộc lớp này.');

  const assignments = allAssignments.filter((entry) => entry.assignedAt && (!assignmentId || entry.id === assignmentId) &&
    assignmentInSystem(entry, systemId));
  const scoped = (entry) => (!systemId || entry.systemId === systemId) && (!assignmentId || entry.assignmentId === assignmentId);
  const openReviews = group.status === 'open' ? db.flashcardReviews.filter((entry) =>
    entry.status === 'open' && scoped(entry) && studyInClass(db, entry, group.id)) : [];
  const rows = classProgressRows(db, group).filter((row) => !studentId || row.studentId === studentId).map((row) => {
    const grade = row.attempts.filter((entry) => entry.total > 0 && scoped(entry));
    const level = systemId ? row.systems.find((entry) => entry.id === systemId) : row.aggregate;
    return [
      row.displayName,
      db.users.find((entry) => entry.id === row.studentId)?.email || '—',
      percent(level?.known, level?.total),
      percent(grade.reduce((sum, entry) => sum + entry.correct / entry.total, 0), grade.length),
      flashcardStatus(row.reviews.filter(scoped), openReviews.filter((entry) => entry.studentId === row.studentId)),
      readingStatus(assignments, row.studentId, systemId),
      assignmentStatus(assignments, row.studentId)
    ];
  });
  const parts = [group.name, system?.nameVi, assignment?.title].filter(Boolean).map(filenamePart).filter(Boolean);
  const filename = ['tien-do', ...parts, studyDay(now())].join('-') + '.csv';
  const csv = '\uFEFF' + [csvHeaders, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  return { csv, filename, count: rows.length };
}

export async function teacherExportStudentCsv(filters) {
  const result = await withRole('teacher', (db, user) => buildStudentExportFromDb(db, user.id, filters));
  downloadCsv(result.csv, result.filename);
  return result;
}
