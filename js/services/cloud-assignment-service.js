import { request } from './http-client.js';

const rpc = (name, body = {}) => request('/rest/v1/rpc/' + name, { method: 'POST', body });

export const cloudTeacherAssignments = () => rpc('cloud_teacher_assignments');
export const cloudStudentAssignments = () => rpc('cloud_student_assignments');
export const cloudAssignmentItem = (reference) => rpc('cloud_get_assignment_item', {
  p_assignment: reference.assignmentId, p_item: reference.itemId,
});
export const confirmCloudAssignmentItem = (reference, done) => rpc('cloud_confirm_assignment_item', {
  p_assignment: reference.assignmentId, p_item: reference.itemId, p_done: done,
});
export const startAssignedQuiz = ({ assignmentId, itemId }) => rpc('cloud_start_assigned_quiz', { p_assignment: assignmentId, p_item: itemId });
export const openAssignedQuiz = (id) => rpc('cloud_open_assigned_quiz', { p_attempt: id });
export const saveAssignedQuiz = (id, index, choice) => rpc('cloud_save_assigned_quiz_progress', {
  p_attempt: id, p_index: index, p_choice: choice ?? null,
});
export const finishAssignedQuiz = (id) => rpc('cloud_finish_assigned_quiz', { p_attempt: id });
export const getAssignedQuizResult = (id) => rpc('cloud_assigned_quiz_result', { p_attempt: id });
export const openAssignedDeck = ({ assignmentId, itemId }) => rpc('cloud_open_assigned_deck', { p_assignment: assignmentId, p_item: itemId });
export const rateAssignedCard = (deck, card, known) => rpc('cloud_rate_assigned_card', {
  p_assignment: deck.assignmentId, p_item: deck.itemId, p_card: card, p_known: known,
});
export const saveCloudAssignment = (id, input, revision, send) => rpc('cloud_save_assignment', {
  p_id: id, p_class: input.classId, p_title: input.title, p_description: input.description,
  p_starts: input.startsAt, p_due: input.dueAt, p_items: input.items, p_previous: revision ?? null,
  p_send: send, p_edit_key: input.editKey ?? null,
});
export const actOnCloudAssignment = (id, action, due) => rpc('cloud_assignment_action', {
  p_id: id, p_action: action, p_due: due,
});
