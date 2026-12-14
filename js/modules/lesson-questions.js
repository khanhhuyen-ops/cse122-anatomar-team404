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

function activeStudentClasses(db, studentId) {
  return new Map(
    db.classes
      .filter((group) => group.status === 'open' && Array.isArray(group.studentIds) && group.studentIds.includes(studentId))
      .map((group) => [group.id, group])
  );
}

function buildClassFaqs(db, student, organId, lessons, taskClassId) {
  if (!organId) return [];
  const enrolledClasses = activeStudentClasses(db, student.id);
  if (!enrolledClasses.size) return [];
  return (db.lessonQuestions || [])
    .filter((entry) => {
      if (!entry.isFaq || !entry.answeredAt || !entry.answer) return false;
      if (entry.organId !== organId) return false;
      if (!enrolledClasses.has(entry.classId)) return false;
      if (taskClassId && entry.classId !== taskClassId) return false;
      return true;
    })
    .map((entry) => {
      const group = enrolledClasses.get(entry.classId);
      const version = db.contentVersions.find((row) => row.id === entry.versionId);
      const related = entry.relatedId ? lessons.find((lesson) => lesson.id === entry.relatedId) || null : null;
      return {
        id: entry.id,
        organId: entry.organId,
        systemId: entry.systemId,
        classId: entry.classId,
        className: group.name,
        title: version?.title || 'Bài cơ quan',
        versionNumber: version?.versionNumber,
        text: entry.text,
        answer: entry.answer,
        answeredAt: entry.answeredAt,
        faqPinnedAt: entry.faqPinnedAt || entry.updatedAt || entry.answeredAt,
        related: related ? { id: related.id, organId: related.organId, systemId: related.systemId, title: related.title } : null
      };
    })
    .sort((left, right) => (right.faqPinnedAt || right.answeredAt || '').localeCompare(left.faqPinnedAt || left.answeredAt || ''));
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
    const faqs = buildClassFaqs(db, student, organId, lessons, context?.classId);
    return { classes, questions, faqs };
  });
}

export function studentLessonFaqs(organId, reference) {
  return withRole('student', (db, student) => {
    const context = organId && lessonVersion(db, student, organId, reference);
    const lessons = available(db, 'organ', student.id);
    return buildClassFaqs(db, student, organId, lessons, context?.classId);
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
    if (!group || (!group.studentIds.includes(entry.studentId) && !entry.isFaq)) return [];
    return [{ ...describe(db, entry), isFaq: Boolean(entry.isFaq), active: group.status === 'open',
      materials: relatedMaterials(db, teacher, group, entry.studentId) }];
  }).reverse());
}

export function answerLessonQuestion(id, message, relatedId, isFaq = false) {
  return withRole('teacher', (db, teacher) => {
    const question = (db.lessonQuestions || []).find((entry) => entry.id === id);
    check(question, 404, 'Không tìm thấy câu hỏi.');
    const group = ownedClass(db, teacher, question.classId);
    check(group.status === 'open' && group.studentIds.includes(question.studentId), 409, 'Sinh viên không còn thuộc lớp đang mở.');
    check(!question.answeredAt, 409, 'Câu hỏi đã được trả lời.');
    const answer = String(message ?? '').trim();
    check(answer.length >= 3 && answer.length <= 1500, 422, 'Nhập phản hồi từ 3 đến 1.500 ký tự.');
    check(!relatedId || relatedMaterials(db, teacher, group, question.studentId).some((entry) => entry.id === relatedId),
      422, 'Học liệu không còn khả dụng cho sinh viên.');
    const timestamp = now();
    const pinFaq = Boolean(isFaq);
    Object.assign(question, {
      answer,
      relatedId: relatedId || '',
      answeredAt: timestamp,
      answeredBy: teacher.id,
      isFaq: pinFaq,
      faqPinnedAt: pinFaq ? timestamp : null,
      updatedAt: timestamp
    });
    db.notifications.push(record({ recipientId: question.studentId, event: 'lesson-answer', entityId: id }));
  }, true);
}

export function toggleLessonQuestionFaq(questionId, isFaq) {
  return withRole('teacher', (db, teacher) => {
    const question = (db.lessonQuestions || []).find((entry) => entry.id === questionId);
    check(question, 404, 'Không tìm thấy câu hỏi.');
    const group = ownedClass(db, teacher, question.classId);
    check(group.status === 'open', 409, 'Lớp học đã lưu trữ, không thể thay đổi trạng thái FAQ.');
    check(Boolean(question.answeredAt && question.answer), 409, 'Chỉ có thể ghim FAQ cho câu hỏi đã được trả lời.');
    const nextFaq = isFaq === undefined ? !question.isFaq : Boolean(isFaq);
    const timestamp = now();
    Object.assign(question, {
      isFaq: nextFaq,
      faqPinnedAt: nextFaq ? timestamp : null,
      updatedAt: timestamp
    });
    return { id: question.id, isFaq: question.isFaq, faqPinnedAt: question.faqPinnedAt };
  }, true);
}
