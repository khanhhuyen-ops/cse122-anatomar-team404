/**
 * AnatomAR — Learning, Classes, Assignments, Q&A / FAQ & Notifications Service.
 * Never silently pretends a local fallback write succeeded on Cloud.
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

export function listClasses(options = {}) {
  return withCloudRead(
    () => restGet("classes", {
      select: "*",
      ...(options.teacherId ? { eq: { teacher_id: options.teacherId } } : {}),
      ...(options.status ? { eq: { status: options.status } } : {}),
      order: "created_at.desc",
    }, { useCache: false }),
    () => localAdapter.listClasses(options),
  );
}

export function createClass(id, input) {
  return withCloudWrite(
    () => restPost("classes", {
      ...(id ? { id } : {}),
      name: input?.name,
      description: input?.description || "",
      teacher_id: input?.teacherId,
      join_code: input?.joinCode,
      status: "open",
    }),
    () => localAdapter.createClass(id, input),
  );
}

export function updateClass(action, id, input = {}) {
  return withCloudWrite(
    () => restPatch("classes", { eq: { id } }, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(action === "archive" ? { status: "archived", archived_at: new Date().toISOString() } : {}),
    }),
    () => localAdapter.updateClass(action, id, input),
  );
}

export function joinClass(code) {
  return withCloudWrite(
    () => restPost("class_members", { join_code: String(code || "").trim().toUpperCase() }),
    () => localAdapter.joinClass(code),
  );
}

export function listAssignments(role = "student", classId = "") {
  return withCloudRead(
    () => restGet("assignments", {
      select: "*",
      ...(classId ? { eq: { class_id: classId } } : {}),
      order: "due_at.asc",
    }, { useCache: false }),
    () => localAdapter.listAssignments(role, classId),
  );
}

export function saveAssignment(id, input, revision, send = false) {
  return withCloudWrite(
    () => restPost("assignments", {
      id,
      class_id: input?.classId,
      title: input?.title,
      description: input?.description || "",
      starts_at: input?.startsAt || null,
      due_at: input?.dueAt,
      status: send ? "assigned" : "draft",
    }, { prefer: "resolution=merge-duplicates,return=representation" }),
    () => localAdapter.saveAssignment(id, input, revision, send),
  );
}

export function listLessonQuestions(role = "student", organId = "", reference = null) {
  return withCloudRead(
    () => restGet("lesson_questions", {
      select: "*",
      ...(organId ? { eq: { organ_id: organId } } : {}),
      order: "created_at.desc",
    }, { useCache: false }),
    () => localAdapter.listLessonQuestions(role, organId, reference),
  );
}

export function listClassFaqs(organId = "", reference = null) {
  return withCloudRead(
    () => restGet("class_lesson_faqs", {
      select: "*",
      ...(organId ? { eq: { organ_id: organId } } : {}),
      order: "faq_pinned_at.desc",
    }, { useCache: false }),
    () => localAdapter.listClassFaqs(organId, reference),
  );
}

export function askQuestion(organId, reference, classId, message) {
  return withCloudWrite(
    () => restPost("lesson_questions", {
      organ_id: organId,
      class_id: classId,
      text: String(message ?? "").trim(),
    }),
    () => localAdapter.askQuestion(organId, reference, classId, message),
  );
}

export function answerQuestion(id, message, relatedId = "", isFaq = false) {
  return withCloudWrite(
    () => restPatch("lesson_questions", { eq: { id } }, {
      answer: String(message ?? "").trim(),
      related_id: relatedId || null,
      answered_at: new Date().toISOString(),
      is_faq: Boolean(isFaq),
      faq_pinned_at: isFaq ? new Date().toISOString() : null,
    }),
    () => localAdapter.answerQuestion(id, message, relatedId, isFaq),
  );
}

export function toggleFaq(questionId, isFaq) {
  return withCloudWrite(
    () => restPatch("lesson_questions", { eq: { id: questionId } }, {
      is_faq: Boolean(isFaq),
      faq_pinned_at: isFaq ? new Date().toISOString() : null,
    }),
    () => localAdapter.toggleFaq(questionId, isFaq),
  );
}

export function listTopicSuggestions(role = "teacher") {
  return withCloudRead(
    () => restGet("topic_suggestions", { select: "*", order: "created_at.desc" }, { useCache: false }),
    () => localAdapter.listTopicSuggestions(role),
  );
}

export function submitTopicSuggestion(input, isVisitor = false) {
  return withCloudWrite(
    () => restPost("topic_suggestions", {
      source: isVisitor ? "visitor" : "student",
      topic_type: input?.topicType,
      system_id: input?.systemId,
      organ_id: input?.organId || null,
      kind: input?.kind,
      requested_name: input?.requestedName,
      note: input?.note,
      status: "pending",
    }),
    () => localAdapter.submitTopicSuggestion(input, isVisitor),
  );
}

export function listNotifications(userId) {
  return withCloudRead(
    () => restGet("notifications", {
      select: "*",
      ...(userId ? { eq: { recipient_id: userId } } : {}),
      order: "created_at.desc",
    }, { useCache: false }),
    () => localAdapter.listNotifications(userId),
  );
}

export function markNotificationRead(userId, notificationId) {
  return withCloudWrite(
    () => restPatch("notifications", { eq: { id: notificationId } }, {
      read_at: new Date().toISOString(),
    }),
    () => localAdapter.markNotificationRead(userId, notificationId),
  );
}

export function toggleMemorizedOrgan(organId, active) {
  return withCloudWrite(
    () => restPost("memorized_markers", {
      organ_id: organId,
      active: Boolean(active),
      marked_at: active ? new Date().toISOString() : null,
    }, { prefer: "resolution=merge-duplicates,return=representation" }),
    () => localAdapter.toggleMemorizedOrgan(organId, active),
  );
}
