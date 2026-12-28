
import { mount } from './role-ui.js';
import { getConfig } from '../services/config.js';

const page = document.body.dataset.rolePage;
const cloudPage = ['teacher-visual-builder', 'teacher-library', 'admin-model-library', 'student-organ-model'].includes(page);
const source = new URLSearchParams(location.search).get('source');
if (['teacher-anatomy-manage', 'teacher-organ-editor'].includes(page)) {
  location.replace('teacher-visual-builder.html' + location.search + location.hash);
} else if (cloudPage && (source === 'cloud' || (source !== 'demo' && getConfig().mode === 'cloud'))) {
  const { mountCloudResources } = await import('./cloud-resources.js');
  await mountCloudResources(page);
} else {
  const role = page.startsWith('teacher-') ? 'teacher' : page.startsWith('admin-') ? 'admin' : 'student';
  const screens = role === 'teacher'
    ? (await import('./teacher-pages.js')).teacherPages
    : role === 'admin'
      ? (await import('./admin-pages.js')).adminPages
      : (await import('./student-pages.js')).studentPages;

  await mount(role, page, screens[page]);
}
