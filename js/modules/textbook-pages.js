import { publicAnatomy } from '../services/cloud-atlas-service.js';
import { getSession } from '../services/auth-service.js';
import { cloudNotes } from '../services/cloud-study-service.js';
import { confirmCloudAssignmentItem } from '../services/cloud-assignment-service.js';
import { getQuizBank } from '../services/cloud-quiz-service.js';
import { ApiError, restGet } from '../services/http-client.js';
import { resourceUrl } from '../services/resource-service.js';
import { assignedHref, assignmentBanner, assignmentReference, bindAssignmentConfirmation } from './assignment-pages.js';
import { mountCloudNote } from './cloud-study.js';
import { badge, button, empty, esc, feedback, field, filterText, heading, link, option, options, run, select } from './role-ui.js';
import { textbook, textbookPages, textbookPracticeQuiz, textbookSectionForOrgan, textbookSections } from './textbook.js';

const page = 'student-system-view';
const bookRoute = { view: 'textbook' };

export function textbookLink(system, organ, organs) {
  const section = textbookSectionForOrgan(organ, organs);
  const bookSystem = !section && textbookSections.some((entry) => entry.systemIds.includes(system)) ? system : '';
  return link(page, 'Đọc trong giáo trình', { ...bookRoute, bookSystem, section: section?.id });
}

async function publishedSections() {
  const rows = await restGet('textbook_sections', { order: 'pdf_from.asc' }, { useCache: false });
  return rows.map((row) => ({
    id: row.id, title: row.title, systemIds: row.system_ids,
    printedFrom: row.printed_from, printedTo: row.printed_to, pdfFrom: row.pdf_from, pdfTo: row.pdf_to,
  }));
}

function contents(sections, systems, notes, system, query) {
  const visibleSystems = systems.filter(({ id }) => sections.some((entry) => entry.systemIds.includes(id)));
  const needle = filterText(query.trim());
  const entries = sections.filter((entry) => (!system || entry.systemIds.includes(system)) &&
    (!needle || filterText(entry.title).includes(needle)));
  const notesBySection = new Map(notes.map((note) => [note.target_id, note]));
  return '<section class="panel"><h2>Mục lục</h2><form class="filters" method="get">' +
    '<input type="hidden" name="view" value="textbook">' +
    select('Hệ cơ quan', 'bookSystem', option('', 'Tất cả hệ') + options(visibleSystems, system)) +
    field('Tìm bài đọc', 'q', query, 'search', 'placeholder="Ví dụ: tim, thận, Bài 20"') +
    '<button type="submit" class="primary">Áp dụng</button></form>' +
    (entries.length ? entries.map((entry) => {
      const saved = notesBySection.get(entry.id);
      const tags = (saved?.flagged ? badge('Cần xem trước thi', 'warn') : '') +
        (saved?.note ? badge('Có ghi chú', 'info') : '');
      return '<div class="record"><div><strong>' + esc(entry.title) + '</strong><small>' +
        esc(textbookPages(entry)) + '</small>' + (tags ? '<div class="study-note-inline-tags">' + tags + '</div>' : '') +
        '</div>' + link(page, 'Đọc bài', { ...bookRoute, section: entry.id, bookSystem: system, q: query }) + '</div>';
    }).join('') : empty('Không tìm thấy bài đọc phù hợp.') + link(page, 'Xem toàn bộ mục lục', bookRoute)) + '</section>';
}

function bindViewer(root, section, assignment) {
  const viewer = root.querySelector('[data-textbook-reader]');
  const frame = viewer.querySelector('iframe');
  const file = viewer.querySelector('[type=file]');
  const status = viewer.querySelector('[role=status]');
  const address = viewer.querySelector('[data-textbook-open]');
  const toolbar = viewer.querySelector('[data-textbook-pages]');
  const pageInput = toolbar.elements.pdfPage;
  const previous = toolbar.querySelector('[data-textbook-prev]');
  const next = toolbar.querySelector('[data-textbook-next]');
  const first = section?.pdfFrom ?? 1;
  const last = section?.pdfTo ?? textbook.pages;
  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('pdfPage'));
  let current = Number.isInteger(requested) && requested >= first && requested <= last ? requested : first;
  let activeUrl;
  let personalUrl;
  let generation = 0;
  let recordOpening = assignment?.assignment.status === 'assigned' &&
    (!assignment.assignment.dueAt || Date.parse(assignment.assignment.dueAt) > Date.now()) &&
    !assignment.progress.rows.some((row) => row.itemId === assignment.assigned.id);
  const confirm = root.querySelector('[data-confirm-assignment]');
  if (confirm && recordOpening) confirm.disabled = true;

  async function markOpened() {
    if (!recordOpening) return;
    try {
      await confirmCloudAssignmentItem(assignmentReference(), false);
      recordOpening = false;
      if (confirm) confirm.disabled = false;
    } catch {
      if (viewer.isConnected) feedback('Chưa ghi nhận lần mở bài. Hãy tải lại PDF trước khi xác nhận.', true);
    }
  }

  pageInput.min = first;
  pageInput.max = last;
  function show(target, remember = false) {
    const valid = Number.isInteger(target) && target >= first && target <= last;
    if (!valid || !activeUrl) return;
    current = target;
    const url = new URL(activeUrl);
    url.hash = 'page=' + current;
    frame.src = url.href;
    frame.hidden = false;
    address.href = url.href;
    address.hidden = false;
    toolbar.hidden = false;
    pageInput.value = String(current);
    previous.disabled = current <= first;
    next.disabled = current >= last;
    if (remember) {
      const locationUrl = new URL(location.href);
      locationUrl.searchParams.set('pdfPage', String(current));
      history.replaceState(null, '', locationUrl);
    }
  }

  function closePersonalFile() {
    if (personalUrl) URL.revokeObjectURL(personalUrl);
    personalUrl = undefined;
  }

  async function loadHosted() {
    const id = ++generation;
    status.textContent = 'Đang mở bản PDF của giáo trình…';
    try {
      const url = await resourceUrl({ id: textbook.resourceId, storage_provider: 'r2' }, 'file', { inline: true });
      if (!viewer.isConnected || id !== generation) return;
      if (!new URL(url).hostname.endsWith('.r2.cloudflarestorage.com')) {
        throw new ApiError('Địa chỉ bản PDF của giáo trình không hợp lệ.', { status: 422 });
      }
      closePersonalFile();
      file.value = '';
      activeUrl = url;
      show(current);
      status.textContent = 'Bản giáo trình của học phần';
      await markOpened();
    } catch (error) {
      if (!viewer.isConnected || id !== generation) return;
      status.textContent = error.status === 401 || error.status === 403
        ? 'Phiên hiện tại không có quyền mở bản PDF. Hãy đăng nhập lại.'
        : 'Chưa mở được bản PDF. Bạn có thể tải lại hoặc dùng tệp PDF cá nhân.';
    }
  }

  const refresh = viewer.querySelector('[data-textbook-refresh]');
  refresh.onclick = () => run(refresh, loadHosted);
  toolbar.onsubmit = (event) => {
    event.preventDefault();
    if (toolbar.reportValidity()) show(pageInput.valueAsNumber, true);
  };
  previous.onclick = () => show(current - 1, true);
  next.onclick = () => show(current + 1, true);
  file.onchange = async () => {
    const candidate = file.files[0];
    if (!candidate) return;
    const id = ++generation;
    try {
      const magic = await candidate.slice(0, 5).text();
      if (id !== generation || !viewer.isConnected) return;
      if (magic !== '%PDF-') {
        status.textContent = 'Chọn một tệp PDF hợp lệ.';
        return;
      }
      closePersonalFile();
      personalUrl = URL.createObjectURL(candidate);
      activeUrl = personalUrl;
      show(current);
      status.textContent = 'Tệp PDF cá nhân · ' + candidate.name;
      await markOpened();
    } catch {
      if (id === generation) status.textContent = 'Chưa mở được tệp PDF cá nhân.';
    }
  };
  window.addEventListener('pagehide', closePersonalFile, { once: true });
  root.addEventListener('anatomar:close-textbook', closePersonalFile, { once: true });
  return run(refresh, loadHosted);
}

export async function renderCloudTextbook(root, { assignment, profile, repaint } = {}) {
  profile ||= await getSession();
  const params = new URLSearchParams(location.search);
  const sectionId = assignment?.assigned.resourceId || params.get('section');
  if (assignment && (assignment.assigned.type !== 'reading' || assignment.assigned.contentId !== textbook.id ||
      assignment.assigned.versionId !== textbook.versionId || !sectionId ||
      (params.has('section') && params.get('section') !== sectionId))) {
    throw new ApiError('Bài đọc không khớp nhiệm vụ.', { status: 422 });
  }
  const filter = { system: params.get('bookSystem') || '', query: params.get('q') || '' };
  const sections = await publishedSections();
  const section = sections.find(({ id }) => id === sectionId);
  if (sectionId && !section) throw new ApiError('Không tìm thấy bài trong giáo trình.', { status: 404 });
  const catalog = section ? null : await publicAnatomy();
  const notes = !section && profile?.role === 'student'
    ? await cloudNotes(profile.id, undefined, 'textbook').catch(() => []) : [];
  const practice = sectionId === '20' && assignment?.assignment.items
    ?.find((entry) => entry.type === 'quiz' && entry.contentId === textbookPracticeQuiz);
  const scopedRoute = { ...bookRoute, bookSystem: filter.system, q: filter.query };
  const back = assignment ? '' : section ? link(page, 'Về mục lục giáo trình', scopedRoute)
    : link(page, 'Về Atlas', { view: 'atlas' });
  root.dispatchEvent(new Event('anatomar:close-textbook'));
  root.innerHTML = back + heading(section?.title || 'Giáo trình · ' + textbook.title,
    section ? textbookPages(section) : textbook.pages + ' trang PDF') +
    (assignment ? assignmentBanner(assignment) : '') +
    (catalog ? contents(sections, catalog.systems, notes, filter.system, filter.query) : '') +
    '<section class="panel stack textbook-reader" data-textbook-reader aria-label="Trình đọc giáo trình">' +
    '<p class="media-credit">' + esc(textbook.credit) + '</p><div class="actions">' +
    '<a class="button primary" data-textbook-open target="_blank" rel="noopener noreferrer" hidden>Mở PDF ở tab mới ↗</a>' +
    button('Tải lại PDF', 'data-textbook-refresh', 'secondary') +
    '<span data-textbook-practice>' + (practice
      ? '<a class="button secondary" href="' + esc(assignedHref(practice, assignment.assignment.id)) + '">Làm trắc nghiệm Bài 20</a>'
      : '') + '</span>' +
    (profile?.role === 'student' ? '<a class="button secondary" href="student-dashboard.html#exam-notebook">Sổ tay ôn thi</a>' : '') + '</div>' +
    '<p role="status"></p><form class="actions" data-textbook-pages hidden>' +
    button('Trang trước', 'data-textbook-prev', 'secondary') +
    field('Trang PDF', 'pdfPage', '', 'number', 'step="1" required') +
    '<button type="submit" class="secondary">Đến trang</button>' +
    button('Trang sau', 'data-textbook-next', 'secondary') + '</form>' +
    '<iframe title="' + esc(section?.title || textbook.title) + '" referrerpolicy="no-referrer" hidden></iframe>' +
    '<details><summary>Mở PDF cá nhân</summary><label class="field">Tệp PDF<input type="file" accept=".pdf,application/pdf"></label></details>' +
    '</section>' +
    (profile?.role === 'student' && section ? '<section class="panel stack" data-textbook-note></section>' : '');
  if (profile?.role === 'student' && section) {
    void mountCloudNote(root.querySelector('[data-textbook-note]'), profile.id, section.id, 'textbook');
    if (section.id === '20' && !assignment) {
      const shortcut = root.querySelector('[data-textbook-practice]');
      void getQuizBank().then(({ available }) => {
        if (shortcut.isConnected && available.some(({ id }) => id === textbookPracticeQuiz)) {
          shortcut.innerHTML = link('student-memory-quiz', 'Làm trắc nghiệm Bài 20', { quiz: textbookPracticeQuiz }, 'secondary');
        }
      }).catch(() => {});
    }
  }
  if (assignment) bindAssignmentConfirmation(root, assignmentReference(), repaint);
  await bindViewer(root, section, assignment);
}
