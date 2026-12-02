
import { mount } from './role-ui.js';

const page = document.body.dataset.rolePage;
const role = page.startsWith('teacher-') ? 'teacher' : 'student';
const screens = role === 'teacher' ? (await import('./teacher-pages.js')).teacherPages :
  (await import('./student-pages.js')).studentPages;

await mount(role, page, screens[page]);
