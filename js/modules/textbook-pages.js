import { check } from '../api.js';
import { assignedHref, assignmentBanner, bindAssignmentConfirmation } from './assignment-pages.js';
import { confirmAssignmentItem } from './role-assignments.js';
import { textbook, textbookPages, textbookPracticeQuiz, textbookSection, textbookSectionForOrgan, textbookSections } from './textbook.js';
import { badge, empty, esc, feedback, field, filterText, heading, link, option, options, params, run, select } from './role-ui.js';
import { bindStudyNotePanel, getStudyNote, listStudyNotes, studyNotePanelMarkup } from './student-study-tools.js';

const page = 'student-system-view';

export function textbookLink(system, organ, organs) {
  const section = textbookSectionForOrgan(organ, organs);
  const bookSystem = !section && textbookSections.some((entry) => entry.systemIds.includes(system)) ? system : '';
  return link(page, 'Đọc trong giáo trình', { view: 'textbook', bookSystem, section: section?.id });
}

async function localPdfAvailable() {
  try {
    const response = await fetch(textbook.pdfUrl, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return response.ok && /^(application\/pdf|application\/octet-stream)\b/i.test(response.headers.get('content-type') || '');
  } catch {
    return false;
  }
}

export async function renderTextbook(root, catalog, task, reference, paint, user) {
  const sectionId = params.get('section');
  const section = task ? task.section : textbookSection(sectionId);
  check(!task || task.assigned.type === 'reading' && (!sectionId || section?.id === sectionId),
    404, 'Bài đọc không khớp nhiệm vụ.');
  check(!sectionId || section, 404, 'Không tìm thấy bài trong giáo trình.');
  const system = params.get('bookSystem') || '';
  const query = params.get('q') || '';
  const local = await localPdfAvailable();
  const pdfUrl = local ? textbook.pdfUrl + '#page=' + (section?.pdfFrom || 1) : textbook.sourceUrl;
  const openLabel = local ? section ? 'Mở PDF tại trang ' + section.pdfFrom : 'Mở toàn bộ PDF' : 'Mở bản tham khảo trên Drive';
  const open = '<a class="button primary" data-open-textbook href="' + esc(pdfUrl) +
    '" target="_blank" rel="noopener noreferrer">' + esc(openLabel) + ' ↗</a>';
  const practice = section?.id === '20' && (task ? task.assignment.items.find((entry) => entry.contentId === textbookPracticeQuiz) :
    catalog.quizzes.find((entry) => entry.id === textbookPracticeQuiz));
  const practiceHref = practice && (task ? assignedHref(practice, task.assignment.id) :
    'student-memory-quiz.html?quiz=' + encodeURIComponent(practice.id));
  const credit = '<p class="media-credit">' + esc(textbook.credit) + '</p>';
  const availability = local ? '' : '<p class="notice">Tệp cục bộ chưa khả dụng. Bạn có thể mở bản tham khảo trên Drive' +
    (section ? ' và đến trang PDF ' + section.pdfFrom + '.' : '.') + '</p>';
  const back = task ? '' : link(page, section ? 'Về mục lục giáo trình' : 'Về Atlas', { view: section ? 'textbook' : 'atlas' });
  const noteEntry = section && user?.id ? getStudyNote(user.id, 'textbook', section.id) : null;
  const notePanel = section && user?.id ? studyNotePanelMarkup(noteEntry, section.title) : '';

  root.innerHTML = back + heading(section?.title || 'Giáo trình · ' + textbook.title,
    section ? textbookPages(section) : textbook.pages + ' trang PDF') +
    '<section class="panel">' + credit + availability + '<div class="actions">' + open +
    (practiceHref ? '<a class="button secondary" href="' + esc(practiceHref) + '">Làm trắc nghiệm Bài 20</a>' : '') +
    (user?.id ? '<a class="button secondary" href="student-dashboard.html#exam-notebook">Sổ tay ôn thi</a>' : '') +
    '</div></section>' +
    notePanel +
    (task ? assignmentBanner(task) : section ? '' : contents(catalog.systems, system, query, user?.id));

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
  if (task.assignment.status === 'assigned' && !task.progress.rows.some((row) => row.itemId === task.assigned.id)) {
    openControl.addEventListener('click', () => {
      // Open the new tab using the anchor's browser default; persist the event on this page.
      void run(null, async () => {
        await confirmAssignmentItem(reference, false);
        feedback('Đã ghi nhận mở bài đọc. Khi đọc xong, bấm «Xác nhận đã đọc».');
      });
    });
  }
}

function contents(systems, system, query, userId) {
  const visibleSystems = systems.filter(({ id }) => textbookSections.some((entry) => entry.systemIds.includes(id)));
  const needle = filterText(query.trim());
  const entries = textbookSections.filter((entry) => (!system || entry.systemIds.includes(system)) &&
    (!needle || filterText(entry.title).includes(needle)));
  const notesBySection = new Map(
    listStudyNotes(userId).filter((entry) => entry.kind === 'textbook').map((entry) => [entry.targetId, entry])
  );
  return '<section class="panel"><h2>Mục lục</h2><form class="filters" method="get">' +
    '<input type="hidden" name="view" value="textbook">' +
    select('Hệ cơ quan', 'bookSystem', option('', 'Tất cả hệ') + options(visibleSystems, system)) +
    field('Tìm bài đọc', 'q', query, 'search', 'placeholder="Ví dụ: tim, thận, Bài 20"') +
    '<button class="primary">Áp dụng</button></form>' +
    (entries.length ? entries.map((entry) => {
      const saved = notesBySection.get(entry.id);
      const tags = (saved?.flagged ? badge('Cần xem trước thi', 'warn') : '') +
        (saved?.note ? badge('Có ghi chú', 'info') : '');
      return '<div class="record"><div><strong>' + esc(entry.title) + '</strong><small>' +
        esc(textbookPages(entry)) + '</small>' + (tags ? '<div class="study-note-inline-tags">' + tags + '</div>' : '') + '</div>' +
        link(page, 'Đọc bài', { view: 'textbook', section: entry.id }) + '</div>';
    }).join('') :
      empty('Không tìm thấy bài đọc phù hợp.') + link(page, 'Xem toàn bộ mục lục', { view: 'textbook' })) + '</section>';
}
