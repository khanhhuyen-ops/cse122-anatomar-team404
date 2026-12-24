/**
 * AnatomAR — Assessment, Flashcards, Study Notes & Mock Exams Service.
 */

import { getConfig, isCloudConfigured } from "./config.js";
import { ApiError, restGet, restPatch, restPost } from "./http-client.js";
import { localAdapter } from "./local-adapter.js";
import { DATA_MODES, recordUnsyncedChange, setDataMode } from "./mode-state.js";

function shouldUseCloud() {
  const cfg = getConfig();
  return cfg.mode !== "local-demo" && isCloudConfigured(cfg);
}

async function withCloudRead(cloudFn, localFn) {
  const cfg = getConfig();
  if (!shouldUseCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localFn();
  }
  try {
    const result = await cloudFn();
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.isNetwork && cfg.mode === "auto") {
      setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: error.message });
      return localFn();
    }
    throw error;
  }
}

async function withCloudWrite(cloudFn, localFn) {
  const cfg = getConfig();
  if (!shouldUseCloud()) {
    setDataMode(DATA_MODES.LOCAL_DEMO);
    return localFn();
  }
  try {
    const result = await cloudFn();
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.isNetwork && cfg.mode === "auto") {
      setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: error.message });
      recordUnsyncedChange(1);
      return localFn();
    }
    throw error;
  }
}

export function listQuizzes() {
  return withCloudRead(
    () => restGet("quizzes", { select: "*", raw: { archived_at: "is.null" } }),
    () => localAdapter.listQuizzes(),
  );
}

export function listFlashcardGroups() {
  return withCloudRead(
    () => restGet("flashcard_groups", { select: "*", raw: { archived_at: "is.null" } }),
    () => localAdapter.listFlashcardGroups(),
  );
}

export function getContentVersion(versionId) {
  return withCloudRead(
    async () => {
      const rows = await restGet("content_versions", { select: "*", eq: { id: versionId }, limit: 1 });
      return Array.isArray(rows) ? rows[0] || null : null;
    },
    () => localAdapter.getContentVersion(versionId),
  );
}

export function listQuizAttempts(studentId = "") {
  return withCloudRead(
    () => restGet("quiz_attempts", {
      select: "*",
      ...(studentId ? { eq: { student_id: studentId } } : {}),
      order: "updated_at.desc",
    }, { useCache: false }),
    () => localAdapter.listQuizAttempts(),
  );
}

export function startOrResumeQuiz(quizId, start = false, reference = null) {
  return withCloudWrite(
    () => restPost("quiz_attempts", {
      quiz_id: quizId,
      assignment_id: reference?.assignmentId || null,
      item_id: reference?.itemId || null,
      status: "open",
    }),
    () => localAdapter.startOrResumeQuiz(quizId, start, reference),
  );
}

export function saveQuizAnswer(attemptId, index, questionId, optionId) {
  return withCloudWrite(
    () => restPatch("quiz_attempts", { eq: { id: attemptId } }, {
      current_index: index,
      answers: { [questionId]: optionId },
      updated_at: new Date().toISOString(),
    }),
    () => localAdapter.saveQuizAnswer(attemptId, index, questionId, optionId),
  );
}

export function submitQuizAttempt(attemptId) {
  return withCloudWrite(
    () => restPatch("quiz_attempts", { eq: { id: attemptId } }, {
      status: "submitted",
      submitted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
    () => localAdapter.submitQuizAttempt(attemptId),
  );
}

export function listFlashcardReviews(studentId = "") {
  return withCloudRead(
    () => restGet("flashcard_reviews", {
      select: "*",
      ...(studentId ? { eq: { student_id: studentId } } : {}),
      order: "updated_at.desc",
    }, { useCache: false }),
    () => localAdapter.listFlashcardReviews(),
  );
}

export function rateFlashcard(reviewId, cardId, known) {
  return withCloudWrite(
    () => restPatch("flashcard_reviews", { eq: { id: reviewId } }, {
      ratings: { [cardId]: Boolean(known) },
      updated_at: new Date().toISOString(),
    }),
    () => localAdapter.rateFlashcard(reviewId, cardId, known),
  );
}

export function listStudyNotes(userId) {
  return withCloudRead(
    () => restGet("study_notes", {
      select: "*",
      ...(userId ? { eq: { user_id: userId } } : {}),
      order: "updated_at.desc",
    }, { useCache: false }),
    () => localAdapter.listStudyNotes(userId),
  );
}

export function saveStudyNote(userId, input) {
  return withCloudWrite(
    () => restPost("study_notes", {
      user_id: userId,
      kind: input?.kind,
      target_id: input?.targetId,
      system_id: input?.systemId || null,
      title: input?.title || input?.targetId,
      note: input?.note || "",
      flagged: Boolean(input?.flagged),
    }, { prefer: "resolution=merge-duplicates,return=representation" }),
    () => localAdapter.saveStudyNote(userId, input),
  );
}

export function listMockExams(userId) {
  return withCloudRead(
    () => restGet("mock_exams", {
      select: "*",
      ...(userId ? { eq: { student_id: userId } } : {}),
      order: "started_at.desc",
    }, { useCache: false }),
    () => localAdapter.listMockExams(userId),
  );
}

export function saveMockExam(userId, examPayload) {
  return withCloudWrite(
    () => restPost("mock_exams", {
      student_id: userId,
      ...examPayload,
    }, { prefer: "resolution=merge-duplicates,return=representation" }),
    () => {
      if (examPayload?.id && examPayload?.status === "submitted") {
        return localAdapter.submitMockExam(userId, examPayload.id, Boolean(examPayload.autoSubmitted));
      }
      return localAdapter.createMockExam(userId, examPayload);
    },
  );
}
