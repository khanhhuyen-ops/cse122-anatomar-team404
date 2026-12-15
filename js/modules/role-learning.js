
import { check, newId, now, record, withRole } from '../api.js';
import { available, belongs, hasScope, item, ownedClass, teacherMaterialIndex } from './role-content.js';
import { assignmentReports, recordAssignmentProgress, studentAssignmentItem } from './role-assignments.js';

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
      if (id && db.classes.some((group) => group.id === id)) return ownedClass(db, user, id);
      const name = input.name.trim();
      check(name, 422, 'Nhập tên lớp.');
      let joinCode;
      do {
        joinCode = 'GP-' + newId().slice(0, 8).toUpperCase();
      } while (db.classes.some((entry) => entry.joinCode === joinCode));
      const entry = record({ name, joinCode, teacherId: user.id, studentIds: [], status: 'open', ...(id ? { id } : {}) });
      entry.description = (input.description || '').trim();
      db.classes.push(entry);
      return entry;
    }
    const entry = ownedClass(db, user, id);
    check(entry.status === 'open', 409, 'Lớp đã lưu trữ và chỉ có thể xem.');
    if (action === 'rename') {
      check(input.name.trim(), 422, 'Nhập tên lớp.');
      entry.name = input.name.trim();
      if (input.description !== undefined) entry.description = input.description.trim();
    } else if (action === 'archive') {
      entry.archivedAt = now();
      entry.snapshot = entry.studentIds.map((studentId) => ({
        studentId, displayName: studentName(db, studentId), ...progress(db, studentId, entry.id)
      }));
      entry.assignmentSnapshot = assignmentReports(db, entry);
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

export function studyInClass(db, entry, classId) {
  if (!classId) return true;
  if (entry.assignmentId) return (Array.isArray(db?.assignments) ? db.assignments : [])
    .some((assignment) => assignment?.id === entry.assignmentId && assignment.classId === classId);
  const scope = pinned(db, entry.versionId);
  return !scope || scope.visibility !== 'class' ||
    (Array.isArray(scope.classIds) && scope.classIds.includes(classId));
}

function history(db, studentId, classId) {
  const attemptsData = Array.isArray(db?.quizAttempts) ? db.quizAttempts : [];
  const reviewsData = Array.isArray(db?.flashcardReviews) ? db.flashcardReviews : [];
  const attempts = attemptsData.filter((entry) =>
    entry?.studentId === studentId && entry.status === 'submitted' && studyInClass(db, entry, classId))
    .map(({ id, quizId, versionId, title, systemId, submittedAt, assignmentId, itemId, answers, result }) => {
      const version = pinned(db, versionId);
      return {
        id, quizId, versionId, title, systemId, submittedAt, assignmentId, itemId, ...(result || {}),
        versionNumber: version?.versionNumber,
        outcomes: (Array.isArray(version?.questions) ? version.questions : []).map((question) => ({
          id: versionId + ':' + question.id, label: question.promptVi, organId: question.organId,
          correct: answers?.[question.id] === question.correctOptionId
        }))
      };
    });
  const reviews = reviewsData.filter((entry) =>
    entry?.studentId === studentId && entry.status === 'completed' && studyInClass(db, entry, classId))
    .map(({ id, title, systemId, updatedAt, cardIds, ratings, assignmentId }) => ({
      id, title, systemId, updatedAt, assignmentId,
      total: Array.isArray(cardIds) ? cardIds.length : 0,
      known: Object.values(ratings && typeof ratings === 'object' ? ratings : {}).filter(Boolean).length
    }));
  return {
    attempts: attempts.sort((left, right) => (right.submittedAt || '').localeCompare(left.submittedAt || '')),
    reviews: reviews.sort((left, right) => (right.updatedAt || '').localeCompare(left.updatedAt || ''))
  };
}

function progress(db, studentId, classId) {
  const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : [])
    .filter((system) => system && !system.archivedAt && system.isPublic !== false)
    .sort((left, right) => (left.order || 0) - (right.order || 0));
  const organs = (Array.isArray(db?.organs) ? db.organs : []).filter((organ) => organ && !organ.archivedAt &&
    systems.some((system) => belongs(organ, system.id)));
  const ids = [...new Set(organs.map((organ) => organ.id))];
  const memorized = new Set((Array.isArray(db?.memorizedMarkers) ? db.memorizedMarkers : [])
    .filter((entry) => entry?.studentId === studentId && entry.active)
    .map((entry) => entry.organId));
  const count = (organIds) => ({
    total: organIds.length, known: organIds.filter((id) => memorized.has(id)).length
  });
  return {
    aggregate: count(ids),
    systems: systems.map((system) => ({
      id: system.id, nameVi: system.nameVi,
      ...count(ids.filter((id) => belongs(organs.find((organ) => organ.id === id), system.id)))
    })),
    ...history(db, studentId, classId)
  };
}

export function classProgressRows(db, group) {
  if (group.status === 'archived' && group.snapshot) return group.snapshot;
  return group.studentIds.map((id) => ({ studentId: id, displayName: studentName(db, id), ...progress(db, id, group.id) }));
}

export function teacherProgress(classId, studentId) {
  return withRole('teacher', (db, user) => {
    const entry = ownedClass(db, user, classId);
    check(!studentId || entry.studentIds.includes(studentId), 404, 'Sinh viên không thuộc lớp này.');
    const rows = classProgressRows(db, entry);
    return {
      rows: studentId ? rows.filter((row) => row.studentId === studentId) : rows,
      students: rows.map(({ studentId: id, displayName }) => ({ id, displayName })),
      systems: (Array.isArray(db.bodySystems) ? db.bodySystems : [])
        .filter((system) => system && !system.archivedAt && system.isPublic !== false)
        .sort((left, right) => (left.order || 0) - (right.order || 0)),
      archivedAt: entry.archivedAt,
      className: entry.name,
      assignments: entry.assignmentSnapshot || assignmentReports(db, entry)
    };
  });
}

export function teacherDashboard() {
  return withRole('teacher', (db, user) => ({
    classes: db.classes.filter((entry) => entry.teacherId === user.id && entry.status === 'open').map((group) => ({
      ...group, rows: group.studentIds.map((id) => progress(db, id, group.id)), assignments: assignmentReports(db, group)
    })),
    materials: teacherMaterialIndex(db, user.id).filter((entry) => !entry.archivedAt),
    suggestions: db.topicSuggestions.filter((entry) => entry.assigneeId === user.id && entry.source !== 'visitor')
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
      .filter((entry) => entry?.studentId === user.id && entry.status === 'open' && !entry.assignmentId &&
        hasScope(db, user.id, pinned(db, entry.versionId)))
      .map(({ quizId, title, systemId }) => ({ quizId, title, systemId })),
    openReviews: (Array.isArray(db?.flashcardReviews) ? db.flashcardReviews : [])
      .filter((entry) => entry?.studentId === user.id && entry.status === 'open' && !entry.assignmentId &&
        hasScope(db, user.id, pinned(db, entry.versionId)))
      .map(({ groupId, title, systemId, focus }) => ({ groupId, title, systemId, focus })),
    dueReviews: available(db, 'flash', user.id).flatMap((group) => {
      const count = dueCards(db, user.id, pinned(db, group.versionId)).length;
      return count ? [{ ...group, count }] : [];
    }),
    memorized: (Array.isArray(db?.memorizedMarkers) ? db.memorizedMarkers : [])
      .filter((entry) => entry?.studentId === user.id && entry.active).map((entry) => entry.organId)
  }));
}

export function markOrgan(organId, active) {
  return withRole('student', (db, user) => {
    const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : [])
      .filter((system) => system && !system.archivedAt && system.isPublic !== false);
    const organ = (Array.isArray(db?.organs) ? db.organs : []).find((entry) => entry?.id === organId &&
      !entry.archivedAt && systems.some((system) => belongs(entry, system.id)));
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

function shuffleArray(entries) {
  const copy = [...entries];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function orderByIds(entries, ids) {
  if (!Array.isArray(ids) || !ids.length) return entries;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  const seen = new Set(ordered.map((entry) => entry.id));
  for (const entry of entries) {
    if (!seen.has(entry.id)) ordered.push(entry);
  }
  return ordered;
}

const optionDisplayLetter = (index) => String.fromCharCode(65 + index);

function quizView(db, attempt, reveal = false) {
  const data = pinned(db, attempt.versionId);
  const questions = orderByIds(data.questions, attempt.questionOrder).map((question) => {
    const options = orderByIds(question.options, attempt.optionOrders?.[question.id])
      .map((option, optionIndex) => ({ ...option, displayLetter: optionDisplayLetter(optionIndex) }));
    return reveal
      ? { ...question, options }
      : { id: question.id, kind: question.kind, ...(question.kind === 'model3d' ? { organId: question.organId } : {}), promptVi: question.promptVi, options };
  });
  return { ...attempt, questions };
}

function checkStudyScope(db, studentId, versionId) {
  check(hasScope(db, studentId, pinned(db, versionId)), 404, 'Bài ôn không còn thuộc phạm vi của lớp bạn.');
}

const studyReference = (entry) => entry.assignmentId ? { assignmentId: entry.assignmentId, itemId: entry.itemId } : null;
const sameRun = (entry, reference) => entry.assignmentId === reference?.assignmentId && entry.itemId === reference?.itemId;

function assignedStudyEntry(db, user, reference, type, contentId, write) {
  const { assigned, version } = studentAssignmentItem(db, user, reference, write);
  check(assigned.type === type && assigned.contentId === contentId, 404, 'Học liệu không khớp nhiệm vụ.');
  return { assigned, version };
}

function assignedStudy(db, user, reference, type, contentId, write) {
  return assignedStudyEntry(db, user, reference, type, contentId, write).version;
}

function checkAttemptScope(db, user, entry, type, id) {
  const reference = studyReference(entry);
  if (reference) return assignedStudy(db, user, reference, type, id, true);
  checkStudyScope(db, user.id, entry.versionId);
  return pinned(db, entry.versionId);
}

export function openQuiz(quizId, start = false, reference = null) {
  return withRole('student', (db, user) => {
    const assignedEntry = reference && assignedStudyEntry(db, user, reference, 'quiz', quizId, start);
    const existing = db.quizAttempts.find((entry) => entry.studentId === user.id && entry.quizId === quizId &&
      entry.status === 'open' && sameRun(entry, reference));
    if (existing) {
      if (!reference) checkStudyScope(db, user.id, existing.versionId);
      return quizView(db, existing);
    }
    const data = assignedEntry?.version || activePublication(db, 'quiz', quizId, user.id);
    if (!start) return null;
    if (reference) recordAssignmentProgress(db, user, reference);
    const shuffleQuestions = Boolean(assignedEntry?.assigned.shuffleQuestions);
    const shuffleOptions = Boolean(assignedEntry?.assigned.shuffleOptions);
    const questionOrder = shuffleQuestions ? shuffleArray(data.questions.map((question) => question.id)) : null;
    const optionOrders = shuffleOptions
      ? Object.fromEntries(data.questions.map((question) => [question.id, shuffleArray(question.options.map((option) => option.id))]))
      : null;
    const attempt = record({
      studentId: user.id, quizId, versionId: data.id, title: data.title, systemId: data.systemId,
      answers: {}, index: 0, status: 'open',
      ...(questionOrder ? { questionOrder } : {}),
      ...(optionOrders ? { optionOrders } : {}),
      ...reference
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
    const { questions } = checkAttemptScope(db, user, attempt, 'quiz', attempt.quizId);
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
    const { questions } = checkAttemptScope(db, user, attempt, 'quiz', attempt.quizId);
    const correct = questions.filter((question) => attempt.answers[question.id] === question.correctOptionId).length;
    const reference = studyReference(attempt);
    if (reference) recordAssignmentProgress(db, user, reference, { attemptId: attempt.id, correct, total: questions.length });
    Object.assign(attempt, { status: 'submitted', result: { correct, total: questions.length }, updatedAt: now(), submittedAt: now() });
    return attempt.id;
  }, true);
}

export function quizResult(id) {
  return withRole('student', (db, user) => {
    const attempt = ownAttempt(db, user, id);
    check(attempt.status === 'submitted', 404, 'Kết quả có sau khi nộp bài.');
    const reference = studyReference(attempt);
    let retryAvailable = false;
    if (reference) {
      try {
        assignedStudy(db, user, reference, 'quiz', attempt.quizId, true);
        retryAvailable = true;
      } catch (error) {
        if (![404, 409].includes(error.status)) throw error;
      }
    } else retryAvailable = available(db, 'quiz', user.id).some((entry) => entry.id === attempt.quizId);
    return { ...quizView(db, attempt, true), retryAvailable };
  });
}

export function studentQuestionPool() {
  return withRole('student', (db, user) => {
    const quizzes = available(db, 'quiz', user.id);
    const pool = [];
    for (const quiz of quizzes) {
      const version = pinned(db, quiz.versionId);
      if (!version || !Array.isArray(version.questions)) continue;
      for (const question of version.questions) {
        if (!question?.id || !Array.isArray(question.options) || !question.options.length) continue;
        pool.push({
          ...structuredClone(question),
          id: `${version.id}::${question.id}`,
          sourceQuestionId: question.id,
          sourceQuizId: quiz.id,
          sourceQuizTitle: quiz.title,
          systemId: quiz.systemId
        });
      }
    }
    return pool;
  });
}

function reviewView(db, review) {
  const data = pinned(db, review.versionId);
  return { ...review, cards: review.cardIds.map((id) => data.cards.find((card) => card.id === id)) };
}

function dueCards(db, studentId, version) {
  const latest = new Map();
  for (const review of db.flashcardReviews) {
    if (review.studentId !== studentId || review.versionId !== version.id) continue;
    for (const [id, known] of Object.entries(review.ratings)) {
      const time = review.ratedAt?.[id] || review.updatedAt;
      if (!latest.has(id) || latest.get(id).time <= time) latest.set(id, { known, time });
    }
  }
  const today = Date.now();
  return version.cards.filter(({ id }) => {
    const rating = latest.get(id);
    return rating && Date.parse(rating.time) + (rating.known ? 3 : 1) * 86_400_000 <= today;
  });
}

export function openReview(groupId, start = false, retryId = '', reference = null, focus = '') {
  return withRole('student', (db, user) => {
    const assignedVersion = reference && assignedStudy(db, user, reference, 'flash', groupId, start);
    focus = reference ? '' : focus;
    const existing = db.flashcardReviews.find((entry) => entry.studentId === user.id && entry.groupId === groupId &&
      entry.status === 'open' && sameRun(entry, reference) && (entry.focus || '') === focus);
    if (existing) {
      if (!reference) checkStudyScope(db, user.id, existing.versionId);
      return reviewView(db, existing);
    }
    const previous = retryId && db.flashcardReviews.find((entry) => entry.id === retryId && entry.groupId === groupId &&
      entry.studentId === user.id && entry.status === 'completed' && sameRun(entry, reference) && (entry.focus || '') === focus);
    check(!retryId || previous, 404, 'Không tìm thấy lượt ôn.');
    const data = assignedVersion || (previous ? pinned(db, previous.versionId) : activePublication(db, 'flash', groupId, user.id));
    checkStudyScope(db, user.id, data.id);
    if (!start) return null;
    const cards = focus === 'due' ? dueCards(db, user.id, data) : focus ? data.cards.filter((card) => card.organId === focus) : data.cards;
    const cardIds = previous ? previous.cardIds.filter((id) => previous.ratings[id] === false) : cards.map(({ id }) => id);
    check(cardIds.length, 422, 'Không còn thẻ cần ôn lại.');
    if (reference) recordAssignmentProgress(db, user, reference);
    const review = record({ studentId: user.id, groupId, versionId: data.id, title: data.title, systemId: data.systemId,
      status: 'open', index: 0, cardIds, ratings: {}, focus, ...reference });
    db.flashcardReviews.push(review);
    return reviewView(db, review);
  }, start);
}

export function rateCard(id, cardId, known) {
  return withRole('student', (db, user) => {
    const review = db.flashcardReviews.find((entry) => entry.id === id && entry.studentId === user.id);
    check(review, 404, 'Không tìm thấy lượt ôn.');
    checkAttemptScope(db, user, review, 'flash', review.groupId);
    if (Object.hasOwn(review.ratings, cardId)) return reviewView(db, review);
    check(review.status === 'open' && review.cardIds[review.index] === cardId, 409, 'Thẻ đang ôn đã thay đổi.');
    review.ratings[cardId] = Boolean(known);
    (review.ratedAt ??= {})[cardId] = now();
    review.index += 1;
    if (review.index === review.cardIds.length) {
      review.status = 'completed';
      const reference = studyReference(review);
      if (reference) recordAssignmentProgress(db, user, reference, { reviewId: review.id });
    }
    review.updatedAt = now();
    return reviewView(db, review);
  }, true);
}
