import { check, newId, now, record, withRole } from '../api.js';
import { contentLabels, hasScope, item, ownedClass, teacherMaterialIndex } from './role-content.js';
import { isModelResource } from './organ-model-media.js';
import { textbook, textbookPages, textbookSection, textbookSections } from './textbook.js';

export const assignmentLabels = {
  draft: 'Bản nháp', assigned: 'Đã giao', active: 'Đang hoạt động', closed: 'Đã đóng', cancelled: 'Đã hủy'
};
export const assignmentKinds = { theory: 'Đọc tài liệu', model: 'Khám phá 3D', flash: 'Ôn thẻ', quiz: 'Làm trắc nghiệm',
  visual: 'Đọc sơ đồ', resource: 'Đọc tài nguyên', reading: 'Đọc giáo trình' };

export function assignmentState(entry, time = now()) {
  return entry.status === 'assigned' && (!entry.startsAt || entry.startsAt <= time) && entry.dueAt >= time ? 'active' : entry.status;
}

const overdue = (entry, time) => Boolean(entry.dueAt && time > entry.dueAt);
const courseScope = (scope, classId) => scope?.visibility !== 'class' || scope.classIds.includes(classId);
const scopeFor = (version) => version.atlasScope || version.svg;
const itemKey = ({ type, contentId, resourceId }) => [type, contentId, resourceId || ''].join('|');

const readingChoices = textbookSections.map((section) => ({
  type: 'reading', kind: 'reading', contentId: textbook.id, versionId: textbook.versionId,
  resourceId: section.id, systemId: section.systemIds[0] || '', systemIds: section.systemIds,
  title: section.title, pages: textbookPages(section)
}));

function choices(db, teacherId, classId) {
  const materials = teacherMaterialIndex(db, teacherId).flatMap(({ id, type, organId, archivedAt, published: version }) => {
    if (archivedAt || version?.state !== 'published' || !courseScope(version, classId) ||
      type === 'visual' && !courseScope(scopeFor(version), classId)) return [];
    const info = { type, organId: organId || version.organId, contentId: id, versionId: version.id, versionNumber: version.versionNumber,
      systemId: version.systemId, title: version.title, kind: type === 'organ' ? 'theory' : type,
      relatedOrganIds: (version.cards || version.questions || version.annotations || []).map((entry) => entry.organId) };
    const resources = (version.resources || []).filter((entry) => courseScope(entry, classId));
    return [info, ...resources.map((entry) => ({ ...info, resourceId: entry.id,
      title: entry.title, kind: isModelResource(entry) ? 'model' : 'resource' }))];
  });
  return [...materials, ...readingChoices];
}

export function assignmentStudentProgress(db, entry, studentId, time = now()) {
  const rows = db.assignmentProgress.filter((row) => row.assignmentId === entry.id && row.studentId === studentId);
  const completed = entry.items.flatMap((item) => rows.find((row) => row.itemId === item.id && row.completedAt) || []);
  const completedAt = entry.items.length && completed.length === entry.items.length ?
    completed.map((row) => row.completedAt).sort().at(-1) : null;
  const status = completedAt ? 'complete' : rows.length ? 'started' : 'new';
  return { rows, completed: completed.length, total: entry.items.length, status, completedAt,
    late: status === 'complete' ? completedAt > entry.dueAt : entry.status !== 'draft' && overdue(entry, time) };
}

export function assignmentReports(db, group) {
  return db.assignments.filter((entry) => entry.classId === group.id && entry.status !== 'draft').map((entry) => ({
    ...entry, state: assignmentState(entry), students: group.studentIds.map((id) => ({
      id, displayName: db.users.find((user) => user.id === id)?.displayName || 'Tài khoản đã gỡ',
      ...assignmentStudentProgress(db, entry, id)
    }))
  }));
}

export function teacherAssignments() {
  return withRole('teacher', (db, user) => {
    const groups = db.classes.filter((group) => group.teacherId === user.id);
    return {
      groups, choices: Object.fromEntries(groups.filter((group) => group.status === 'open')
        .map(({ id }) => [id, choices(db, user.id, id)])),
      entries: groups.flatMap((group) => [
        ...(group.assignmentSnapshot || assignmentReports(db, group)),
        ...db.assignments.filter((entry) => entry.classId === group.id && entry.status === 'draft')
          .map((entry) => ({ ...entry, state: 'draft', students: [] }))
      ])
    };
  });
}

function timeInput(value, message, optional = false) {
  if (optional && !value) return null;
  const time = new Date(value);
  check(value && Number.isFinite(time.getTime()), 422, message);
  return time.toISOString();
}

const vietnamDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export const studyDay = (isoDate) => vietnamDay.format(new Date(isoDate));

function notifyStudent(db, studentId, message, time) {
  const day = time && studyDay(time);
  const alreadySent = db.notifications.some((notice) => notice.recipientId === studentId &&
    (message.assignmentId ? notice.event === message.event && notice.assignmentId === message.assignmentId :
      notice.reminderKey === message.reminderKey) && (!day || notice.createdAt && studyDay(notice.createdAt) === day));
  if (alreadySent) return false;
  db.notifications.push(record({ ...message, recipientId: studentId, readAt: null, ...(time ? { createdAt: time } : {}) }));
  return true;
}

function tell(db, entry, group, event) {
  const time = event === 'assignment-reminder' ? now() : null;
  for (const id of group.studentIds) notifyStudent(db, id, { event, assignmentId: entry.id }, time);
}

export function saveAssignment(id, input, revision, send = false) {
  return withRole('teacher', (db, user) => {
    let entry = db.assignments.find((item) => item.id === id);
    if (entry) {
      ownedClass(db, user, entry.classId);
      if (send && entry.status === 'assigned' && entry.editRevision === revision) return entry;
      if (!send && entry.status === 'draft' && entry.editRevision === revision && entry.editKey === input.editKey) return entry;
      check(entry.status === 'draft' && entry.updatedAt === revision, 409, 'Nhiệm vụ đã thay đổi. Hãy tải lại.');
    }
    const group = ownedClass(db, user, input.classId);
    check(group.status === 'open', 409, 'Lớp đã lưu trữ.');
    const title = input.title.trim();
    check(title, 422, 'Nhập tên nhiệm vụ.');
    const startsAt = timeInput(input.startsAt, 'Thời điểm bắt đầu không hợp lệ.', true);
    const dueAt = timeInput(input.dueAt, 'Nhập hạn hoàn thành hợp lệ.');
    check(!startsAt || startsAt < dueAt, 422, 'Hạn hoàn thành cần sau thời điểm bắt đầu.');
    if (send) check(dueAt > now() && input.items.length, 422, 'Chọn học liệu và hạn hoàn thành trong tương lai.');
    const available = new Map(choices(db, user.id, group.id).map((row) => [itemKey(row), row]));
    const keys = new Set();
    const items = input.items.map((row) => {
      const candidate = available.get(row.key);
      check(candidate && candidate.versionId === row.versionId && !keys.has(row.key), 422,
        'Học liệu trùng, đã đổi phiên bản hoặc ngoài phạm vi của lớp.');
      keys.add(row.key);
      const minimum = row.minimumScore === '' || candidate.type !== 'quiz' ? null : Number(row.minimumScore);
      check(minimum === null || Number.isInteger(minimum) && minimum >= 0 && minimum <= 100, 422, 'Điểm yêu cầu từ 0 đến 100.');
      const { relatedOrganIds, ...material } = candidate;
      return { ...material, id: entry?.items.find((item) => itemKey(item) === row.key)?.id || newId(),
        minimumScore: minimum,
        ...(candidate.type === 'quiz' ? {
          shuffleQuestions: Boolean(row.shuffleQuestions),
          shuffleOptions: Boolean(row.shuffleOptions)
        } : {}) };
    });
    if (!entry) {
      entry = record({ id });
      db.assignments.push(entry);
    }
    Object.assign(entry, { title, description: input.description.trim(), classId: group.id, startsAt, dueAt, items, updatedAt: now(),
      status: send ? 'assigned' : 'draft', editRevision: revision, editKey: input.editKey, ...(send ? { assignedAt: now() } : {}) });
    if (send) tell(db, entry, group, 'assignment-assigned');
    return entry;
  }, true);
}

export function assignmentAction(id, action, value) {
  return withRole('teacher', (db, user) => {
    const entry = db.assignments.find((item) => item.id === id);
    const group = ownedClass(db, user, entry?.classId);
    check(group.status === 'open', 409, 'Lớp đã lưu trữ.');
    if ((action === 'close' && entry.status === 'closed') || (action === 'cancel' && entry.status === 'cancelled')) return entry;
    check(entry.status === 'assigned' || action === 'cancel' && entry.status === 'draft', 409, 'Nhiệm vụ không còn mở.');
    if (action === 'remind') tell(db, entry, group, 'assignment-reminder');
    else if (action === 'deadline') {
      const deadline = timeInput(value, 'Nhập hạn mới hợp lệ.');
      check(deadline > now() && (!entry.startsAt || deadline > entry.startsAt), 422, 'Hạn mới phải sau hiện tại và thời điểm bắt đầu.');
      entry.dueAt = deadline;
    } else if (action === 'close' || action === 'cancel') {
      entry.status = action === 'close' ? 'closed' : 'cancelled';
      entry.closedAt = now();
    } else check(false, 422, 'Thao tác không hợp lệ.');
    entry.updatedAt = now();
    return entry;
  }, true);
}

export function studentAssignments() {
  return withRole('student', (db, user) => db.assignments.flatMap((entry) => {
    const group = db.classes.find((group) => group.id === entry.classId && group.studentIds.includes(user.id));
    if (!group || entry.status === 'draft' || entry.status === 'cancelled' && !entry.assignedAt) return [];
    return [{ ...entry, className: group.name, state: assignmentState(entry), readOnly: group.status !== 'open',
      ...assignmentStudentProgress(db, entry, user.id) }];
  }));
}

export function studentAssignmentItem(db, user, reference, active = false) {
  const assignment = db.assignments.find((entry) => entry.id === reference.assignmentId);
  const group = db.classes.find((group) => group.id === assignment?.classId && group.status === 'open' && group.studentIds.includes(user.id));
  check(group && ['assigned', 'closed'].includes(assignment.status), 404, 'Nhiệm vụ hiện không khả dụng.');
  check((!assignment.startsAt || assignment.startsAt <= now()) && (!active || assignment.status === 'assigned'),
    409, 'Nhiệm vụ chưa mở hoặc đã đóng.');
  const assigned = assignment.items.find((entry) => entry.id === reference.itemId);
  check(assigned, 404, 'Học liệu không thuộc nhiệm vụ.');
  if (assigned.type === 'reading') {
    const section = textbookSection(assigned.resourceId);
    check(section && assigned.contentId === textbook.id && assigned.versionId === textbook.versionId,
      404, 'Phiên bản bài đọc hiện không khả dụng.');
    return { assigned, assignment, version: textbook, resources: [], section };
  }
  const entity = item(db, assigned.type, assigned.contentId);
  const version = db.contentVersions.find((entry) => entry.id === assigned.versionId && entry.contentId === entity.id && entry.state === 'published');
  check(version && !entity.archivedAt && hasScope(db, user.id, version) &&
    (assigned.type !== 'visual' || !scopeFor(version) || hasScope(db, user.id, scopeFor(version))), 404, 'Phiên bản học liệu hiện không khả dụng.');
  const resources = (version.resources || []).filter((resource) => hasScope(db, user.id, resource));
  check(!assigned.resourceId || resources.some((resource) => resource.id === assigned.resourceId), 404, 'Tài nguyên không còn thuộc phạm vi của bạn.');
  return { assigned, assignment, version, resources };
}

export function assignmentMaterial(reference) {
  return withRole('student', (db, user) => {
    const { assigned, assignment, version, resources, section } = studentAssignmentItem(db, user, reference);
    const { questions, cards, ...material } = version;
    return { assigned, assignment, section, material: { ...material, id: assigned.contentId, resources, count: questions?.length || cards?.length },
      progress: assignmentStudentProgress(db, assignment, user.id) };
  });
}

export function recordAssignmentProgress(db, user, reference, evidence = {}) {
  const { assigned } = studentAssignmentItem(db, user, reference, true);
  let row = db.assignmentProgress.find((entry) => entry.assignmentId === reference.assignmentId &&
    entry.itemId === reference.itemId && entry.studentId === user.id);
  if (!row) {
    row = record({ ...reference, studentId: user.id });
    db.assignmentProgress.push(row);
  }
  if (row.completedAt) return row;
  if (evidence.attemptId) {
    row.attemptId = evidence.attemptId;
    row.score = evidence.correct;
    row.total = evidence.total;
  }
  if (evidence.reviewId) row.reviewId = evidence.reviewId;
  if (evidence.confirmed || evidence.reviewId || evidence.attemptId &&
     (assigned.minimumScore === null || evidence.correct * 100 >= assigned.minimumScore * evidence.total)) row.completedAt = now();
  row.updatedAt = now();
  return row;
}

export function confirmAssignmentItem(reference, done) {
  return withRole('student', (db, user) => {
    const { assigned } = studentAssignmentItem(db, user, reference, true);
    check(!done || !['quiz', 'flash'].includes(assigned.kind), 422, 'Hoàn thành lượt làm hoặc lượt ôn để ghi nhận kết quả.');
    return recordAssignmentProgress(db, user, reference, { confirmed: done });
  }, true);
}

export function queueStudyReminders(db, teacher, targets, time) {
  let sent = 0;
  let skipped = 0;
  for (const { studentId, classId, assignmentIds } of targets) {
    const group = ownedClass(db, teacher, classId);
    if (group.status !== 'open' || !group.studentIds.includes(studentId)) continue;
    const assignments = db.assignments.filter((entry) => entry.classId === classId && assignmentIds.includes(entry.id) &&
      entry.status === 'assigned' && (!entry.startsAt || entry.startsAt <= time));
    const messages = assignments.length ? assignments.map(({ id }) => ({ event: 'assignment-reminder', assignmentId: id })) : [{
      reminderKey: 'class:' + group.id,
      kind: 'study-reminder',
      title: 'Nhắc nhở ôn tập',
      message: 'Giảng viên nhắc bạn ôn tập và xem lại kết quả trắc nghiệm trong lớp ' + group.name + '.',
      href: 'student-dashboard.html'
    }];
    for (const message of messages) {
      if (notifyStudent(db, studentId, message, time)) sent += 1;
      else skipped += 1;
    }
  }
  return { sent, skipped };
}

export { itemKey };
