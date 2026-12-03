
import { mount } from './role-ui.js';

const page = document.body.dataset.rolePage;
const role = page.startsWith('teacher-') ? 'teacher' : page.startsWith('admin-') ? 'admin' : 'student';
const screens = role === 'teacher'
  ? (await import('./teacher-pages.js')).teacherPages
  : role === 'admin'
    ? (await import('./admin-pages.js')).adminPages
    : (await import('./student-pages.js')).studentPages;

await mount(role, page, screens[page]);
