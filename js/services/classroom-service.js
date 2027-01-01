import { getConfig, isCloudConfigured } from "./config.js";
import { getCloudSessionUser, signInCloud, signOutCloud } from "./auth-service.js";
import { request } from "./http-client.js";

const config = () => ({ ...getConfig(), mode: "cloud" });
const rpc = (name, body = {}) => request("/rest/v1/rpc/" + name, {
  method: "POST", body, config: config(), useCache: false,
});

export const classroomConfigured = () => isCloudConfigured(config());
export const hasClassroomSession = () => Boolean(getCloudSessionUser());
export const classroomSignIn = (email, password) => signInCloud(email, password, config());
export const classroomSignOut = () => signOutCloud(config());

export const classroomState = () => rpc("cloud_classroom_state");
export const studentClassLibrary = (classId) => rpc("cloud_student_class_library", { p_class: classId });
export const teacherClasses = () => rpc("cloud_teacher_classes");
export const teacherClassMaterials = (classId, { contentId, resourceId } = {}) =>
  rpc("cloud_teacher_class_materials", { p_class: classId, p_material: contentId || null, p_resource: resourceId || null });
export const createTeachingClass = (name, description) =>
  rpc("cloud_create_teaching_class", { p_name: name, p_description: description });
export const joinCloudClass = (code) => rpc("cloud_join_class", { p_code: code });
export const publishCloudQuiz = (classId, title, dueAt, questions) =>
  rpc("cloud_publish_quiz", {
    p_class_id: classId, p_title: title, p_due_at: dueAt, p_questions: questions,
  });
export const openCloudQuiz = (id) => rpc("cloud_quiz_for_student", { p_assignment_id: id });
export const submitCloudQuiz = (id, answers) =>
  rpc("cloud_submit_quiz", { p_assignment_id: id, p_answers: answers });
export const cloudOrganMemory = (organ, active = null) =>
  rpc("cloud_organ_memory", { p_organ_id: organ, p_active: active });
export const cloudMemoryProgress = () => rpc("cloud_memory_progress");
