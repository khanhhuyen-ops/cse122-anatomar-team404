
import { getSession, login, logout } from '../api.js';
import {
  DATA_MODES,
  DATA_MODE_LABELS,
  getDataModeInfo,
  retryCloudConnection,
  subscribeDataMode,
  switchToLocalDemo,
} from '../services/mode-state.js';
import { interfaceIcon } from './icons.js';
import { mountRagChatbot, clearRagChatSession, unmountRagChatbot } from './rag-chatbot.js';
import { dataSourceSwitch } from './data-source.js';

const demoEmails = {
  student: 'demo.sv01@anatomar.test',
  teacher: 'teacher@anatomar.test',
  admin: 'admin@anatomar.test'
};

export const params = new URLSearchParams(location.search);

export const routes = {
  student: [
    ['student-dashboard', 'Tổng quan', 'home'],
    ['student-system-view', 'Học theo hệ', 'layers'],
    ['student-flashcards', 'Thẻ ghi nhớ', 'cards'],
    ['student-memory-quiz', 'Trắc nghiệm', 'quiz']
  ],
  teacher: [
    ['teacher-dashboard', 'Tổng quan', 'home'],
    ['teacher-class-management', 'Lớp học', 'people'],
    ['teacher-assignments', 'Nhiệm vụ học tập', 'quiz'],
    ['teacher-student-progress', 'Tiến độ sinh viên', 'chart'],
    ['teacher-library', 'Kho học liệu', 'box'],
    ['teacher-visual-builder', 'Biên soạn Atlas', 'layers'],
    ['teacher-proposals', 'Đề xuất học liệu', 'bell']
  ],
  admin: [
    ['admin-dashboard', 'Tổng quan', 'home'],
    ['admin-user-management', 'Người dùng', 'people'],
    ['admin-body-system-config', 'Hệ cơ quan', 'layers'],
    ['admin-model-library', 'Thư viện mô hình', 'box'],
    ['admin-review-queue', 'Hàng đợi duyệt', 'bell'],
    ['admin-system-settings', 'Cấu hình hệ thống', 'settings']
  ]
};

const iconNames = {
  home: 'house', cards: 'files', quiz: 'clipboard-list', people: 'users-round', chart: 'chart-column-increasing',
};
export const icon = (name) => name === 'pulse'
  ? '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-6 4 12 3-6h4"/></svg>'
  : interfaceIcon(iconNames[name] || name);
const escapeChars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, (char) => escapeChars[char]);
const iconLabel = (label, symbol) => icon(symbol) + esc(label);
export const href = (page, values = {}) => {
  const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return page + '.html' + (query.size ? '?' + query : '');
};
export const link = (page, label, values, type = 'secondary', symbol) =>
  '<a class="button ' + type + '" href="' + esc(href(page, values)) + '">' + iconLabel(label, symbol) + '</a>';
export const button = (label, attributes = '', type = 'secondary', symbol) =>
  '<button type="button" class="' + type + '" ' + attributes + '>' + iconLabel(label, symbol) + '</button>';
export const badge = (label, color = '') => '<span class="badge ' + color + '">' + esc(label) + '</span>';
export const empty = (label) => '<p class="empty">' + esc(label) + '</p>';
export const option = (value, label, selected = '') =>
  '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
export const options = (entries, selected, text = 'nameVi') => entries.map((entry) => option(entry.id, entry[text], selected)).join('');
export const field = (label, name, value, type = 'text', attrs = '') =>
  '<label>' + (type === 'search' ? '<span class="with-icon">' + iconLabel(label, 'search') + '</span>' : esc(label)) +
  '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" ' + attrs + '></label>';
export const textarea = (label, name, value, attrs = '') =>
  '<label>' + esc(label) + '<textarea name="' + name + '" ' + attrs + '>' + esc(value) + '</textarea></label>';
export const select = (label, name, choices, attrs = '') =>
  '<label>' + esc(label) + '<select name="' + name + '" ' + attrs + '>' + choices + '</select></label>';
export const formError = '<p class="form-message" role="alert" hidden></p>';
export const date = (value) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value)) : '';
export const heading = (title, description = '', action = '', style = '') =>
  '<div class="heading ' + style + '"><div><h1>' + esc(title) + '</h1>' +
  (description ? '<p>' + esc(description) + '</p>' : '') + '</div>' + action + '</div>';
export const value = (form, name) => String(new FormData(form).get(name) ?? '').trim();
export const filterText = (text) => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase();
export const initial = (name) => name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('');
export const statusColor = (status) => ({ published: 'good', open: 'good', pending: 'warn', accepted: 'info', rejected: 'bad', fulfilled: 'good' })[status] || '';

export function progressLine(entry, emphasis = '') {
  const { total, known } = entry;
  const name = entry.nameVi || 'Tất cả hệ';
  const status = !total ? 'Chưa có học liệu' : known === total ? 'Hoàn thành' : known ? 'Đang học' : 'Chưa học';
  return '<div class="progress-row ' + emphasis + '"><div><strong>' + esc(name) + '</strong><span>' +
    (total ? known + ' / ' + total : '—') + '</span></div>' +
    '<progress max="' + (total || 1) + '" value="' + known + '" aria-label="' + esc(name + ' · ' + status) + '"></progress>' +
    '<small>' + status + '</small></div>';
}

export function feedback(message, error = false) {
  const status = document.querySelector('#role-status');
  status.textContent = message;
  status.classList.toggle('bad', error);
  status.hidden = !message;
}

export async function run(control, action, errorBox) {
  const form = control?.form;
  if (form?.getAttribute('aria-busy') === 'true') return;
  const previous = control?.disabled;
  if (control) control.disabled = true;
  if (form) form.setAttribute('aria-busy', 'true');
  if (errorBox) {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }
  try {
    return await action();
  } catch (error) {
    const message = error.status ? error.message : 'Không thể hoàn tất thao tác. Vui lòng thử lại.';
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent = message;
    } else feedback(message, true);
  } finally {
    if (control) control.disabled = previous;
    if (form) form.removeAttribute('aria-busy');
  }
}

export function dialog(title, body, onSubmit, action, danger = false) {
  const previous = document.activeElement;
  const modal = document.createElement('dialog');
  modal.innerHTML = '<form><h2 id="dialog-title">' + esc(title) + '</h2>' + body + formError +
    '<div class="actions"><button type="button" autofocus data-close>' + iconLabel(onSubmit ? 'Hủy' : 'Đóng', 'x') + '</button>' +
    (onSubmit ? '<button type="submit" class="' + (danger ? 'danger' : 'primary') + '">' + esc(action) + '</button>' : '') + '</div></form>';
  modal.setAttribute('aria-labelledby', 'dialog-title');
  document.body.append(modal);
  modal.addEventListener('close', () => {
    modal.remove();
    if (previous?.isConnected) previous.focus();
  });
  modal.querySelector('[data-close]').onclick = () => modal.close();
  if (onSubmit) modal.querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    run(event.submitter, async () => {
      const afterClose = await onSubmit(event.currentTarget || modal.querySelector('form'));
      modal.close();
      feedback('Đã lưu thay đổi.');
      if (typeof afterClose === 'function') await afterClose();
    }, modal.querySelector('.form-message'));
  };
  modal.showModal();
  return modal;
}

async function sharedPageExists(page) {
  try {
    const response = await fetch(href(page), { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
}

export async function shared(page, values, fallback) {
  if (await sharedPageExists(page)) location.assign(href(page, values));
  else fallback();
}

function recovery(role, error, paint) {
  unmountRagChatbot();
  const root = document.querySelector('#role-main');
  document.querySelector('#role-shell').hidden = true;
  const label = { student: 'Sinh viên', teacher: 'Giảng viên', admin: 'Quản trị viên' }[role];
  if (error.status === 401) {
    root.innerHTML = '<div class="access panel"><div class="brand"><span>' + icon('pulse') + '</span> AnatomAR</div>' +
      heading('Đăng nhập để tiếp tục', 'Khu vực ' + label.toLocaleLowerCase('vi') + ' yêu cầu phiên hợp lệ.') +
      '<div class="actions">' + (role === 'admin' ? '' : button('Mở bản mô phỏng', 'data-demo', 'primary')) +
      '<span data-login></span></div></div>';
    if (role !== 'admin') {
      root.querySelector('[data-demo]').onclick = (event) => run(event.currentTarget, async () => {
        await login(demoEmails[role], 'AnatomAR-demo');
        await paint();
        root.focus();
      });
    }
    const loginSlot = root.querySelector('[data-login]');
    sharedPageExists('login').then((exists) => {
      if (exists) loginSlot.innerHTML = link('login', 'Đăng nhập', { next: location.pathname.split('/').at(-1) + location.search });
    });
    return;
  }
  if (error.status === 403) {
    root.innerHTML = '<div class="access panel">' + heading('Không có quyền', error.message) +
      '<div class="actions">' + button('Về khu vực của tôi', 'data-home', 'primary') + button('Đăng xuất', 'data-logout') + '</div></div>';
    root.querySelector('[data-home]').onclick = async () => {
      const user = await getSession();
      location.assign(href(routes[user.role][0][0]));
    };
    root.querySelector('[data-logout]').onclick = () => {
      clearRagChatSession();
      unmountRagChatbot();
      logout();
      paint();
    };
    return;
  }
  root.innerHTML = '<div class="access panel">' + heading('Không tải được dữ liệu', error.message) +
    button('Thử lại', 'data-retry', 'primary') + '</div>';
  root.querySelector('[data-retry]').onclick = paint;
}

let unsubscribeModeBadge = null;

function shell(user, page) {
  const root = document.querySelector('#role-shell');
  const teacher = user.role === 'teacher';
  const admin = user.role === 'admin';
  const selected = { 'student-organ-model': 'student-system-view', 'student-quiz-result': 'student-memory-quiz',
    'teacher-organ-editor': 'teacher-visual-builder', 'teacher-anatomy-manage': 'teacher-visual-builder',
    'teacher-quiz-builder': 'teacher-library', 'teacher-flashcard-builder': 'teacher-library' }[page] || page;
  const label = { student: 'Sinh viên', teacher: 'Giảng viên', admin: 'Quản trị viên' }[user.role];
  const links = (list) => list.map(([route, name, symbol]) =>
    '<a href="' + href(route) + '" title="' + esc(name) + '"' + (selected === route ? ' aria-current="page"' : '') + '>' + icon(symbol) + '<span>' + esc(name) + '</span></a>').join('');
  const nav = teacher ? ['Giảng dạy', 'Học liệu'].map((name, index) =>
    '<div class="sidebar-nav-group"><span>' + name + '</span>' + links(index ? routes.teacher.slice(4) : routes.teacher.slice(0, 4)) +
    '</div>').join('') : links(routes[user.role]);
  const cloudClassroom = admin ? '' : '<a href="' + href(
    teacher ? 'teacher-class-management' : 'student-dashboard', { source: 'cloud' },
  ) + '" title="Lớp học Cloud">' + icon('people') + '<span>Lớp học Cloud</span></a>';
  root.hidden = false;
  root.classList.remove('menu-open');
  root.innerHTML = '<aside class="role-sidebar" id="role-sidebar"><a class="brand" href="' + href(routes[user.role][0][0]) +
    '" aria-label="AnatomAR" title="AnatomAR"><span class="brand-mark" aria-hidden="true">' + icon('pulse') +
    '</span><span class="brand-name">AnatomAR</span></a><p class="sidebar-label">' + label + '</p><nav aria-label="Điều hướng vai trò">' + nav + cloudClassroom +
    '</nav><div class="sidebar-account"><span class="avatar">' + esc(initial(user.displayName)) + '</span><div><strong>' +
    label + '</strong><small>' + esc(user.displayName) + '</small></div></div></aside>' +
    '<header class="role-header"><button type="button" class="menu-toggle" aria-controls="role-sidebar" aria-expanded="false">' + iconLabel('Menu', 'menu') + '</button>' +
    button('Thu gọn điều hướng', 'data-collapse-sidebar aria-pressed="false"') + '<strong>Không gian ' +
    (admin ? 'quản trị' : teacher ? 'giảng dạy' : 'học tập') + '</strong><div class="header-actions"><span class="data-mode-control" data-data-mode-control><span class="data-mode-badge" data-data-mode-badge role="status" aria-live="polite"></span><span class="data-mode-actions" data-data-mode-actions hidden><button type="button" class="data-mode-action" data-mode-retry>Thử lại</button><button type="button" class="data-mode-action data-mode-action--secondary" data-mode-demo>Dùng Local Demo</button></span></span><button type="button" data-notifications aria-label="Thông báo">' +
    icon('bell') + '</button><details class="account"><summary aria-label="Tài khoản" class="avatar">' + esc(initial(user.displayName)) +
    '</summary><div class="account-menu"><strong>' + esc(user.displayName) + '</strong><button type="button" data-profile>Hồ sơ</button>' +
    '<button type="button" data-settings>Cài đặt</button><button type="button" data-logout>Đăng xuất</button></div></details></div></header>';
  const modeBadge = root.querySelector('[data-data-mode-badge]');
  const modeActions = root.querySelector('[data-data-mode-actions]');
  const retryBtn = root.querySelector('[data-mode-retry]');
  const demoBtn = root.querySelector('[data-mode-demo]');
  root.querySelector('[data-data-mode-control]').append(dataSourceSwitch());
  if (unsubscribeModeBadge) {
    unsubscribeModeBadge();
    unsubscribeModeBadge = null;
  }
  if (modeBadge) {
    const syncModeBadge = (info) => {
      if (!modeBadge.isConnected) return;
      const mode = info?.mode || DATA_MODES.LOCAL_DEMO;
      const label = info?.label || DATA_MODE_LABELS[mode] || 'Dữ liệu mẫu cục bộ';
      modeBadge.dataset.mode = mode;
      modeBadge.textContent = info?.unsyncedChanges > 0
        ? `${label} (${info.unsyncedChanges})`
        : label;
      modeBadge.title = info?.lastError || label;
      if (modeActions) modeActions.hidden = mode !== DATA_MODES.OFFLINE;
    };
    retryBtn?.addEventListener('click', async () => {
      retryBtn.disabled = true;
      try {
        await retryCloudConnection();
      } finally {
        location.reload();
      }
    });
    demoBtn?.addEventListener('click', async () => {
      demoBtn.disabled = true;
      try {
        await switchToLocalDemo();
      } finally {
        location.reload();
      }
    });
    syncModeBadge(getDataModeInfo());
    unsubscribeModeBadge = subscribeDataMode(syncModeBadge);
  }
  const menu = root.querySelector('.menu-toggle');
  const collapse = root.querySelector('[data-collapse-sidebar]');
  const sidebarKey = 'anatomar.' + user.role + '.sidebar';
  if (collapse) {
    let settleTimer = 0;
    const notifyLayout = (collapsed) => {
      window.dispatchEvent(new CustomEvent('anatomar:layout-change', { detail: { collapsed } }));
    };
    const apply = (collapsed, announce = false) => {
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      collapse.setAttribute('aria-pressed', String(collapsed));
      collapse.textContent = collapsed ? 'Mở rộng điều hướng' : 'Thu gọn điều hướng';
      if (!announce) return;
      notifyLayout(collapsed);
      requestAnimationFrame(() => notifyLayout(collapsed));
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => notifyLayout(collapsed), 240);
    };
    const main = document.querySelector('#role-main');
    main?.addEventListener('transitionend', (event) => {
      if (event.target === main && event.propertyName === 'margin-left') {
        notifyLayout(document.body.classList.contains('sidebar-collapsed'));
      }
    });
    apply(sessionStorage.getItem(sidebarKey) === 'collapsed');
    collapse.onclick = () => {
      const collapsed = collapse.getAttribute('aria-pressed') !== 'true';
      sessionStorage.setItem(sidebarKey, collapsed ? 'collapsed' : 'open');
      apply(collapsed, true);
    };
  }
  const firstNavLink = root.querySelector('.role-sidebar nav a');
  const setMenuOpen = (open) => {
    root.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    (open ? firstNavLink : menu).focus();
  };
  menu.onclick = () => setMenuOpen(menu.getAttribute('aria-expanded') !== 'true');
  root.onkeydown = (event) => {
    if (event.key !== 'Escape' || !root.classList.contains('menu-open')) return;
    setMenuOpen(false);
  };
  for (const [attribute, target, name] of [['notifications','notifications','Thông báo'],['profile','profile','Hồ sơ'],['settings','settings','Cài đặt']]) {
    root.querySelector('[data-' + attribute + ']').onclick = () => shared(target, {}, () =>
      dialog(name, empty('Trang dùng chung sẽ khả dụng sau khi tích hợp.')));
  }
  root.querySelector('[data-logout]').onclick = () => dialog('Đăng xuất', '<p>Kết thúc phiên hiện tại?</p>', async () => {
    clearRagChatSession(user.id);
    unmountRagChatbot();
    logout();
    return () => shared('index', {}, () => location.reload());
  }, 'Đăng xuất');
  if (user.role === 'student') mountRagChatbot(user);
  else unmountRagChatbot();
}

export async function mount(role, page, render) {
  const root = document.querySelector('#role-main');
  async function paint() {
    root.querySelectorAll('[data-lesson-video]').forEach((video) => video.pause());
    root.innerHTML = '<p class="loading" role="status">Đang tải…</p>';
    feedback('');
    let user;
    try {
      user = await getSession(role);
    } catch (error) {
      if (error.status === 403) {
        await shared('403', { next: location.pathname.split('/').at(-1) + location.search }, () => recovery(role, error, paint));
      } else recovery(role, error, paint);
      return;
    }
    shell(user, page);
    document.body.classList.toggle('reduce-motion', Boolean(user.reducedMotion));
    try {
      await render(root, user, paint);
    } catch (error) {
      if ([401, 403].includes(error.status)) {
        await shared('403', { next: location.pathname.split('/').at(-1) + location.search }, () => recovery(role, error, paint));
      } else {
        const fallback = () => {
          root.innerHTML = heading(error.status === 404 ? 'Không tìm thấy' : 'Không tải được dữ liệu',
            error.status ? error.message : 'Vui lòng thử lại.') + '<div class="actions">' +
            link(routes[role][0][0], 'Về tổng quan') + button('Thử lại', 'data-retry') + '</div>';
          root.querySelector('[data-retry]').onclick = paint;
        };
        if (error.status === 404) await shared('404', {}, fallback);
        else fallback();
      }
    }
  }
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) paint();
  });
  await paint();
}
