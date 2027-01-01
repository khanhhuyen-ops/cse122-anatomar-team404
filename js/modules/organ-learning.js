import { publicAnatomy, loadCuratedMediaUrl } from '../services/cloud-atlas-service.js';
import { publishedAtlasLessons } from '../services/cloud-material-service.js';
import { ApiError } from '../services/http-client.js';
import { mountMemory } from './cloud-resources.js';
import { mountCloudOrganStudy } from './cloud-study.js';
import { lessonResources, openLessonMedia, renderLessonMedia } from './lesson-media.js';
import { button, empty, esc, heading, href, link, run } from './role-ui.js';
import { safeUrl } from './role-content.js';
import { textbookLink } from './textbook-pages.js';
import { mountStudentSuggestions, studentSuggestionDialog } from './student-suggestions.js';

const page = 'student-organ-model';
const tabs = {
  theory: 'Lý thuyết', image: 'Minh họa 2D', pdf: 'Tài liệu PDF', model: 'Mô hình 3D',
  video: 'Video / Hoạt ảnh', study: 'Ôn tập', questions: 'Hỏi đáp',
};

export function organFacts(organ, lesson) {
  const location = lesson?.location || organ.location;
  const role = lesson?.function || organ.function;
  const anatomy = lesson?.anatomy || organ.descriptionVi;
  const source = safeUrl(lesson?.sourceUrl);
  return (anatomy ? '<p class="body-copy">' + esc(anatomy) + '</p>' :
    empty('Thông tin cơ quan đang được bổ sung.')) +
    (location || role ? '<dl class="facts">' +
      (location ? '<div><dt>Vị trí</dt><dd>' + esc(location) + '</dd></div>' : '') +
      (role ? '<div><dt>Chức năng</dt><dd>' + esc(role) + '</dd></div>' : '') + '</dl>' : '') +
    (source ? '<a href="' + esc(source) + '" target="_blank" rel="noopener noreferrer">Nguồn lý thuyết ↗</a>' : '');
}

export async function loadOrganLearning(organ, signedIn, lessonId) {
  const published = await publishedAtlasLessons('organ', null, organ.id);
  const lesson = lessonId ? published.lessons.find(({ id }) => id === lessonId) : published.lessons[0];
  if (lessonId && !lesson) return { media: [], unavailable: published.unavailable };
  try {
    const media = await lessonResources(organ.id, lesson?.resources || [], signedIn,
      { versionId: lesson?.versionId, linkedOnly: Boolean(lessonId) });
    return { lesson, media, unavailable: published.unavailable };
  } catch (error) {
    if (error.status === 401) throw error;
    return { lesson, media: [], unavailable: true };
  }
}

export function organMediaCards(media) {
  return media.map((entry, index) => '<article class="panel cloud-resource-card media-card"><h3>' +
    esc(entry.title) + '</h3>' + (entry.description ? '<p>' + esc(entry.description) + '</p>' : '') +
    '<div class="actions">' + button('Xem tài nguyên', 'data-lesson-med="' + index + '"') + '</div></article>').join('');
}

export function bindOrganMediaCards(root, media) {
  root.querySelectorAll('[data-lesson-med]').forEach((control) => {
    control.onclick = () => openLessonMedia(media[Number(control.dataset.lessonMed)], control);
  });
}

export async function mountOrganLearning(root, profile) {
  const query = new URLSearchParams(location.search);
  root.innerHTML = '<p role="status">Đang tải học liệu…</p>';
  const data = await publicAnatomy();
  const organ = data.organs.find(({ id }) => id === query.get('organ'));
  if (!organ) throw new ApiError('Không tìm thấy cơ quan.', { status: 404 });
  const system = data.systems.find(({ id }) => id === query.get('system') &&
    (id === organ.systemId || organ.systemIds?.includes(id))) || data.systems.find(({ id }) => id === organ.systemId);
  const lessonId = query.get('lesson');
  const { lesson, media, unavailable } = await loadOrganLearning(organ, Boolean(profile), lessonId);
  const resourceId = query.get('resource');
  const current = resourceId && media.find((entry) => entry.id === resourceId || entry.resourceId === resourceId);
  const selected = current?.tab || query.get('tab');
  const student = profile?.role === 'student';
  const availableTabs = student ? { ...tabs, requests: 'Yêu cầu của tôi' } : tabs;
  const active = Object.hasOwn(availableTabs, selected) ? selected : 'theory';
  const goBack = query.get('view') === 'atlas' ? 'atlas' : 'svg';
  const route = { system: system?.id, organ: organ.id, view: goBack };
  const related = data.organs.filter(({ parentId }) => parentId === organ.id);
  const entries = current ? [current] : media.filter(({ tab }) => tab === active);
  const image = media.find(({ tab }) => tab === 'image');
  const book = textbookLink(system?.id, organ, data.organs);
  const selection = { systemId: system?.id, organId: organ.id };
  const propose = student
    ? (active === 'requests' ? '' : button('Gửi đề xuất học liệu', 'data-organ-suggestion'))
    : link('visitor-topic-suggestion', 'Gửi đề xuất học liệu', { system: system?.id, organ: organ.id });
  let content;
  if (lessonId && !lesson) {
    content = '<section class="panel">' + empty('Học liệu liên kết hiện không khả dụng.') +
      link(page, 'Xem học liệu của cơ quan', route) + '</section>';
  } else if (resourceId && !current) {
    content = '<section class="panel">' + empty('Tài nguyên hiện không khả dụng.') +
      link(page, 'Về bài học', route) + '</section>';
  } else if (active === 'theory') {
    content = '<div class="grid two"><section class="panel stack"><h2>Tổng quan</h2>' + organFacts(organ, lesson) +
      '</section><section class="panel stack"><h2>' + (image ? 'Minh họa 2D' : 'Cấu trúc liên quan') + '</h2>' +
      (image ? '<div data-theory-image></div>' : related.length ? '<ul>' + related.map((entry) =>
        '<li><a href="' + esc(href(page, { ...route, organ: entry.id })) + '">' + esc(entry.nameVi) + '</a></li>'
      ).join('') + '</ul>' : empty('Chưa có cấu trúc được liên kết.')) + '</section></div>';
  } else if (active === 'study') {
    content = '<section class="panel"><h2>Ôn tập theo hệ</h2><div class="actions">' +
      link('student-flashcards', 'Ôn thẻ ghi nhớ', route) + link('student-memory-quiz', 'Làm trắc nghiệm', route) + '</div></section>';
  } else if (active === 'requests') {
    content = '<section class="panel" data-student-suggestions></section>';
  } else if (active === 'questions') {
    content = '';
  } else {
    content = '<section class="panel stack"><h2>' + esc(tabs[active]) + '</h2>' + (active === 'pdf' ? book : '') +
      (current ? '<div data-selected-media></div>' : entries.length ? '<div class="grid two">' +
        organMediaCards(entries) + '</div>' :
        empty('Chưa có học liệu loại này.') + link(page, 'Đọc lý thuyết', route)) +
      (active === 'model' && organ.id === 'organ.heart' ? button('Xem van động mạch chủ', 'data-uploaded-heart') : '') +
      '</section>';
  }
  root.innerHTML = link('student-system-view', goBack === 'atlas' ? 'Về Atlas 3D' : 'Về hệ cơ quan', route) +
    heading(lesson?.title || organ.nameVi, [system?.nameVi, organ.ta2?.latin || organ.nameEn].filter(Boolean).join(' · ')) +
    '<nav class="segmented" aria-label="Loại học liệu">' + Object.entries(availableTabs).map(([id, label]) =>
      '<a class="button ' + (id === active ? 'selected' : 'secondary') + '" href="' +
      esc(href(page, { ...route, lesson: lesson?.id && lessonId, tab: id })) + '"' + (id === active ? ' aria-current="page"' : '') +
      '>' + esc(label) + '</a>').join('') + '</nav>' +
    (unavailable ? '<p role="status">Chưa tải được bài học đã xuất bản.</p>' : '') + content +
    '<div class="actions">' + (active !== 'pdf' ? book : '') + propose +
      '<button type="button" class="secondary" data-cloud-memory hidden></button></div>' +
    '<div class="stack" data-organ-study></div>';
  bindOrganMediaCards(root, entries);
  if (current) void renderLessonMedia(root.querySelector('[data-selected-media]'), current);
  if (active === 'theory' && image) void renderLessonMedia(root.querySelector('[data-theory-image]'), image);
  root.querySelector('[data-uploaded-heart]')?.addEventListener('click', (event) => {
    const control = event.currentTarget;
    void run(control, async () => openLessonMedia({
      resource_type: 'glb', title: 'Van động mạch chủ', direct: await loadCuratedMediaUrl('asset.heart-part.aortic_valve'),
    }, control));
  });
  if (student) {
    root.querySelector('[data-organ-suggestion]')?.addEventListener('click', () => studentSuggestionDialog(data, selection));
    void mountStudentSuggestions(root.querySelector('[data-student-suggestions]'), profile.id, data, selection);
    void mountMemory(root.querySelector('[data-cloud-memory]'), organ.id);
    mountCloudOrganStudy(root.querySelector('[data-organ-study]'), profile.id, organ.id, { lessonId: lessonId || lesson?.id });
  }
}
