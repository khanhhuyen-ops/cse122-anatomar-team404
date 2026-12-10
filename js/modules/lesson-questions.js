import { check, now, record, withRole } from '../api.js';
import { available, hasScope, ownedClass, teacherMaterialIndex } from './role-content.js';
import { studentAssignmentItem } from './role-assignments.js';

function lessonVersion(db, student, organId, reference) {
  if (reference) {
    const { assigned, assignment, version } = studentAssignmentItem(db, student, reference);
    check(assigned.type === 'organ' && assigned.organId === organId, 404, 'Bài cơ quan không khớp nhiệm vụ.');
    return { version, classId: assignment.classId };
  }
  const lesson = available(db, 'organ', student.id).find((entry) => entry.organId === organId);
  check(lesson, 404, 'Bài cơ quan không khả dụng.');
  return { version: db.contentVersions.find((entry) => entry.id === lesson.versionId) };
}

function eligibleClasses(db, student, version, classId) {
  return db.classes.filter((group) => group.status === 'open' && group.studentIds.includes(student.id) &&
    (!classId || group.id === classId) && (version.visibility !== 'class' || version.classIds.includes(group.id)) &&
    db.users.some((user) => user.id === group.teacherId && user.role === 'teacher' && user.status === 'active'));
}

function describe(db, question) {
  const version = db.contentVersions.find((entry) => entry.id === question.versionId);
  return { ...question, title: version?.title || 'Bài cơ quan', versionNumber: version?.versionNumber,
    className: db.classes.find((group) => group.id === question.classId)?.name,
    studentName: db.users.find((user) => user.id === question.studentId)?.displayName };
}

export function studentLessonQuestions(organId, reference) {
  return withRole('student', (db, student) => {
    const lessons = available(db, 'organ', student.id);
    const hasLesson = !organId || reference || lessons.some((lesson) => lesson.organId === organId);
    const context = organId && hasLesson ? lessonVersion(db, student, organId, reference) : null;
    const classes = context ? eligibleClasses(db, student, context.version, context.classId) : [];
    const questions = (db.lessonQuestions || []).filter((entry) => entry.studentId === student.id &&
      (!organId || hasLesson && entry.organId === organId))
      .map((entry) => ({ ...describe(db, entry), related: lessons.find((lesson) => lesson.id === entry.relatedId) })).reverse();
    return { classes, questions };
  });
}

export function askLessonQuestion(organId, reference, classId, message) {
  return withRole('student', (db, student) => {
    const { version, classId: taskClass } = lessonVersion(db, student, organId, reference);
    const group = eligibleClasses(db, student, version, taskClass).find((entry) => entry.id === classId);
    check(group, 422, 'Chọn lớp đang học bài này.');
    const text = String(message ?? '').trim();
    check(text.length >= 5 && text.length <= 1000, 422, 'Nhập câu hỏi từ 5 đến 1.000 ký tự.');
    const questions = db.lessonQuestions ??= [];
    const existing = questions.find((entry) => entry.studentId === student.id && entry.classId === classId &&
      entry.versionId === version.id && entry.text === text && !entry.answeredAt);
    if (existing) return existing;
    const question = record({ organId, systemId: version.systemId, versionId: version.id, studentId: student.id, classId, text });
    questions.push(question);
    db.notifications.push(record({ recipientId: group.teacherId, event: 'lesson-question', entityId: question.id }));
    return question;
  }, true);
}

function relatedMaterials(db, teacher, group, studentId) {
  return teacherMaterialIndex(db, teacher.id).filter((entry) => entry.type === 'organ' && !entry.archivedAt &&
    entry.published && hasScope(db, studentId, entry.published) &&
    (entry.published.visibility !== 'class' || entry.published.classIds.includes(group.id)))
    .map((entry) => ({ id: entry.id, title: entry.published.title }));
}

export function teacherLessonQuestions() {
  return withRole('teacher', (db, teacher) => (db.lessonQuestions || []).flatMap((entry) => {
    const group = db.classes.find((row) => row.id === entry.classId && row.teacherId === teacher.id);
    if (!group || !group.studentIds.includes(entry.studentId)) return [];
    return [{ ...describe(db, entry), active: group.status === 'open', materials: relatedMaterials(db, teacher, group, entry.studentId) }];
  }).reverse());
}

export function answerLessonQuestion(id, message, relatedId) {
  return withRole('teacher', (db, teacher) => {
    const question = (db.lessonQuestions || []).find((entry) => entry.id === id);
    const group = ownedClass(db, teacher, question?.classId);
    check(group.status === 'open' && group.studentIds.includes(question.studentId), 409, 'Sinh viên không còn thuộc lớp đang mở.');
    check(!question.answeredAt, 409, 'Câu hỏi đã được trả lời.');
    const answer = String(message ?? '').trim();
    check(answer.length >= 3 && answer.length <= 1500, 422, 'Nhập phản hồi từ 3 đến 1.500 ký tự.');
    check(!relatedId || relatedMaterials(db, teacher, group, question.studentId).some((entry) => entry.id === relatedId),
      422, 'Học liệu không còn khả dụng cho sinh viên.');
    Object.assign(question, { answer, relatedId, answeredAt: now(), answeredBy: teacher.id, updatedAt: now() });
    db.notifications.push(record({ recipientId: question.studentId, event: 'lesson-answer', entityId: id }));
  }, true);
}
