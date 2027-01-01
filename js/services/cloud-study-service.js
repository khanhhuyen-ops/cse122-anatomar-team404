import { getConfig } from "./config.js";
import { request, restDelete, restGet, restPatch } from "./http-client.js";

const read = { useCache: false };
const rpc = (name, body = {}) => request("/rest/v1/rpc/" + name, {
  method: "POST", body, config: { ...getConfig(), mode: "cloud" }, useCache: false,
});

export const cloudNotes = (userId, targetId, kind) => restGet("study_notes", {
  eq: { user_id: userId, kind, target_id: targetId }, order: "updated_at.desc",
}, read);
export const saveCloudNote = (organ, note, flagged) =>
  rpc("cloud_save_organ_note", { p_organ: organ, p_note: note, p_flagged: flagged });
export const saveTextbookNote = (section, note, flagged) =>
  rpc("cloud_save_textbook_note", { p_section: section, p_note: note, p_flagged: flagged });
export const unflagCloudNote = (userId, id) =>
  restPatch("study_notes", { eq: { id, user_id: userId } }, { flagged: false });
export const deleteCloudNote = (userId, id) =>
  restDelete("study_notes", { eq: { id, user_id: userId } });

export const cloudStudyClasses = () => rpc("cloud_study_classes");

export const ownLessonQuestions = (studentId, organ) => restGet("lesson_questions", {
  select: "id,class_id,question_text,answer,created_at",
  eq: { student_id: studentId, organ_id: organ }, order: "created_at.desc",
}, read);
export const classLessonFaqs = (organ) => restGet("class_lesson_faqs", {
  select: "id,class_name,question_text,answer", eq: { organ_id: organ }, order: "answered_at.desc",
}, read);
export const teacherLessonQuestions = (classIds) => classIds.length ? restGet("lesson_questions", {
  select: "id,class_id,organ_id,question_text,answer,is_faq",
  in: { class_id: classIds }, order: "created_at.desc",
}, read) : Promise.resolve([]);
export const sendCloudQuestion = (id, organ, classId, message) => rpc("cloud_ask_lesson_question", {
  p_id: id, p_organ: organ, p_class: classId, p_text: message,
});
export const answerCloudQuestion = (id, answer, pinned) => rpc("cloud_answer_lesson_question", {
  p_id: id, p_answer: answer, p_faq: pinned,
});

export const assignedCloudSuggestions = (teacherId) => restGet("topic_suggestions", {
  select: "id,requested_name,note,status,response_vi,created_at,topic_type,system_id,organ_id,target_content_id,source",
  eq: { assignee_id: teacherId }, order: "created_at.desc",
}, read);
export const answerCloudSuggestion = (id, status, response) => rpc("cloud_answer_assigned_suggestion", {
  p_id: id, p_status: status, p_response: response,
});
export const handleCloudSuggestion = (id, action, material, response) => rpc("cloud_handle_suggestion", {
  p_id: id, p_action: action, p_material: material || null, p_response: response,
});
export const teacherDashboardReports = () => rpc("cloud_teacher_dashboard_reports");
export const teacherClassReport = (id, { system, assignment } = {}) =>
  rpc("cloud_teacher_class_report", { p_class: id, p_system: system || null, p_assignment: assignment || null });
export const remindClassStudents = (id, students, { system, assignment } = {}, reason = "all") =>
  rpc("cloud_remind_class_students", { p_class: id, p_students: students, p_system: system || null,
    p_assignment: assignment || null, p_reason: reason });
export const cloudClass = async (id) => (await cloudStudyClasses()).find((entry) => entry.id === id);
export const updateCloudClass = (id, name, description, archive) => rpc("cloud_update_class", {
  p_class: id, p_name: name, p_description: description, p_archive: archive,
});

export const startCloudMock = (count, minutes) => rpc("cloud_start_mock_exam", { p_count: count, p_minutes: minutes });
export const loadCloudMock = () => rpc("cloud_mock_exam");
export const saveCloudMock = (id, index, question = null, answer = null, finish = false) =>
  rpc("cloud_mock_exam", { p_id: id, p_index: index, p_question: question, p_answer: answer, p_finish: finish });

export const cloudClassMembers = (id) => rpc("cloud_class_members", { p_class: id });
export const setCloudClassMember = (id, member, include) =>
  rpc("cloud_set_class_member", { p_class: id, p_member: member, p_include: include });
