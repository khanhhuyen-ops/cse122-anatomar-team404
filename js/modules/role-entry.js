
import { mount } from './role-ui.js';
import { cloudSource } from './data-source.js';

const page = document.body.dataset.rolePage;
const cloudPage = ['teacher-visual-builder', 'teacher-library', 'admin-model-library', 'student-organ-model'].includes(page);
const classroomPage = ['teacher-class-management', 'teacher-assignments', 'student-dashboard'].includes(page);
const cloud = cloudSource();
if (['teacher-anatomy-manage', 'teacher-organ-editor'].includes(page)) {
  location.replace('teacher-visual-builder.html' + location.search + location.hash);
} else if (cloudPage && cloud) {
  const { mountCloudResources } = await import('./cloud-resources.js');
  await mountCloudResources(page);
} else if (cloud && page.startsWith('admin-')) {
  const { mountCloudAdmin } = await import('./cloud-admin.js');
  await mountCloudAdmin(page);
} else if (cloud && page === 'student-system-view') {
  if (new URLSearchParams(location.search).get('view') === 'textbook') {
    const { mountCloudTextbook } = await import('./textbook-pages.js');
    await mountCloudTextbook();
  } else {
    const { mountCloudAtlas } = await import('./cloud-atlas.js');
    await mountCloudAtlas();
  }
} else if (cloud && ['student-flashcards', 'teacher-flashcard-builder'].includes(page)) {
  const { mountCloudFlashcards } = await import('./cloud-flashcards.js');
  await mountCloudFlashcards(page);
} else if (cloud && ['student-memory-quiz', 'student-quiz-result', 'teacher-quiz-builder'].includes(page)) {
  const { mountCloudQuiz } = await import('./cloud-quiz.js');
  await mountCloudQuiz(page);
} else if (classroomPage && cloud) {
  const { mountCloudClassroom } = await import('./cloud-classroom.js');
  await mountCloudClassroom(page);
} else {
  const role = page.startsWith('teacher-') ? 'teacher' : page.startsWith('admin-') ? 'admin' : 'student';
  const screens = role === 'teacher'
    ? (await import('./teacher-pages.js')).teacherPages
    : role === 'admin'
      ? (await import('./admin-pages.js')).adminPages
      : (await import('./student-pages.js')).studentPages;

  await mount(role, page, screens[page]);
}
