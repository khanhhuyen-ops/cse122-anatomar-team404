/**
 * AnatomAR — Local Demo Adapter.
 * Unified wrapper over existing `js/api.js`, `db.json`, and localStorage
 * (`anatomar.studyNotes.v1`, `anatomar.mockExams.v1`, `anatomar.mock.v1`).
 * Preserves 100% of existing auth, role-guard, and validation behavior.
 */

import {
  clearSession,
  createManagedUser,
  getCurrentSession,
  getNotifications,
  getPublicCatalog,
  getPublicSuggestion,
  getSession,
  getUsers,
  getUserSettings,
  login,
  markAllNotificationsRead,
  markNotificationRead,
  newId,
  now,
  registerStudent,
  saveSession,
  saveUserSettings,
  signIn,
  submitPublicSuggestion,
  updateManagedUser,
  updatePassword,
  updateUserProfile,
  withRole,
} from "../api.js";
import {
  listStudyNotes as listLocalStudyNotes,
  saveStudyNote as saveLocalStudyNote,
  removeStudyNote as removeLocalStudyNote,
  listMockExams as listLocalMockExams,
  getMockExam as getLocalMockExam,
  createMockExam as createLocalMockExam,
  updateMockExam as updateLocalMockExam,
  submitMockExam as submitLocalMockExam,
} from "../modules/student-study-tools.js";
import {
  teacherClasses,
  updateClass,
  joinClass,
  markOrgan,
  openQuiz,
  updateQuiz,
  submitQuiz,
  quizResult,
  openReview,
  rateCard,
  studentQuestionPool,
} from "../modules/role-learning.js";
import {
  teacherAssignments,
  studentAssignments,
  saveAssignment,
  assignmentAction,
  confirmAssignmentItem,
} from "../modules/role-assignments.js";
import {
  studentLessonQuestions,
  studentLessonFaqs,
  askLessonQuestion,
  teacherLessonQuestions,
  answerLessonQuestion,
  toggleLessonQuestionFaq,
} from "../modules/lesson-questions.js";
import {
  submitSuggestion,
  teacherProposals,
  handleSuggestion,
} from "../modules/role-content.js";

const DB_JSON_URL = new URL("../../db.json", import.meta.url);
let rawDbPromise = null;

async function loadRawDb() {
  if (!rawDbPromise) {
    rawDbPromise = fetch(DB_JSON_URL, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Không tải được dữ liệu cục bộ db.json.");
        }
        return response.json();
      })
      .catch((error) => {
        rawDbPromise = null;
        throw error;
      });
  }
  return rawDbPromise;
}

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

function sortByOrder(items) {
  return [...items].sort((a, b) => (a?.order ?? 999) - (b?.order ?? 999));
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export const localAdapter = {
  // Utilities
  newId,
  now,

  // Auth
  async signIn(email, password) {
    const user = await signIn(email, password);
    saveSession(user);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        displayName: user.name,
        role: user.role,
        isActive: Boolean(user.isActive),
      },
      session: { userId: user.id, mode: "local-demo" },
    };
  },

  async signUp({ name, email, password }) {
    const user = await registerStudent({ name, email, password });
    saveSession(user);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        displayName: user.name,
        role: user.role,
        isActive: Boolean(user.isActive),
      },
      session: { userId: user.id, mode: "local-demo" },
    };
  },

  async signOut() {
    clearSession();
  },

  async getSession(role) {
    if (role) return getSession(role);
    return getCurrentSession();
  },

  async requestPasswordReset(email, newPassword) {
    if (newPassword) {
      await updatePassword(email, newPassword);
      return { ok: true, mode: "local-demo", message: "Đã cập nhật mật khẩu cục bộ (Local Demo)." };
    }
    return {
      ok: true,
      mode: "local-demo",
      message: "Chế độ Local Demo không gửi email khôi phục. Hãy dùng biểu mẫu đặt lại cục bộ.",
    };
  },

  // Atlas (read-only reference data)
  getPublicCatalog,

  async listSystems({ includeArchived = false } = {}) {
    const db = await loadRawDb();
    const list = normalizeArray(db.bodySystems).filter((item) => includeArchived || !item?.archivedAt);
    return sortByOrder(list);
  },

  async listSubdivisions({ systemId = "" } = {}) {
    const db = await loadRawDb();
    const list = normalizeArray(db.systemSubdivisions);
    return systemId ? list.filter((item) => item?.systemId === systemId) : list;
  },

  async listOrgans({ systemId = "", search = "", includeArchived = false } = {}) {
    const db = await loadRawDb();
    const q = normalizeText(search);
    return normalizeArray(db.organs).filter((organ) => {
      if (!organ || (!includeArchived && organ.archivedAt)) return false;
      if (systemId) {
        const ids = Array.isArray(organ.systemIds) ? organ.systemIds : [organ.systemId];
        if (!ids.includes(systemId)) return false;
      }
      if (q) {
        const haystack = normalizeText(
          `${organ.nameVi || ""} ${organ.nameEn || ""} ${organ.ta2?.latin || ""} ${organ.descriptionVi || ""}`,
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  },

  async getOrganById(organId) {
    const db = await loadRawDb();
    return normalizeArray(db.organs).find((organ) => organ?.id === organId) || null;
  },

  async listRelationships({ organId = "", systemId = "" } = {}) {
    const db = await loadRawDb();
    return normalizeArray(db.anatomicalRelationships).filter((rel) => {
      if (!rel) return false;
      if (organId && rel.fromOrganId !== organId && rel.toOrganId !== organId && rel.sourceOrganId !== organId && rel.targetOrganId !== organId) {
        return false;
      }
      if (systemId && rel.systemId !== systemId) return false;
      return true;
    });
  },

  async listVisualLayers() {
    const db = await loadRawDb();
    return normalizeArray(db.visualLayers);
  },

  async listReferenceAssets({ systemId = "", organId = "" } = {}) {
    const db = await loadRawDb();
    return normalizeArray(db.anatomyReferenceAssets).filter((asset) => {
      if (!asset) return false;
      if (systemId && asset.systemId !== systemId) return false;
      if (organId && asset.organId !== organId) return false;
      return true;
    });
  },

  async listPrototypeBindings() {
    const db = await loadRawDb();
    return normalizeArray(db.anatomyPrototypeBindings);
  },

  async listOrganModels({ organId = "", kind = "", publicOnly = false, status = "" } = {}) {
    const db = await loadRawDb();
    return normalizeArray(db.organModels).filter((asset) => {
      if (!asset) return false;
      if (organId && asset.organId !== organId) return false;
      if (kind && asset.kind !== kind) return false;
      if (status && asset.status !== status) return false;
      if (publicOnly && !(asset.status === "ready" && asset.publicUseAllowed)) return false;
      return true;
    });
  },

  // Learning & Classes
  async listClasses(options = {}) {
    const data = await teacherClasses();
    let list = Array.isArray(data) ? data : normalizeArray(data?.classes);
    if (options.teacherId) list = list.filter((entry) => entry?.teacherId === options.teacherId);
    if (options.status) list = list.filter((entry) => entry?.status === options.status);
    return list;
  },
  listTeacherDirectory: teacherClasses,
  updateClass,
  createClass(id, input) {
    return updateClass("create", id, input);
  },
  joinClass,
  async listAssignments(role = "student", classId = "") {
    const data = role === "teacher" ? await teacherAssignments() : await studentAssignments();
    const list = Array.isArray(data) ? data : normalizeArray(data?.entries);
    return classId ? list.filter((entry) => entry?.classId === classId) : list;
  },
  saveAssignment,
  assignmentAction,
  confirmAssignmentItem,
  async listLessonQuestions(role = "student", organId = "", reference = null) {
    const data = role === "teacher"
      ? await teacherLessonQuestions()
      : await studentLessonQuestions(organId, reference);
    return Array.isArray(data) ? data : normalizeArray(data?.questions);
  },
  listClassFaqs: studentLessonFaqs,
  askQuestion: askLessonQuestion,
  answerQuestion: answerLessonQuestion,
  toggleFaq: toggleLessonQuestionFaq,
  async listTopicSuggestions(role = "teacher") {
    if (role === "teacher") {
      const data = await teacherProposals();
      return Array.isArray(data) ? data : normalizeArray(data?.entries);
    }
    return withRole("student", (db, user) =>
      normalizeArray(db.topicSuggestions).filter((entry) => entry?.requesterId === user.id),
    );
  },
  submitTopicSuggestion(input, isVisitor = false) {
    return isVisitor ? submitPublicSuggestion(input) : submitSuggestion(input);
  },
  getPublicSuggestion,
  handleSuggestion,
  listNotifications: getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  toggleMemorizedOrgan: markOrgan,

  // Assessment & Study Tools
  async listQuizzes() {
    const db = await loadRawDb();
    return normalizeArray(db.quizzes);
  },
  async listFlashcardGroups() {
    const db = await loadRawDb();
    return normalizeArray(db.flashcardGroups);
  },
  async getContentVersion(versionId) {
    const db = await loadRawDb();
    return normalizeArray(db.contentVersions).find((entry) => entry?.id === versionId) || null;
  },
  async listQuizAttempts() {
    return withRole("student", (db, user) =>
      normalizeArray(db.quizAttempts).filter((entry) => entry?.studentId === user.id),
    );
  },
  startOrResumeQuiz: openQuiz,
  saveQuizAnswer: updateQuiz,
  submitQuizAttempt: submitQuiz,
  quizResult,
  studentQuestionPool,
  async listFlashcardReviews() {
    return withRole("student", (db, user) =>
      normalizeArray(db.flashcardReviews).filter((entry) => entry?.studentId === user.id),
    );
  },
  openReview,
  rateFlashcard: rateCard,
  listStudyNotes: listLocalStudyNotes,
  saveStudyNote: saveLocalStudyNote,
  removeStudyNote: removeLocalStudyNote,
  listMockExams: listLocalMockExams,
  getMockExam: getLocalMockExam,
  createMockExam: createLocalMockExam,
  updateMockExam: updateLocalMockExam,
  submitMockExam: submitLocalMockExam,

  // Users & Preferences
  async getProfile(userId) {
    const users = await getUsers();
    return users.find((u) => u.id === userId) || null;
  },
  updateProfile: updateUserProfile,
  getPreferences: getUserSettings,
  updatePreferences: saveUserSettings,
  listManagedUsers: getUsers,
  createManagedUser,
  updateManagedUser,

  // Raw passthrough if needed
  login,
  withRole,
};
