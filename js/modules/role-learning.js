
import { check, now, record, withRole } from '../api.js';
import { available, belongs, hasScope, item } from './role-content.js';

function ownedClass(db, user, id) {
  const entry = db.classes.find((group) => group.id === id && group.teacherId === user.id);
  check(entry, 404, 'Không tìm thấy lớp bạn phụ trách.');
  return entry;
}

function studentName(db, id) {
  return db.users.find((entry) => entry.id === id)?.displayName || 'Tài khoản đã gỡ';
}

export function teacherClasses() {
  return withRole('teacher', (db, user) => ({
    classes: db.classes.filter((entry) => entry.teacherId === user.id).map((entry) => ({
      ...entry, students: entry.studentIds.map((id) => ({ id, displayName: studentName(db, id) }))
    })),
    students: db.users.filter((entry) => entry.role === 'student' && entry.status === 'active')
      .map(({ id, displayName, email }) => ({ id, displayName, email }))
  }));
}

function changeMember(group, studentId, add) {
  check(group.status === 'open', 409, 'Lớp đã lưu trữ và chỉ có thể xem.');
  const exists = group.studentIds.includes(studentId);
  if (add && !exists) group.studentIds.push(studentId);
  if (!add && exists) group.studentIds = group.studentIds.filter((id) => id !== studentId);
  group.updatedAt = now();
  return exists;
}

export function updateClass(action, id, input = {}) {
  return withRole('teacher', (db, user) => {
    if (action === 'create') {
      const name = input.name.trim();
      check(name, 422, 'Nhập tên lớp.');
      let joinCode;
      do {
        joinCode = 'GP-' + crypto.randomUUID().slice(0, 8).toUpperCase();
      } while (db.classes.some((entry) => entry.joinCode === joinCode));
      const entry = record({ name, joinCode, teacherId: user.id, studentIds: [], status: 'open' });
      db.classes.push(entry);
      return entry;
    }
    const entry = ownedClass(db, user, id);
    check(entry.status === 'open', 409, 'Lớp đã lưu trữ và chỉ có thể xem.');
    if (action === 'rename') {
      check(input.name.trim(), 422, 'Nhập tên lớp.');
      entry.name = input.name.trim();
    } else if (action === 'archive') {
      entry.archivedAt = now();
      entry.snapshot = entry.studentIds.map((studentId) => ({
        studentId, displayName: studentName(db, studentId), ...progress(db, studentId)
      }));
      entry.status = 'archived';
    } else if (action === 'add' || action === 'remove') {
      if (action === 'add') check(db.users.some((student) => student.id === input.studentId &&
        student.role === 'student' && student.status === 'active'), 422, 'Chọn sinh viên đang hoạt động.');
      const exists = changeMember(entry, input.studentId, action === 'add');
      if (action === 'add') check(!exists, 409, 'Sinh viên đã là thành viên.');
    } else {
      check(false, 422, 'Thao tác lớp không hợp lệ.');
    }
    entry.updatedAt = now();
    return entry;
  }, true);
}

export function joinClass(code) {
  return withRole('student', (db, user) => {
    const normalized = code.trim().toUpperCase();
    check(normalized, 422, 'Nhập mã tham gia lớp.');
    const entry = db.classes.find((group) => group.joinCode === normalized);
    check(entry, 404, 'Mã lớp không hợp lệ.');
    const alreadyJoined = changeMember(entry, user.id, true);
    return { id: entry.id, name: entry.name, alreadyJoined };
  }, true);
}

function history(db, studentId) {
  const attempts = (Array.isArray(db?.quizAttempts) ? db.quizAttempts : [])
    .filter((entry) => entry?.studentId === studentId && entry.status === 'submitted')
    .map(({ id, quizId, title, systemId, submittedAt, result }) => ({ id, quizId, title, systemId, submittedAt, ...result }));
  const reviews = (Array.isArray(db?.flashcardReviews) ? db.flashcardReviews : [])
    .filter((entry) => entry?.studentId === studentId && entry.status === 'completed')
    .map(({ id, title, systemId, updatedAt, cardIds, ratings }) => ({
      id, title, systemId, updatedAt, total: cardIds.length, known: Object.values(ratings).filter(Boolean).length
    }));
  return {
    attempts: attempts.sort((left, right) => right.submittedAt.localeCompare(left.submittedAt)),
    reviews: reviews.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  };
}

function progress(db, studentId) {
  const memorized = new Set((Array.isArray(db?.memorizedMarkers) ? db.memorizedMarkers : [])
    .filter((entry) => entry?.studentId === studentId && entry.active)
    .map((entry) => entry.organId));
  const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : [])
    .filter((system) => system && !system.archivedAt && system.isPublic !== false)
    .sort((left, right) => (left.order || 0) - (right.order || 0));
  const systemIds = new Set(systems.map((system) => system.id));
  const organs = (Array.isArray(db?.organs) ? db.organs : []).filter((organ) => organ && !organ.archivedAt &&
    (Array.isArray(organ.systemIds) ? organ.systemIds : (organ.systemId ? [organ.systemId] : []))
      .some((systemId) => systemIds.has(systemId)));
  const ids = [...new Set(organs.map((organ) => organ.id))];
  const count = (organIds) => ({ total: organIds.length, known: organIds.filter((id) => memorized.has(id)).length });
  return {
    aggregate: count(ids),
    systems: systems.map((system) => ({
      id: system.id, nameVi: system.nameVi,
      ...count(ids.filter((id) => belongs(db.organs.find((organ) => organ.id === id), system.id)))
    })),
    ...history(db, studentId)
  };
}

export function teacherProgress(classId, studentId) {
  return withRole('teacher', (db, user) => {
    const entry = ownedClass(db, user, classId);
    check(!studentId || entry.studentIds.includes(studentId), 404, 'Sinh viên không thuộc lớp này.');
    const rows = entry.status === 'archived' ? entry.snapshot : entry.studentIds.map((id) => ({
      studentId: id, displayName: studentName(db, id), ...progress(db, id)
    }));
    return {
      rows: studentId ? rows.filter((row) => row.studentId === studentId) : rows,
      students: rows.map(({ studentId, displayName }) => ({ id: studentId, displayName })),
      systems: db.bodySystems
        .filter((system) => !system.archivedAt)
        .sort((left, right) => (left.order || 0) - (right.order || 0)),
      archivedAt: entry.archivedAt
    };
  });
}

export function teacherDashboard() {
  return withRole('teacher', (db, user) => ({
    classes: db.classes.filter((entry) => entry.teacherId === user.id)
      .map(({ id, name, status, studentIds }) => ({ id, name, status, count: studentIds.length })),
    pending: db.moderationRequests.filter((entry) => entry.submittedBy === user.id && entry.status === 'pending')
      .map((entry) => ({ ...entry, title: db.contentVersions.find((version) => version.id === entry.versionId)?.title })),
    suggestions: db.topicSuggestions.filter((entry) => entry.assigneeId === user.id)
      .map((entry) => ({ ...entry, displayName: entry.requesterId ? studentName(db, entry.requesterId) : 'Khách' })),
    lessons: db.organLessons.filter((entry) => entry.ownerId === user.id && !entry.archivedAt)
      .map((entry) => ({ ...entry, title: db.contentVersions.findLast((data) => data.contentId === entry.id)?.title })),
    visuals: db.visualLessons.filter((entry) => entry.ownerId === user.id && !entry.archivedAt)
      .map((entry) => ({ ...entry, title: db.contentVersions.findLast((data) => data.contentId === entry.id)?.title }))
  }));
}

export function studentDashboard() {
  return withRole('student', (db, user) => ({
    ...progress(db, user.id),
    classes: (Array.isArray(db?.classes) ? db.classes : [])
      .filter((entry) => Array.isArray(entry?.studentIds) && entry.studentIds.includes(user.id))
      .map(({ id, name, teacherId, status }) => ({
      id, name, status, teacher: studentName(db, teacherId)
    })),
    openQuizzes: (Array.isArray(db?.quizAttempts) ? db.quizAttempts : [])
      .filter((entry) => entry?.studentId === user.id && entry.status === 'open' &&
      hasScope(db, user.id, pinned(db, entry.versionId)))
      .map(({ quizId, title, systemId }) => ({ quizId, title, systemId })),
    openReviews: (Array.isArray(db?.flashcardReviews) ? db.flashcardReviews : [])
      .filter((entry) => entry?.studentId === user.id && entry.status === 'open' &&
      hasScope(db, user.id, pinned(db, entry.versionId)))
      .map(({ groupId, title, systemId }) => ({ groupId, title, systemId })),
    memorized: (Array.isArray(db?.memorizedMarkers) ? db.memorizedMarkers : [])
      .filter((entry) => entry?.studentId === user.id && entry.active).map((entry) => entry.organId)
  }));
}

export function markOrgan(organId, active) {
  return withRole('student', (db, user) => {
    const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : [])
      .filter((system) => system && !system.archivedAt && system.isPublic !== false);
    const systemIds = new Set(systems.map((system) => system.id));
    const organ = (Array.isArray(db?.organs) ? db.organs : []).find((entry) => entry?.id === organId &&
      !entry.archivedAt && (Array.isArray(entry.systemIds) ? entry.systemIds : [entry.systemId])
        .some((systemId) => systemIds.has(systemId)));
    check(organ, 404, 'Cơ quan không còn khả dụng.');
    let marker = db.memorizedMarkers.find((entry) => entry.organId === organId && entry.studentId === user.id);
    if (!marker) {
      marker = record({ studentId: user.id, organId });
      db.memorizedMarkers.push(marker);
    }
    Object.assign(marker, { active: Boolean(active), updatedAt: now(), markedAt: active ? now() : null });
    return marker.active;
  }, true);
}

function pinned(db, id) {
  return db.contentVersions.find((entry) => entry.id === id);
}

function activePublication(db, type, id, studentId) {
  const entity = item(db, type, id);
  check(available(db, type, studentId).some((entry) => entry.id === id), 404, 'Bài ôn không còn khả dụng.');
  return pinned(db, entity.publishedVersionId);
}

function quizView(db, attempt, reveal = false) {
  const data = pinned(db, attempt.versionId);
  const questions = reveal ? data.questions : data.questions.map(({ id, promptVi, options }) => ({ id, promptVi, options }));
  return { ...attempt, questions };
}

function checkStudyScope(db, studentId, versionId) {
  check(hasScope(db, studentId, pinned(db, versionId)), 404, 'Bài ôn không còn thuộc phạm vi của lớp bạn.');
}

export function openQuiz(quizId, start = false) {
  return withRole('student', (db, user) => {
    const existing = db.quizAttempts.find((entry) => entry.studentId === user.id && entry.quizId === quizId && entry.status === 'open');
    if (existing) {
      checkStudyScope(db, user.id, existing.versionId);
      return quizView(db, existing);
    }
    const data = activePublication(db, 'quiz', quizId, user.id);
    if (!start) return null;
    const attempt = record({
      studentId: user.id, quizId, versionId: data.id, title: data.title, systemId: data.systemId,
      answers: {}, index: 0, status: 'open'
    });
    db.quizAttempts.push(attempt);
    return quizView(db, attempt);
  }, start);
}

function ownAttempt(db, user, id) {
  const attempt = db.quizAttempts.find((entry) => entry.id === id && entry.studentId === user.id);
  check(attempt, 404, 'Không tìm thấy lượt làm của bạn.');
  return attempt;
}

export function updateQuiz(id, index, questionId, optionId) {
  return withRole('student', (db, user) => {
    const attempt = ownAttempt(db, user, id);
    checkStudyScope(db, user.id, attempt.versionId);
    const { questions } = pinned(db, attempt.versionId);
    check(attempt.status === 'open', 409, 'Lượt làm đã nộp.');
    check(Number.isInteger(index) && index >= 0 && index < questions.length, 422, 'Câu hỏi không hợp lệ.');
    if (questionId) {
      check(questions.find((question) => question.id === questionId)?.options.some((option) => option.id === optionId), 422, 'Phương án không hợp lệ.');
      attempt.answers[questionId] = optionId;
    }
    Object.assign(attempt, { index, updatedAt: now() });
    return quizView(db, attempt);
  }, true);
}

export function submitQuiz(id) {
  return withRole('student', (db, user) => {
    const attempt = ownAttempt(db, user, id);
    if (attempt.status === 'submitted') return attempt.id;
    checkStudyScope(db, user.id, attempt.versionId);
    const { questions } = pinned(db, attempt.versionId);
    const correct = questions.filter((question) => attempt.answers[question.id] === question.correctOptionId).length;
    Object.assign(attempt, { status: 'submitted', result: { correct, total: questions.length }, updatedAt: now(), submittedAt: now() });
    return attempt.id;
  }, true);
}

export function quizResult(id) {
  return withRole('student', (db, user) => {
    const attempt = ownAttempt(db, user, id);
    check(attempt.status === 'submitted', 404, 'Kết quả có sau khi nộp bài.');
    return { ...quizView(db, attempt, true),
      retryAvailable: available(db, 'quiz', user.id).some((entry) => entry.id === attempt.quizId)
    };
  });
}

function reviewView(db, review) {
  const data = pinned(db, review.versionId);
  return { ...review, cards: review.cardIds.map((id) => data.cards.find((card) => card.id === id)) };
}

export function openReview(groupId, start = false, retryId = '') {
  return withRole('student', (db, user) => {
    const existing = db.flashcardReviews.find((entry) => entry.studentId === user.id && entry.groupId === groupId && entry.status === 'open');
    if (existing) {
      checkStudyScope(db, user.id, existing.versionId);
      return reviewView(db, existing);
    }
    const previous = retryId && db.flashcardReviews.find((entry) => entry.id === retryId && entry.groupId === groupId &&
      entry.studentId === user.id && entry.status === 'completed');
    check(!retryId || previous, 404, 'Không tìm thấy lượt ôn.');
    const data = previous ? pinned(db, previous.versionId) : activePublication(db, 'flash', groupId, user.id);
    checkStudyScope(db, user.id, data.id);
    if (!start) return null;
    const cardIds = previous ? previous.cardIds.filter((id) => previous.ratings[id] === false) : data.cards.map(({ id }) => id);
    check(cardIds.length, 422, 'Không còn thẻ cần ôn lại.');
    const review = record({ studentId: user.id, groupId, versionId: data.id, title: data.title, systemId: data.systemId,
      status: 'open', index: 0, cardIds, ratings: {} });
    db.flashcardReviews.push(review);
    return reviewView(db, review);
  }, start);
}

export function rateCard(id, cardId, known) {
  return withRole('student', (db, user) => {
    const review = db.flashcardReviews.find((entry) => entry.id === id && entry.studentId === user.id);
    check(review, 404, 'Không tìm thấy lượt ôn.');
    checkStudyScope(db, user.id, review.versionId);
    if (Object.hasOwn(review.ratings, cardId)) return reviewView(db, review);
    check(review.status === 'open' && review.cardIds[review.index] === cardId, 409, 'Thẻ đang ôn đã thay đổi.');
    review.ratings[cardId] = Boolean(known);
    review.index += 1;
    if (review.index === review.cardIds.length) review.status = 'completed';
    review.updatedAt = now();
    return reviewView(db, review);
  }, true);
}
