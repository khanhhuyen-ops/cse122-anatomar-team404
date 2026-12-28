
import { mount } from './role-ui.js';

const page = document.body.dataset.rolePage;
if (['teacher-anatomy-manage', 'teacher-organ-editor'].includes(page)) {
  location.replace('teacher-visual-builder.html' + location.search + location.hash);
} else {
  const role = page.startsWith('teacher-') ? 'teacher' : page.startsWith('admin-') ? 'admin' : 'student';
  const screens = role === 'teacher'
    ? (await import('./teacher-pages.js')).teacherPages
    : role === 'admin'
      ? (await import('./admin-pages.js')).adminPages
      : (await import('./student-pages.js')).studentPages;

  await mount(role, page, screens[page]);
}
