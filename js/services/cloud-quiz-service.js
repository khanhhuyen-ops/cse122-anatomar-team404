import { getConfig } from "./config.js";
import { isCloudConnectionError, request } from "./http-client.js";
import { markCloudOffline, markCloudVerified } from "./mode-state.js";

async function rpc(name, body = {}) {
  try {
    const data = await request("/rest/v1/rpc/" + name, {
      method: "POST", body, config: { ...getConfig(), mode: "cloud" }, useCache: false,
    });
    markCloudVerified();
    return data;
  } catch (error) {
    if (isCloudConnectionError(error)) markCloudOffline(error);
    throw error;
  }
}

export const getQuizBank = () => rpc("cloud_quiz_bank");
export const startStudyQuiz = (quiz) => rpc("cloud_start_study_quiz", { p_quiz: quiz });
export const submitStudyQuiz = (attempt, answers) => rpc("cloud_submit_study_quiz", { p_attempt: attempt, p_answers: answers });
export const getStudyResult = (attempt) => rpc("cloud_study_quiz_result", { p_attempt: attempt });
export const archiveQuiz = (quiz) => rpc("cloud_archive_quiz_bank", { p_quiz: quiz.id, p_version: quiz.version });
export const assignBankQuiz = (quiz, classId, dueAt) => rpc("cloud_assign_quiz_bank", {
  p_quiz: quiz.id, p_class: classId, p_due_at: dueAt,
});
export const saveBankQuiz = (quiz, { title, system, classId, questions, submit }) =>
  rpc("cloud_save_quiz_bank", {
    p_quiz: quiz?.id ?? null, p_version: quiz?.version ?? null, p_title: title, p_system: system || null,
    p_class: classId || null, p_questions: questions, p_submit: submit,
  });
