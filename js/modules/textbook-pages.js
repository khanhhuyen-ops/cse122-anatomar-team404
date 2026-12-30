import { check } from '../api.js';
import { publicAnatomy } from '../services/cloud-atlas-service.js';
import { hasResourceSession, resourceUrl } from '../services/resource-service.js';
import { assignedHref, assignmentBanner, bindAssignmentConfirmation } from './assignment-pages.js';
import { confirmAssignmentItem } from './role-assignments.js';
import { hasLocalTextbookPdf, textbook, textbookPages, textbookPdfPageUrl, textbookPracticeQuiz, textbookSection, textbookSectionForOrgan, textbookSections } from './textbook.js';
import { badge, button, empty, esc, feedback, field, filterText, heading, href, link, option, options, params, run, select } from './role-ui.js';
import { bindStudyNotePanel, getStudyNote, listStudyNotes, studyNotePanelMarkup } from './student-study-tools.js';

const page = 'student-system-view';

export function textbookLink(system, organ, organs) {
  const section = textbookSectionForOrgan(organ, organs);
  const bookSystem = !section && textbookSections.some((entry) => entry.systemIds.includes(system)) ? system : '';
  return link(page, 'Đọc trong giáo trình', { view: 'textbook', bookSystem, section: section?.id });
}

export async function mountCloudTextbook() {
  const root = document.querySelector('#role-main');
  try {
    const systems = params.has('section') ? [] : (await publicAnatomy()).systems;
    await renderTextbook(root, { systems, quizzes: [] }, { cloud: true });
  } catch (error) {
    root.innerHTML = heading('Chưa mở được giáo trình', error.message,
      link(page, 'Về mục lục giáo trình', { source: 'cloud', view: 'textbook' }));
  }
}

export async function renderTextbook(root, catalog, { task, reference, paint, user, cloud = false } = {}) {
  const sectionId = params.get('section');
  const section = task ? task.section : textbookSection(sectionId);
  check(!task || task.assigned.type === 'reading' && (!sectionId || section?.id === sectionId),
    404, 'Bài đọc không khớp nhiệm vụ.');
  check(!sectionId || section, 404, 'Không tìm thấy bài trong giáo trình.');
  const system = params.get('bookSystem') || '';
  const query = params.get('q') || '';
  const pdfPage = section?.pdfFrom || 1;
  const source = cloud ? 'cloud' : '';
  const cloudRoute = { source: 'cloud', view: 'textbook', section: section?.id, bookSystem: system, q: query };
  const pdfUrl = !cloud && await hasLocalTextbookPdf() ? textbookPdfPageUrl(pdfPage) : null;
  const openLabel = section ? 'Mở PDF tại trang ' + section.pdfFrom : 'Mở toàn bộ PDF';
  const cloudPdf = !pdfUrl && hasResourceSession();
  let open;
  if (pdfUrl) {
    open = '<a class="button primary" data-open-textbook href="' + esc(pdfUrl) +
      '" target="_blank" rel="noopener noreferrer">' + esc(openLabel) + ' ↗</a>';
  } else if (cloudPdf) {
    open = button(openLabel, 'data-open-cloud-textbook', 'primary');
  } else {
    open = link('login', 'Đăng nhập Cloud để đọc PDF', { source: 'cloud', next: href(page, cloudRoute) }, 'primary');
  }
  const practice = section?.id === '20' && (task ? task.assignment.items.find((entry) => entry.contentId === textbookPracticeQuiz) :
    catalog.quizzes.find((entry) => entry.id === textbookPracticeQuiz));
  const practiceHref = practice && (task ? assignedHref(practice, task.assignment.id) :
    'student-memory-quiz.html?quiz=' + encodeURIComponent(practice.id));
  const credit = '<p class="media-credit">' + esc(textbook.credit) + '</p>';
  const availability = !cloud && !pdfUrl && !cloudPdf ? '<p class="notice">Có thể mở bản PDF của giáo trình qua tài khoản Cloud.</p>' : '';
  const back = task ? '' : link(page, section ? 'Về mục lục giáo trình' : 'Về Atlas',
    { source, view: section ? 'textbook' : 'atlas', bookSystem: system, q: query });
  const noteEntry = section && user?.id ? getStudyNote(user.id, 'textbook', section.id) : null;
  const notePanel = section && user?.id ? studyNotePanelMarkup(noteEntry, section.title) : '';

  root.innerHTML = back + heading(section?.title || 'Giáo trình · ' + textbook.title,
    section ? textbookPages(section) : textbook.pages + ' trang PDF') +
    '<section class="panel">' + credit + availability + '<div class="actions">' + open +
    (practiceHref ? '<a class="button secondary" href="' + esc(practiceHref) + '">Làm trắc nghiệm Bài 20</a>' : '') +
    (user?.id ? '<a class="button secondary" href="student-dashboard.html#exam-notebook">Sổ tay ôn thi</a>' : '') +
    '</div>' + (cloudPdf ? '<p class="form-message" data-textbook-error role="alert" hidden></p>' : '') + '</section>' +
    notePanel +
    (task ? assignmentBanner(task) : section ? '' : contents(catalog.systems, system, query, user?.id, source));

  if (cloudPdf) bindCloudTextbook(root, pdfPage);

  if (section && user?.id) {
    bindStudyNotePanel(root, user.id, {
      kind: 'textbook',
      targetId: section.id,
      systemId: section.systemIds[0] || '',
      systemIds: section.systemIds,
      title: section.title
    });
  }
  if (!task) return;

  bindAssignmentConfirmation(root, reference, paint);
  const openControl = root.querySelector('[data-open-textbook]');
  if (openControl && task.assignment.status === 'assigned' &&
      !task.progress.rows.some((row) => row.itemId === task.assigned.id)) {
    openControl.addEventListener('click', () => {
      // Open the new tab using the anchor's browser default; persist the event on this page.
      void run(null, async () => {
        await confirmAssignmentItem(reference, false);
        feedback('Đã ghi nhận mở bài đọc. Khi đọc xong, bấm «Xác nhận đã đọc».');
      });
    });
  }
}

function bindCloudTextbook(root, pdfPage) {
  const control = root.querySelector('[data-open-cloud-textbook]');
  if (!control) return;
  control.addEventListener('click', () => {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    void run(control, async () => {
      try {
        const file = { id: textbook.cloudResourceId, storage_provider: 'r2' };
        const url = new URL(await resourceUrl(file, 'file', { inline: true }));
        url.hash = 'page=' + pdfPage;
        if (!tab) location.assign(url.href);
        else if (!tab.closed) tab.location.replace(url.href);
      } catch (error) {
        tab?.close();
        throw error;
      }
    }, root.querySelector('[data-textbook-error]'));
  });
}

function contents(systems, system, query, userId, source) {
  const visibleSystems = systems.filter(({ id }) => textbookSections.some((entry) => entry.systemIds.includes(id)));
  const needle = filterText(query.trim());
  const entries = textbookSections.filter((entry) => (!system || entry.systemIds.includes(system)) &&
    (!needle || filterText(entry.title).includes(needle)));
  const notesBySection = new Map(
    listStudyNotes(userId).filter((entry) => entry.kind === 'textbook').map((entry) => [entry.targetId, entry])
  );
  return '<section class="panel"><h2>Mục lục</h2><form class="filters" method="get">' +
    '<input type="hidden" name="view" value="textbook">' +
    (source ? '<input type="hidden" name="source" value="cloud">' : '') +
    select('Hệ cơ quan', 'bookSystem', option('', 'Tất cả hệ') + options(visibleSystems, system)) +
    field('Tìm bài đọc', 'q', query, 'search', 'placeholder="Ví dụ: tim, thận, Bài 20"') +
    '<button class="primary">Áp dụng</button></form>' +
    (entries.length ? entries.map((entry) => {
      const saved = notesBySection.get(entry.id);
      const tags = (saved?.flagged ? badge('Cần xem trước thi', 'warn') : '') +
        (saved?.note ? badge('Có ghi chú', 'info') : '');
      return '<div class="record"><div><strong>' + esc(entry.title) + '</strong><small>' +
        esc(textbookPages(entry)) + '</small>' + (tags ? '<div class="study-note-inline-tags">' + tags + '</div>' : '') + '</div>' +
        link(page, 'Đọc bài', { source, view: 'textbook', section: entry.id, bookSystem: system, q: query }) + '</div>';
    }).join('') :
      empty('Không tìm thấy bài đọc phù hợp.') + link(page, 'Xem toàn bộ mục lục', { source, view: 'textbook' })) + '</section>';
}
