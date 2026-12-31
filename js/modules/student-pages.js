
import * as ui from './role-ui.js';
import { bodySystemIcon } from './icons.js';
import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { isModelResource, modelOverview, modelViewer } from './organ-model-media.js';
import { bindLessonVideos, isLessonVideo, lessonVideo, resourceCredit } from './lesson-video.js';
import { belongs, getOrgan3DPartLabel, getQuiz3DModel, mediaTypes, proposalLabels, safeUrl, stateLabels, studentCatalog, submitSuggestion } from './role-content.js';
import { joinClass, markOrgan, openQuiz, openReview, quizResult, rateCard, studentDashboard, studentQuestionPool, submitQuiz, updateQuiz } from './role-learning.js';
import { check } from '../api.js';
import { askLessonQuestion, studentLessonQuestions } from './lesson-questions.js';
import { renderTextbook, textbookLink } from './textbook-pages.js';
import { isRestrictedTextbookUrl } from './textbook.js';
import { assignmentMaterial, studentAssignments } from './role-assignments.js';
import { assignmentBanner, assignmentReference, bindAssignmentConfirmation, studentAssignmentDetail,
  studentAssignmentLink, studentAssignmentRows } from './assignment-pages.js';
import { bindExamNotebookSection, bindStudyNotePanel, createMockExam, formatCountdown, formatDuration,
  getMockExam, getStudyNote, listMockExams, openOrganCompareDialog, renderExamNotebookSection, studyNotePanelMarkup,
  submitMockExam, updateMockExam } from './student-study-tools.js';

const { esc, href, link, button, badge, heading, empty, field, select, option, options, textarea,
  params, value, dialog, feedback, run, formError, statusColor, filterText, date, progressLine } = ui;
const viewPage = 'student-system-view';
const organPage = 'student-organ-model';
const quizPage = 'student-memory-quiz';
const flashPage = 'student-flashcards';
const resultPage = 'student-quiz-result';
const systemTheme = { circulatory: 'rose', respiratory: 'blue', skeletal: 'mint', nervous: 'violet', digestive: 'sand' };
const small = (label) => '<small>' + esc(label) + '</small>';
const article = (title, inner, style = '') => '<section class="panel ' + style + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
const systemName = (data, system) => data.systems.find((entry) => entry.id === system)?.nameVi || '';
const systemLink = (system, label = 'Xem hệ cơ quan', organ) => link(viewPage, label, { system, organ, view: 'svg' });
const organLink = (lesson, system, label = 'Mở học liệu', extra = {}) =>
  link(organPage, label, { system, organ: lesson.organId, ...extra }, 'primary');
const status = (key) => badge(key === 'pending' ? 'Đang chờ' : stateLabels[key] || key, statusColor(key));

function requestDialog(data, systemId, organId, defaultKind, refresh) {
  const modal = dialog('Gửi đề xuất học liệu',
    select('Hệ cơ quan', 'system', options(data.systems, systemId)) +
    select('Cơ quan', 'organ', option('', 'Đề xuất sơ đồ cho hệ') +
      options(data.organs.filter((entry) => belongs(entry, systemId)), organId)) +
    select('Loại học liệu', 'kind', ['theory', 'image', 'model', 'pdf', 'video', 'animation', 'svg']
      .map((key) => option(key, mediaTypes[key], defaultKind)).join('')) +
    textarea('Học liệu bạn đang cần', 'note', '', 'required rows="4" maxlength="1000"'),
  async (form) => {
    const result = await submitSuggestion({
      systemId: value(form, 'system'), organId: value(form, 'organ'), kind: value(form, 'kind'), note: value(form, 'note')
    });
    return async () => {
      if (refresh) await refresh();
      feedback(result.duplicate ? 'Đề xuất này đang được xử lý.' : 'Đã gửi đề xuất học liệu.');
    };
  }, 'Gửi đề xuất');
  modal.querySelector('[name=system]').onchange = (event) => {
    modal.querySelector('[name=organ]').innerHTML = option('', 'Đề xuất sơ đồ cho hệ') +
      options(data.organs.filter((entry) => belongs(entry, event.target.value)));
  };
  modal.querySelector('[name=organ]').onchange = (event) => {
    if (!event.target.value) modal.querySelector('[name=kind]').value = 'svg';
  };
}

function requestList(data) {
  return data.suggestions.map((entry) => {
    const lesson = data.lessons.find((item) => item.id === entry.targetContentId &&
      (entry.kind === 'theory' || !entry.kind || item.resources.some((resource) => resource.kind === entry.kind)));
    const visual = data.visuals.find((item) => item.id === entry.targetContentId);
    const matching = entry.status === 'fulfilled' && (lesson || visual);
    return '<div class="record"><div><strong>' + esc(entry.requestedName) + '</strong>' +
      small(mediaTypes[entry.kind] || 'Học liệu') + (entry.responseVi ? '<p>' + esc(entry.responseVi) + '</p>' : '') + '</div>' +
      badge(proposalLabels[entry.stage || entry.status], statusColor(entry.status)) +
      (matching ? (lesson ? organLink(lesson, entry.systemId, 'Mở học liệu', { tab: entry.kind }) : systemLink(entry.systemId)) :
        entry.status === 'fulfilled' ? small('Học liệu hiện không khả dụng') : '') + '</div>';
  }).join('') || empty('Bạn chưa gửi đề xuất.');
}

function classMaterials(data, classId) {
  const assigned = (entry) => entry?.visibility === 'class' && entry.classIds.includes(classId);
  const withResources = data.lessons.flatMap((lesson) => {
    if (assigned(lesson)) return [{ label: lesson.title, view: organLink(lesson, lesson.systemId), type: 'Bài cơ quan' }];
    return (Array.isArray(lesson.resources) ? lesson.resources : []).filter(assigned).map((item) => ({
      label: item.title, view: organLink(lesson, lesson.systemId, 'Mở tài nguyên', { resource: item.id }), type: mediaTypes[item.kind]
    }));
  });
  return [...withResources, ...data.visuals.filter((entry) => assigned(entry) || assigned(entry.atlasScope)).map((entry) => ({
    label: entry.title, view: systemLink(entry.systemId), type: 'Sơ đồ SVG'
  })), ...data.quizzes.filter(assigned).map((entry) => ({
    label: entry.title, view: link(quizPage, 'Làm trắc nghiệm', { quiz: entry.id, system: entry.systemId }), type: 'Trắc nghiệm'
  })), ...data.groups.filter(assigned).map((entry) => ({
    label: entry.title, view: link(flashPage, 'Ôn thẻ', { group: entry.id, system: entry.systemId }), type: 'Thẻ ghi nhớ'
  }))];
}

function questionHistory(entries) {
  return entries.length ? entries.map((entry) => '<article class="preview-item" id="question-' + esc(entry.id) +
    '"><h3>' + esc(entry.title) + '</h3>' + small([entry.className, 'Bản ' + (entry.versionNumber || '—'), date(entry.createdAt)].join(' · ')) +
    '<p class="body-copy">' + esc(entry.text) + '</p>' + (entry.answeredAt ?
      '<p class="body-copy"><strong>Giảng viên trả lời</strong><br>' + esc(entry.answer) + '</p>' +
      (entry.related ? organLink(entry.related, entry.related.systemId, 'Mở học liệu được gợi ý') : '') :
      badge('Chờ giảng viên trả lời', 'warn')) + '</article>').join('') : empty('Bạn chưa gửi câu hỏi nào.');
}

function classFaqList(entries, showClassName, hasOpenClass) {
  if (!entries.length) {
    return empty(hasOpenClass
      ? 'Chưa có câu hỏi thường gặp cho bài cơ quan này.'
      : 'Tham gia một lớp đang mở để xem câu hỏi thường gặp của lớp.');
  }
  return entries.map((entry) => {
    const meta = [showClassName ? entry.className : '', date(entry.faqPinnedAt || entry.answeredAt)].filter(Boolean).join(' · ');
    return '<article class="preview-item faq-item" id="faq-' + esc(entry.id) + '">' +
      '<div class="faq-header">' + badge('FAQ của lớp', 'info') + (meta ? small(meta) : '') + '</div>' +
      '<p class="body-copy faq-question"><strong>Câu hỏi:</strong> ' + esc(entry.text) + '</p>' +
      '<p class="body-copy faq-answer"><strong>Giảng viên trả lời:</strong><br>' + esc(entry.answer) + '</p>' +
      (entry.related ? '<div class="actions">' + organLink(entry.related, entry.related.systemId, 'Mở học liệu được gợi ý: ' + entry.related.title) + '</div>' : '') +
      '</article>';
  }).join('');
}

async function dashboard(root, user, paint) {
  let personal;
  let data;
  let assigned;
  let discussion;
  let loadWarning = '';
  try {
    [personal, data, assigned, discussion] = await Promise.all([
      studentDashboard(), studentCatalog(), studentAssignments(), studentLessonQuestions()
    ]);
  } catch (error) {
    if ([401, 403].includes(error?.status)) throw error;
    loadWarning = '<p class="form-message" role="status">Một phần dữ liệu chưa tải được. Bạn vẫn có thể mở danh mục học liệu hoặc thử tải lại trang.</p>';
    personal = {
      classes: [], openQuizzes: [], openReviews: [], dueReviews: [], memorized: [],
      attempts: [], reviews: [], aggregate: { total: 0, known: 0 }, systems: []
    };
    data = { systems: [], organs: [], lessons: [], visuals: [], quizzes: [], groups: [], suggestions: [] };
    assigned = [];
    discussion = { questions: [] };
  }
  personal = {
    ...personal,
    classes: Array.isArray(personal?.classes) ? personal.classes : [],
    openQuizzes: Array.isArray(personal?.openQuizzes) ? personal.openQuizzes : [],
    openReviews: Array.isArray(personal?.openReviews) ? personal.openReviews : [],
    memorized: Array.isArray(personal?.memorized) ? personal.memorized : [],
    attempts: Array.isArray(personal?.attempts) ? personal.attempts : [],
    reviews: Array.isArray(personal?.reviews) ? personal.reviews : [],
    systems: Array.isArray(personal?.systems) ? personal.systems : [],
    dueReviews: Array.isArray(personal?.dueReviews) ? personal.dueReviews : [],
  };
  data = {
    ...data,
    systems: Array.isArray(data?.systems) ? data.systems : [],
    organs: Array.isArray(data?.organs) ? data.organs : [],
    lessons: Array.isArray(data?.lessons) ? data.lessons : [],
    visuals: Array.isArray(data?.visuals) ? data.visuals : [],
    quizzes: Array.isArray(data?.quizzes) ? data.quizzes : [],
    groups: Array.isArray(data?.groups) ? data.groups : [],
    suggestions: Array.isArray(data?.suggestions) ? data.suggestions : [],
  };
  assigned = Array.isArray(assigned) ? assigned : [];
  discussion = { ...discussion, questions: Array.isArray(discussion?.questions) ? discussion.questions : [] };
  if (params.has('assignment')) {
    const entry = assigned.find((row) => row.id === params.get('assignment'));
    check(entry, 404, 'Không tìm thấy nhiệm vụ của lớp bạn tham gia.');
    studentAssignmentDetail(root, entry);
    return;
  }
  const chosenClass = params.get('class');
  const group = personal.classes.find((entry) => entry.id === chosenClass);
  check(!chosenClass || group, 404, 'Không tìm thấy lớp bạn đã tham gia.');
  if (group) {
    const materials = group.status === 'open' ? classMaterials(data, group.id) : [];
    root.innerHTML = link('student-dashboard', 'Về tổng quan') +
      heading(group.name, 'Giảng viên · ' + group.teacher,
        badge(group.status === 'open' ? 'Đang mở' : 'Đã lưu trữ', group.status === 'open' ? 'good' : 'info')) +
      article('Học liệu của lớp', materials.map((entry) => '<div class="record"><div><strong>' + esc(entry.label) + '</strong>' +
        small(entry.type) + '</div>' + entry.view + '</div>').join('') || empty('Chưa có học liệu được cấp qua lớp này.')) +
      article('Nhiệm vụ được giao', studentAssignmentRows(assigned.filter((entry) => entry.classId === group.id))) +
      '<div class="actions">' + link(viewPage, 'Khám phá học liệu công khai') + '</div>';
    return;
  }
  const ongoing = personal.openQuizzes[0] || personal.openReviews[0];
  const continuing = data.lessons.find((item) => !personal.memorized.includes(item.organId)) || data.lessons[0];
  const learnNext = ongoing ? '<h3 class="literary">' + esc(ongoing.title) + '</h3>' + small(systemName(data, ongoing.systemId)) +
    link(ongoing.quizId ? quizPage : flashPage, 'Tiếp tục ôn tập →', { quiz: ongoing.quizId, group: ongoing.groupId, focus: ongoing.focus, system: ongoing.systemId }, 'primary') :
    continuing ? '<h3 class="literary">' + esc(systemName(data, continuing.systemId)) + '</h3>' + small(continuing.title) +
      organLink(continuing, continuing.systemId, 'Tiếp tục học →') : empty('Chọn một hệ trong danh mục để bắt đầu.');
  const acted = personal.attempts[0];
  const recent = acted ? '<strong>' + esc(acted.title) + '</strong>' + small(acted.correct + '/' + acted.total + ' câu đúng') +
    link(resultPage, 'Xem kết quả', { attempt: acted.id }) : empty('Chưa có lượt làm.');
  const orderedSystems = [...personal.systems].sort((left, right) =>
    (data.systems.find((system) => system.id === left.id)?.order || 0) -
    (data.systems.find((system) => system.id === right.id)?.order || 0));
  const systemCards = personal.systems.filter((entry) => entry?.id).map((entry) =>
    '<article class="panel system-card"><h3 class="system-label ' + (systemTheme[entry.id] || '') + '">' +
    bodySystemIcon(entry.id) + esc(entry.nameVi) + '</h3><p class="card-metadata">' + Number(entry.known || 0) + '/' +
    Number(entry.total || 0) + ' cơ quan đã thuộc</p>' + systemLink(entry.id, 'Tiếp tục →') + '</article>').join('');
  const progressRows = orderedSystems.map((entry) => progressLine(entry, systemTheme[entry.id])).join('');
  root.innerHTML = heading('Bảng điều khiển', 'Theo dõi mức ghi nhớ và tiếp tục ôn theo hệ cơ quan.',
    '<div class="actions">' + link(viewPage, 'Giáo trình', { view: 'textbook' }, 'secondary', 'book-open') +
    '<a class="button secondary" href="#exam-notebook">Sổ tay ôn thi</a>' +
    '</div>' + loadWarning +
    '<div class="join-summary"><div><a href="#my-classes"><strong>Lớp của tôi</strong></a>' + small(personal.classes.length + ' lớp đã tham gia') + '</div>' +
    button('Tham gia lớp', 'data-join', 'primary') + '</div>') +
    article('Nhiệm vụ được giao', studentAssignmentRows(assigned)) +
    renderExamNotebookSection(user.id, data.systems) +
    article('Thẻ đến hạn ôn', personal.dueReviews.length ? personal.dueReviews.map((group) =>
      '<div class="record"><div><strong>' + esc(group.title) + '</strong>' + small(systemName(data, group.systemId) + ' · ' + group.count + ' thẻ') + '</div>' +
      link(flashPage, 'Ôn thẻ đến hạn', { group: group.id, system: group.systemId, focus: 'due' }) + '</div>').join('') :
      empty('Chưa có thẻ đến hạn. Thẻ cần ôn lại đến hạn sau 1 ngày, thẻ đã thuộc sau 3 ngày.')) +
    '<div class="dashboard-grid">' + article('Tiến độ theo hệ', small('Số cơ quan đã thuộc trên tổng số cơ quan trong từng hệ.') +
    (progressRows || empty('Chưa có hệ cơ quan công khai.'))) +
    '<div class="stack">' + article('Học tiếp', learnNext, 'continue') + article('Lần ôn gần nhất', recent) + '</div></div>' +
    '<section><div class="section-heading"><h2>Học liệu theo hệ</h2>' + link(viewPage, 'Xem tất cả →') + '</div><div class="grid three">' +
    (systemCards || empty('Chưa có hệ cơ quan công khai.')) + '</div></section>' +
    '<div class="grid two"><section class="panel" id="my-classes"><h2>Lớp của tôi</h2>' + (personal.classes.map((entry) =>
      '<div class="record"><div><strong>' + esc(entry.name) + '</strong>' + small(entry.teacher) + '</div>' +
      link('student-dashboard', 'Học liệu của lớp', { class: entry.id }) + '</div>').join('') ||
      empty('Tham gia lớp bằng mã do giảng viên cung cấp.')) + '</section>' +
    article('Lịch sử học tập', '<details open><summary>Trắc nghiệm</summary>' + (personal.attempts.map((entry) =>
      '<div class="record"><div><strong>' + esc(entry.title) + '</strong>' +
      small(entry.correct + '/' + entry.total + ' câu đúng · ' + date(entry.submittedAt)) + '</div>' +
      link(resultPage, 'Chi tiết', { attempt: entry.id }) + '</div>').join('') || empty('Chưa có lượt làm.')) +
      '</details><details><summary>Thẻ ghi nhớ</summary>' + (personal.reviews.map((entry) =>
        '<div class="record"><div><strong>' + esc(entry.title) + '</strong>' +
        small(entry.known + '/' + entry.total + ' đã thuộc · ' + date(entry.updatedAt)) + '</div></div>').join('') ||
      empty('Chưa có lượt ôn.')) + '</details>' +
      '<details><summary>Thi thử tổng hợp (tách biệt điểm lớp)</summary>' +
      (listMockExams(user.id).filter((entry) => entry.status === 'submitted').map((entry) =>
        '<div class="record"><div><strong>' + esc(entry.title) + '</strong>' +
        small((entry.result?.correct || 0) + '/' + (entry.result?.total || entry.questions.length) + ' câu đúng · ' +
          date(entry.submittedAt) + (entry.autoSubmitted ? ' · Hết giờ tự nộp' : '')) + '</div>' +
        link(resultPage, 'Chi tiết', { mock: entry.id }) + '</div>').join('') ||
      empty('Chưa có lượt thi thử. Bạn có thể tạo đề tại trang Trắc nghiệm.')) + '</details>') + '</div>' +
    '<section class="panel" id="requests"><div class="section-heading"><h2>Yêu cầu của tôi</h2>' +
    button('Gửi đề xuất', 'data-request') + '</div>' + requestList(data) + '</section>' +
    article('Hỏi đáp bài cơ quan', questionHistory(discussion.questions));
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
  bindExamNotebookSection(root, user.id, data.systems);
  root.querySelector('[data-join]').onclick = () => dialog('Tham gia lớp',
    '<p>Nhập mã do giảng viên cung cấp. Giảng viên của lớp có thể xem tóm tắt học tập của bạn.</p>' +
    field('Mã tham gia', 'code', '', 'text', 'required autocomplete="off" spellcheck="false" placeholder="GP-C1-7K4Q"'),
  async (form) => {
    const result = await joinClass(value(form, 'code'));
    return async () => {
      await paint();
      feedback(result.alreadyJoined ? 'Bạn đã tham gia lớp này.' : 'Đã tham gia lớp ' + result.name + '.');
    };
  }, 'Tham gia lớp');
  root.querySelector('[data-request]').onclick = () => requestDialog(data, 'circulatory', 'organ.heart', 'theory', paint);
}

function detailCard(data, system, organ) {
  if (!organ) return article('Thông tin cấu trúc', empty('Chọn một cơ quan trên sơ đồ hoặc trong danh mục.'));
  const lesson = data.lessons.find((entry) => entry.organId === organ.id);
  const description = lesson?.descriptionVi || lesson?.anatomy || organ.descriptionVi || 'Thông tin cơ quan đang được bổ sung.';
  return '<section class="panel structure-card"><small class="with-icon">' + bodySystemIcon(system) +
    esc(systemName(data, system)) + '</small><h2 class="literary">' +
    esc(organ.nameVi) + '</h2>' +
    '<p class="body-copy">' + esc(description) + '</p>' +
    (lesson ? '<dl class="facts"><div><dt>Vị trí</dt><dd>' + esc(lesson.location) + '</dd></div><div><dt>Chức năng</dt><dd>' +
      esc(lesson.function) + '</dd></div></dl>' : '') +
    '<div class="actions">' + (lesson ? organLink(lesson, system, 'Mở bài học chi tiết') +
      (lesson.resources.some((entry) => entry.kind === 'model') ? organLink(lesson, system, 'Xem mô hình 3D', { tab: 'model' }) : '') :
      button('Gửi đề xuất học liệu', 'data-request', 'primary')) +
      (lesson?.resources.some(isLessonVideo) ? link(organPage, 'Xem hoạt ảnh', { system, organ: organ.id, tab: 'video' }, 'secondary', 'play') : '') +
      button('So sánh cơ quan này', 'data-compare-organ="' + esc(organ.id) + '"') +
      textbookLink(system, organ, data.organs) + '</div></section>';
}

function svgAnnotations(visual, system, selected) {
  return '<div class="organ-links">' + visual.annotations.map(({ organId, labelVi }) =>
    '<a href="' + esc(href(viewPage, { system, organ: organId, view: 'svg' })) + '"' +
    (selected === organId ? ' aria-current="true"' : '') + '>' + esc(labelVi) + '</a>').join('') + '</div>';
}

function systemTabs(mode, system, organ) {
  return '<nav class="segmented" aria-label="Chế độ xem">' +
    [['atlas', 'Atlas 3D'], ['svg', 'Sơ đồ SVG'], ['textbook', 'Giáo trình']].map(([view, label]) =>
      '<a class="button ' + (view === mode ? 'selected' : 'secondary') + '"' +
      (view === mode ? ' aria-current="page"' : '') + ' href="' + esc(href(viewPage,
        view === 'textbook' ? { view } : { view, system, organ })) + '">' +
      label + '</a>').join('') + '</nav>';
}

async function atlas(root, system, organ) {
  root.innerHTML = heading('Atlas 3D toàn thân', 'Xoay cơ thể và chọn bộ phận để quan sát vị trí.',
    '<div class="actions">' + systemTabs('atlas', system, organ) + button('So sánh 2 cơ quan', 'data-open-compare') + '</div>', 'literary') +
    '<div class="atlas" data-student-atlas><div class="viewer viewer-stage">' +
    '<p role="status">Đang tải mô hình…</p></div></div>';
  root.querySelector('[data-open-compare]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
    const data = await studentCatalog();
    openOrganCompareDialog(data, organ || '');
  }));
  const atlasRoot = root.querySelector('[data-student-atlas]');
  try {
    const { mountAtlas } = await import('./role-viewer.js');
    if (atlasRoot.isConnected) mountAtlas(atlasRoot);
  } catch {
    atlasRoot.innerHTML = '<div class="viewer viewer-stage"><p role="status">Không mở được Atlas 3D. Bạn có thể mở Sơ đồ SVG.</p></div>';
  }
}

async function systems(root, user, paint) {
  const reference = assignmentReference();
  const task = reference && await assignmentMaterial(reference);
  const system = params.get('system') || 'circulatory';
  const selectedId = params.get('organ');
  if (task?.assigned.type === 'reading' || !task && params.get('view') === 'textbook') {
    const data = await studentCatalog();
    return renderTextbook(root, data, { task, reference, paint, user });
  }
  const mode = task ? 'svg' : params.get('view') || (params.has('system') ? 'svg' : 'atlas');
  if (mode === 'atlas') {
    await atlas(root, system, selectedId);
    return;
  }
  const data = await studentCatalog();
  const selected = data.organs.find((entry) => entry.id === selectedId && belongs(entry, system));
  check(data.systems.some((entry) => entry.id === system) && (!selectedId || selected), 404, 'Không tìm thấy hệ hoặc cơ quan.');
  check(!task || task.assigned.type === 'visual' && task.assigned.systemId === system, 404, 'Sơ đồ không khớp nhiệm vụ.');
  const visual = task ? task.material : data.visuals.find((entry) => entry.systemId === system);
  root.innerHTML = heading('Sơ đồ hệ cơ quan', 'Bật các hệ cần quan sát và chọn cơ quan để mở học liệu.',
    '<div class="actions">' + systemTabs('svg', system, selectedId) + button('So sánh 2 cơ quan', 'data-open-compare') + '</div>', 'literary') + (task ? assignmentBanner(task) : '') +
    '<div class="atlas-grid"><div class="stack">' +
    article('Sơ đồ toàn thân', bodyAtlasMarkup()) +
    detailCard(data, system, selected) +
    (visual ? '<details class="panel"><summary>' + esc(visual.title) + '</summary>' + svgAnnotations(visual, system, selectedId) + '</details>' :
      '<div>' + button('Đề xuất sơ đồ cho hệ', 'data-svg-request') + '</div>') + '</div>' +
    '<section class="panel anatomy-tree"><h2>Cấu trúc giải phẫu</h2>' +
    field('Tìm cơ quan', 'search', '', 'search', 'placeholder="Tìm cấu trúc, ví dụ: tim…"') +
    select('Lọc danh mục theo hệ', 'system', options(data.systems, system)) +
    '<div data-organ-list></div></section></div>';
  const search = root.querySelector('[name=search]');
  const list = root.querySelector('[data-organ-list]');
  function renderRows() {
    const needle = filterText(search.value);
    const rows = data.organs.filter((entry) => belongs(entry, system) &&
      (!needle || filterText(entry.nameVi + ' ' + (entry.ta2?.latin || '')).includes(needle)));
    const anchors = rows.map((entry) => {
      const hasLesson = data.lessons.some((lesson) => lesson.organId === entry.id);
      return '<a href="' + esc(href(viewPage, { system, organ: entry.id, view: 'svg' })) + '"' +
        (entry.id === selectedId ? ' aria-current="true"' : '') + '>' + esc(entry.nameVi) +
        small(hasLesson ? 'Có bài học chi tiết' : 'Chưa có bài') + '</a>';
    }).join('');
    list.innerHTML = '<div class="organ-links">' + (anchors || empty('Không có cấu trúc khớp tìm kiếm.')) + '</div>';
  }
  search.oninput = renderRows;
  renderRows();
  root.querySelector('[data-open-compare]')?.addEventListener('click', () => openOrganCompareDialog(data, selected?.id || ''));
  root.querySelector('[data-compare-organ]')?.addEventListener('click', (event) =>
    openOrganCompareDialog(data, event.currentTarget.dataset.compareOrgan || ''));
  if (selected) root.querySelector('[data-request]')?.addEventListener('click', () =>
    requestDialog(data, system, selected.id, 'theory', paint));
  root.querySelector('[data-svg-request]')?.addEventListener('click', () => requestDialog(data, system, '', 'svg', paint));
  root.querySelector('[name=system]')?.addEventListener('change', (event) => {
    location.assign(href(viewPage, { system: event.target.value, view: 'svg' }));
  });
  await mountBodyAtlas(root.querySelector('[data-svg-atlas]'), data, system, selectedId,
    (system, organ) => href(viewPage, { system, organ, view: 'svg' }));
  if (task) bindAssignmentConfirmation(root, reference, paint);
}

function studyReference(reference) {
  if (!reference?.label) return '';
  const url = safeUrl(reference.url);
  if (!url || isRestrictedTextbookUrl(url)) return '<p class="media-credit">' + esc(reference.label) + '</p>';
  return '<p class="media-credit"><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
    esc(reference.label) + ' ↗</a></p>';
}

function mediaCard(entry) {
  const url = esc(entry.url);
  let body;
  if (entry.kind === 'image' || entry.kind === 'svg') {
    body = '<img class="lesson-image" src="' + url + '" alt="' + esc(entry.altText) + '"><p data-media-error hidden>Không tải được ảnh.</p>';
  } else if (isModelResource(entry)) {
    body = modelViewer('data-load-model="' + esc(entry.id) + '"') + modelOverview(entry);
  } else if (isLessonVideo(entry)) {
    body = lessonVideo(entry);
  } else {
    body = '<p>' + esc(entry.altText) + '</p><a class="button secondary" href="' + url +
      '" target="_blank" rel="noopener noreferrer">Mở ' + esc(mediaTypes[entry.kind]) + ' ↗</a>';
  }
  return '<section class="panel media-card"><h2>' + esc(entry.title) + '</h2>' + body + resourceCredit(entry) + '</section>';
}

async function organ(root, user, paint) {
  const [data, personal] = await Promise.all([studentCatalog(), studentDashboard()]);
  const reference = assignmentReference();
  const task = reference && await assignmentMaterial(reference);
  const id = params.get('organ');
  check(!task || task.assigned.type === 'organ' && task.assigned.organId === id, 404, 'Bài cơ quan không khớp nhiệm vụ.');
  const lesson = task ? task.material : data.lessons.find((entry) => entry.organId === id);
  check(lesson, 404, 'Bài cơ quan chưa xuất bản hoặc hiện không khả dụng.');
  const discussion = await studentLessonQuestions(id, reference);
  const catalogOrgan = data.organs.find((entry) => entry.id === id);
  const system = params.get('system') || lesson.systemId;
  check(belongs(catalogOrgan, system), 404, 'Cơ quan không thuộc hệ đã chọn.');

  const resourceId = task ? task.assigned.resourceId : params.get('resource');
  const lessonResources = Array.isArray(lesson.resources) ? lesson.resources : [];
  const resource = lessonResources.find((entry) => entry?.id === resourceId);
  check(!resourceId || resource, 404, 'Tài nguyên hiện không khả dụng.');
  const active = resource?.kind || (task ? 'theory' : params.get('tab')) || 'theory';
  const backView = params.get('view') === 'atlas' ? 'atlas' : 'svg';
  const tabs = [['theory', 'Lý thuyết'], ['image', 'Minh họa 2D'], ['pdf', 'Tài liệu PDF'], ['model', 'Mô hình 3D'],
    ['video', 'Video / Hoạt ảnh'], ['study', 'Ôn tập'], ['questions', 'Hỏi đáp'], ['requests', 'Yêu cầu của tôi']];
  const activeTab = active === 'animation' ? 'video' : active === 'svg' ? 'image' : active;
  const assets = resource ? [resource] : lessonResources.filter((entry) =>
    entry?.kind === activeTab || activeTab === 'video' && entry?.kind === 'animation' || activeTab === 'image' && entry?.kind === 'svg');
  const common = { system, organ: id, view: backView };
  const memorized = personal.memorized.includes(id);
  const openClassCount = personal.classes.filter((entry) => entry.status === 'open').length;
  const showClassName = openClassCount > 1;
  const classFaqs = discussion.faqs || [];
  let content;
  if (activeTab === 'theory') {
    const structures = data.organs.filter((entry) => entry.parentId === id);
    const lessonResources = Array.isArray(lesson.resources) ? lesson.resources : [];
    const lessonImage = lessonResources.find((entry) => entry?.kind === 'image');
    content = '<div class="grid two">' + article('Tổng quan', '<dl class="facts"><div><dt>Vị trí</dt><dd>' + esc(lesson.location) +
      '</dd></div><div><dt>Chức năng</dt><dd>' + esc(lesson.function) + '</dd></div></dl><h3>Cấu tạo</h3><p class="body-copy">' +
      esc(lesson.anatomy || lesson.descriptionVi || catalogOrgan.descriptionVi) + '</p>' +
      (lesson.sourceUrl ? '<a href="' + esc(lesson.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Nguồn lý thuyết ↗</a>' : ''),
    'reading') + (lessonImage ?
      mediaCard(lessonImage) :
      article('Cấu trúc liên quan', structures.length ? '<ul>' + structures.map((entry) =>
        '<li>' + esc(entry.nameVi) + '</li>').join('') + '</ul>' : empty('Chưa có cấu trúc được liên kết.'))) + '</div>';
  } else if (activeTab === 'study') {
    content = article('Ôn tập theo hệ', '<div class="actions">' +
      link(flashPage, 'Ôn thẻ ghi nhớ', { system, organ: id }) + link(quizPage, 'Làm trắc nghiệm', { system, organ: id }, 'primary') + '</div>');
  } else if (activeTab === 'questions') {
    content = '<div class="stack">' +
      article('Câu hỏi thường gặp của lớp', classFaqList(classFaqs, showClassName, openClassCount > 0), 'faq-panel') +
      article('Hỏi đáp bài cơ quan', questionHistory(discussion.questions)) + '</div>';
  } else if (activeTab === 'requests') {
    content = article('Yêu cầu của tôi', requestList({ ...data, suggestions: data.suggestions.filter((entry) => entry.organId === id) }));
  } else {
    content = assets.length ? '<div class="grid ' + (assets.length > 1 ? 'two' : '') + '">' + assets.map(mediaCard).join('') + '</div>' :
      article('Học liệu', empty('Chưa có ' + (mediaTypes[activeTab] || 'tài nguyên') + ' khả dụng. Bạn vẫn có thể đọc lý thuyết.') +
        link(organPage, 'Đọc lý thuyết', common));
  }
  const inlineFaqs = activeTab !== 'questions' && (activeTab === 'theory' || task) && classFaqs.length
    ? article('Câu hỏi thường gặp của lớp', classFaqList(classFaqs, showClassName, openClassCount > 0), 'faq-panel')
    : '';
  const noteEntry = getStudyNote(user.id, 'organ', id);
  const notePanel = studyNotePanelMarkup(noteEntry, lesson.title);
  root.innerHTML = link(viewPage, backView === 'atlas' ? 'Về Atlas 3D' : 'Về hệ cơ quan', { system, organ: id, view: backView }) +
    heading(lesson.title, [systemName(data, system), lesson.scientificName || catalogOrgan.ta2?.latin].filter(Boolean).join(' · '), '',
      'literary') + (task ? assignmentBanner(task) : '<nav class="segmented" aria-label="Loại học liệu">' + tabs.map(([key, label]) =>
      link(organPage, label, { ...common, tab: key }, activeTab === key ? 'selected' : 'secondary', key === 'video' ? 'play' : undefined)).join('') + '</nav>') +
    (!task && activeTab === 'pdf' ? article('Giáo trình Giải phẫu người', textbookLink(system, catalogOrgan, data.organs)) : '') +
    content + notePanel + inlineFaqs + '<div class="actions">' +
    link(organPage, 'Tài nguyên trên Cloud', { source: 'cloud', organ: id, system }) + (discussion.classes.length ?
      button('Hỏi giảng viên', 'data-ask-lesson') : (activeTab === 'questions' || task ?
        small('Tham gia một lớp đang mở để đặt câu hỏi cho giảng viên.') : '')) + '</div>' +
    (task ? '' : '<div class="actions">' + button(memorized ? 'Bỏ dấu đã thuộc' : 'Đánh dấu đã thuộc', 'data-mark aria-pressed="' +
      memorized + '"', 'primary') + button('Gửi đề xuất học liệu', 'data-request') + '</div>');
  bindStudyNotePanel(root, user.id, {
    kind: 'organ',
    targetId: id,
    systemId: system,
    systemIds: Array.isArray(catalogOrgan?.systemIds) && catalogOrgan.systemIds.length ? catalogOrgan.systemIds : [system],
    title: lesson.title
  });
  root.querySelector('[data-mark]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
    const control = event.currentTarget;
    const active = control.getAttribute('aria-pressed') !== 'true';
    await markOrgan(id, active);
    control.setAttribute('aria-pressed', String(active));
    control.textContent = active ? 'Bỏ dấu đã thuộc' : 'Đánh dấu đã thuộc';
    feedback(active ? 'Đã đánh dấu cơ quan đã thuộc.' : 'Đã bỏ dấu đã thuộc.');
  }));
  root.querySelector('nav.segmented .selected')?.setAttribute('aria-current', 'page');
  root.querySelector('[data-request]')?.addEventListener('click', () =>
    requestDialog(data, system, id, Object.hasOwn(mediaTypes, activeTab) ? activeTab : 'theory', paint));
  root.querySelector('[data-ask-lesson]')?.addEventListener('click', () => dialog('Hỏi giảng viên',
    select('Lớp nhận câu hỏi', 'classId', options(discussion.classes, discussion.classes[0].id, 'name'), 'required') +
    textarea('Câu hỏi về bài đang xem', 'message', '', 'required rows="4" minlength="5" maxlength="1000"'),
    async (form) => {
      await askLessonQuestion(id, reference, value(form, 'classId'), value(form, 'message'));
      return async () => { await paint(); feedback('Đã gửi câu hỏi. Phản hồi sẽ xuất hiện trong Thông báo.'); };
    }, 'Gửi câu hỏi'));
  if (task) bindAssignmentConfirmation(root, reference, paint);
  bindLessonVideos(root);
  root.querySelectorAll('.lesson-image').forEach((element) => {
    const fallback = () => {
      element.hidden = true;
      element.parentElement.querySelector('[data-media-error]').hidden = false;
    };
    element.addEventListener('error', fallback);
    if (element.complete && !element.naturalWidth) fallback();
  });
  root.querySelectorAll('[data-load-model]').forEach((control) => {
    control.onclick = () => run(control, async () => {
      const resource = (Array.isArray(lesson.resources) ? lesson.resources : [])
        .find((entry) => entry?.id === control.dataset.loadModel);
      if (!resource) {
        feedback('Tài nguyên mô hình không còn khả dụng.', true);
        return;
      }
      const { mountOrganModel } = await import('./role-viewer.js');
      await mountOrganModel(control.closest('.viewer'), resource);
    });
  });
}

function mockExamSetupMarkup(data, pool, mockHistory, defaultSystem) {
  const countsBySystem = new Map();
  for (const question of pool) {
    countsBySystem.set(question.systemId, (countsBySystem.get(question.systemId) || 0) + 1);
  }
  const availableSystems = data.systems.filter((entry) => (countsBySystem.get(entry.id) || 0) > 0);
  const openMock = mockHistory.find((entry) => entry.status === 'open');
  const submittedMocks = mockHistory.filter((entry) => entry.status === 'submitted');
  const defaultChecked = (id) => (defaultSystem && countsBySystem.has(defaultSystem))
    ? id === defaultSystem
    : true;
  return '<section class="panel mock-exam-panel" id="mock-exam" data-mock-setup>' +
    '<div class="section-heading"><div><h2>Thi thử tổng hợp có bấm giờ</h2>' +
    '<small>Sinh đề ngẫu nhiên từ câu hỏi đã xuất bản bạn có quyền xem. Kết quả tách biệt hoàn toàn với điểm nhiệm vụ lớp.</small></div>' +
    badge('Tự luyện · Tách biệt điểm lớp', 'info') + '</div>' +
    (openMock ? '<div class="notice mock-open-banner"><div><strong>Đang có lượt thi thử chưa nộp:</strong> ' +
      esc(openMock.title) + ' · Còn ' + esc(formatCountdown(openMock.expiresAt - Date.now())) + '</div>' +
      link(quizPage, 'Tiếp tục thi thử', { mock: openMock.id }, 'primary') + '</div>' : '') +
    (availableSystems.length ? '<form class="mock-exam-form" data-mock-form>' +
      '<fieldset class="mock-system-fieldset"><legend>Chọn 1 hoặc nhiều hệ cơ quan</legend>' +
      '<div class="actions mock-system-shortcuts">' +
      button('Chọn tất cả hệ', 'data-mock-select-all') +
      button('Bỏ chọn tất cả', 'data-mock-clear-all') + '</div>' +
      '<div class="mock-system-grid">' + availableSystems.map((entry) => {
        const total = countsBySystem.get(entry.id) || 0;
        return '<label class="check mock-system-choice"><input type="checkbox" name="mockSystems" value="' +
          esc(entry.id) + '"' + (defaultChecked(entry.id) ? ' checked' : '') + '><span>' +
          esc(entry.nameVi) + ' <small>(' + total + ' câu)</small></span></label>';
      }).join('') + '</div></fieldset>' +
      '<div class="mock-exam-options">' +
      select('Số câu hỏi', 'questionCount', [10, 15, 20].map((n) => option(String(n), n + ' câu', '10')).join('')) +
      select('Thời gian làm bài', 'durationMinutes', [10, 15, 20].map((n) => option(String(n), n + ' phút', '10')).join('')) +
      '</div>' +
      '<div class="mock-exam-footer">' +
      '<p class="muted" data-mock-pool-summary role="status"></p>' +
      '<button type="submit" class="primary" data-mock-start>Bắt đầu thi thử</button>' +
      '</div>' + formError + '</form>' :
      empty('Hiện chưa có câu hỏi đã xuất bản để sinh đề thi thử.')) +
    (submittedMocks.length ? '<details class="mock-history"><summary>Lịch sử thi thử gần đây (' + submittedMocks.length + ')</summary>' +
      submittedMocks.slice(0, 8).map((entry) => '<div class="record"><div><strong>' + esc(entry.title) + '</strong>' +
        small((entry.result?.correct || 0) + '/' + (entry.result?.total || entry.questions.length) + ' câu đúng · ' +
          formatDuration(entry.result?.elapsedSeconds) + ' · ' + date(entry.submittedAt)) + '</div>' +
        link(resultPage, 'Xem kết quả', { mock: entry.id }) + '</div>').join('') + '</details>' : '') +
    '</section>';
}

async function studyList(root, type, user) {
  const isQuiz = type === 'quiz';
  const [data, personal, pool] = await Promise.all([
    studentCatalog(),
    studentDashboard(),
    isQuiz ? studentQuestionPool() : Promise.resolve([])
  ]);
  const page = isQuiz ? quizPage : flashPage;
  const idKey = isQuiz ? 'quiz' : 'group';
  const system = params.get('system');
  const organId = params.get('organ');
  const published = isQuiz ? data.quizzes : data.groups;
  const active = isQuiz ? personal.openQuizzes : personal.openReviews;
  const scoped = published.filter((entry) => !system || entry.systemId === system);
  const scopeOrgan = data.organs.find((entry) => entry.id === organId);
  const sorted = scoped.filter((entry) => !params.has('related') || entry.relatedOrganIds.includes(organId)).sort((left, right) =>
    Number(right.relatedOrganIds.includes(organId)) - Number(left.relatedOrganIds.includes(organId)));
  const mockHistory = isQuiz && user?.id ? listMockExams(user.id) : [];
  root.innerHTML = heading(isQuiz ? 'Trắc nghiệm ghi nhớ' : 'Thẻ ghi nhớ',
    isQuiz ? 'Chọn bộ trắc nghiệm hoặc tạo đề thi thử tổng hợp có bấm giờ.' : 'Chọn nhóm thẻ để ôn theo hệ cơ quan.') +
    (isQuiz ? mockExamSetupMarkup(data, pool, mockHistory, system) : '') +
    '<form class="filters" method="get">' + select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems, system)) +
    '<button class="primary">Áp dụng</button></form>' +
    (scopeOrgan ? '<p class="notice">Ưu tiên bài ôn liên quan đến ' + esc(scopeOrgan.nameVi) + '.</p>' : '') +
    (active.length ? article('Lượt đang làm', active.map((entry) => '<div class="record"><strong>' + esc(entry.title) + '</strong>' +
      link(page, 'Tiếp tục', { [idKey]: isQuiz ? entry.quizId : entry.groupId, system: entry.systemId, focus: entry.focus }, 'primary') + '</div>').join('')) : '') +
    '<div class="grid three">' + sorted.map((entry) => '<article class="panel study-list-card"><span class="symbol">' + ui.icon(isQuiz ? 'quiz' : 'cards') +
      '</span><h2>' + esc(entry.title) + '</h2>' + small(systemName(data, entry.systemId) + ' · ' + entry.count + (isQuiz ? ' câu' : ' thẻ')) +
      '<div class="actions">' +
      (isQuiz && entry.count3d ? badge('Định vị 3D (' + entry.count3d + ')', 'info') : '') +
      (isQuiz && entry.countSvg ? badge('Định vị SVG (' + entry.countSvg + ')', 'info') : '') +
      (entry.visibility === 'class' ? badge('Theo lớp', 'info') : '') +
      '</div>' + link(page, 'Chọn ' + (isQuiz ? 'bộ câu hỏi' : 'nhóm thẻ'),
        { [idKey]: entry.id, system: entry.systemId, organ: organId, focus: !isQuiz && params.has('related') ? organId : '' }) + '</article>').join('') + '</div>' +
    (!sorted.length ? article('Bài ôn', empty('Không có bài ôn đã xuất bản trong hệ này.') + link(page, 'Xem tất cả hệ')) : '');

  if (!isQuiz || !user?.id) return;
  const mockForm = root.querySelector('[data-mock-form]');
  if (!mockForm) return;
  const checkboxes = [...mockForm.querySelectorAll('input[name=mockSystems]')];
  const countSelect = mockForm.querySelector('[name=questionCount]');
  const durationSelect = mockForm.querySelector('[name=durationMinutes]');
  const summaryEl = mockForm.querySelector('[data-mock-pool-summary]');
  const startBtn = mockForm.querySelector('[data-mock-start]');
  const errorEl = mockForm.querySelector('.form-message');

  const updateMockSummary = () => {
    const selectedIds = checkboxes.filter((box) => box.checked).map((box) => box.value);
    const availableCount = pool.filter((entry) => selectedIds.includes(entry.systemId)).length;
    const requested = Number(countSelect?.value || 10);
    const actual = Math.min(requested, availableCount);
    if (!selectedIds.length) {
      summaryEl.textContent = 'Hãy chọn ít nhất 1 hệ cơ quan để sinh đề thi thử.';
      startBtn.disabled = true;
    } else if (!availableCount) {
      summaryEl.textContent = 'Không có câu hỏi khả dụng trong các hệ đã chọn.';
      startBtn.disabled = true;
    } else if (availableCount < requested) {
      summaryEl.textContent = 'Ngân hàng khả dụng: ' + availableCount + ' câu. Đề sẽ sinh toàn bộ ' + actual + ' câu ngẫu nhiên.';
      startBtn.disabled = false;
    } else {
      summaryEl.textContent = 'Ngân hàng khả dụng: ' + availableCount + ' câu · Sẽ sinh ' + actual + ' câu ngẫu nhiên trong ' +
        Number(durationSelect?.value || 10) + ' phút.';
      startBtn.disabled = false;
    }
  };
  checkboxes.forEach((box) => box.addEventListener('change', updateMockSummary));
  countSelect?.addEventListener('change', updateMockSummary);
  durationSelect?.addEventListener('change', updateMockSummary);
  mockForm.querySelector('[data-mock-select-all]')?.addEventListener('click', () => {
    checkboxes.forEach((box) => { box.checked = true; });
    updateMockSummary();
  });
  mockForm.querySelector('[data-mock-clear-all]')?.addEventListener('click', () => {
    checkboxes.forEach((box) => { box.checked = false; });
    updateMockSummary();
  });
  updateMockSummary();

  mockForm.onsubmit = (event) => {
    event.preventDefault();
    run(startBtn, async () => {
      const selectedIds = checkboxes.filter((box) => box.checked).map((box) => box.value);
      const selectedNames = selectedIds.map((id) => systemName(data, id)).filter(Boolean);
      const exam = createMockExam(user.id, {
        systemIds: selectedIds,
        systemNames: selectedNames,
        questionCount: Number(countSelect?.value || 10),
        durationMinutes: Number(durationSelect?.value || 10),
        pool
      });
      location.assign(href(quizPage, { mock: exam.id }));
    }, errorEl);
  };
}

const optionLetter = (entry, index) => entry?.displayLetter || String.fromCharCode(65 + index);

function quiz3dViewerMarkup(organName) {
  return '<div class="quiz-3d-stage">' +
    '<div class="quiz-3d-header">' +
    badge('Định vị 3D · ' + (organName || 'Mô hình 3D'), 'info') +
    '<small class="quiz-3d-hint">Xoay, kéo mức phân tách và bấm trực tiếp vào cấu trúc 3D hoặc chọn phương án bên cạnh.</small>' +
    '</div>' +
    '<div class="viewer compact-viewer quiz-3d-viewer" data-quiz-3d-viewer>' +
    '<div class="viewer-stage" data-organ-stage><p role="status">Đang tải mô hình 3D…</p></div>' +
    '<div class="viewer-controls" data-organ-controls></div>' +
    '</div>' +
    '<p class="quiz-3d-fallback notice" data-quiz-3d-fallback hidden role="status"></p>' +
    '</div>';
}

async function mockExamSession(root, user, mockId) {
  let exam = getMockExam(user.id, mockId);
  check(exam, 404, 'Không tìm thấy lượt thi thử.');
  if (exam.status === 'submitted') {
    location.replace(href(resultPage, { mock: exam.id }));
    return;
  }
  if (exam.expiresAt <= Date.now()) {
    submitMockExam(user.id, exam.id, true);
    location.replace(href(resultPage, { mock: exam.id }));
    return;
  }
  const data = await studentCatalog();
  let timerId = null;
  let warnedOneMinute = false;
  let autoSubmitting = false;

  const stopTimer = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };
  window.addEventListener('pagehide', stopTimer, { once: true });

  const triggerAutoSubmit = () => {
    if (autoSubmitting) return;
    autoSubmitting = true;
    stopTimer();
    document.querySelectorAll('dialog[open]').forEach((dlg) => dlg.close());
    submitMockExam(user.id, exam.id, true);
    feedback('Đã hết giờ! Hệ thống đã tự động nộp bài thi thử.', true);
    location.replace(href(resultPage, { mock: exam.id }));
  };

  render();

  function render(focus = false) {
    stopTimer();
    const { questions, index, answers } = exam;
    const question = questions[index];
    const answered = Object.keys(answers).length;
    const remainingMs = exam.expiresAt - Date.now();
    if (remainingMs <= 0) {
      triggerAutoSubmit();
      return;
    }
    const isUrgent = remainingMs <= 60_000;
    const isModel3d = question.kind === 'model3d';
    const organModel = isModel3d ? getQuiz3DModel(data, question) : null;
    const answerFieldset = '<fieldset class="answer-list"><legend>' +
      (isModel3d ? 'Chọn cấu trúc tương ứng hoặc bấm trực tiếp trên mô hình 3D' : 'Chọn một đáp án') + '</legend>' +
      question.options.map((entry, optionIndex) => '<label class="answer"><input type="radio" name="answer" value="' + esc(entry.id) + '"' +
        (answers[question.id] === entry.id ? ' checked' : '') + '><span class="answer-letter">' + esc(optionLetter(entry, optionIndex)) + '</span>' +
        esc(entry.label) + '</label>').join('') + '</fieldset>';
    const questionBody = isModel3d
      ? '<div class="quiz-3d-layout">' + quiz3dViewerMarkup(organModel?.nameVi) + '<div class="quiz-3d-options">' + answerFieldset + '</div></div>'
      : (question.kind === 'svg' ? bodyAtlasMarkup() : '') + answerFieldset;

    root.innerHTML = '<div class="study">' +
      link(quizPage, 'Về trang trắc nghiệm') +
      heading(exam.title, 'Câu ' + (index + 1) + ' / ' + questions.length + ' · ' + systemName(data, question.systemId)) +
      '<div class="panel mock-timer-bar' + (isUrgent ? ' is-warning' : '') + '" data-mock-timer-bar>' +
      '<div class="mock-timer-meta">' + badge('Thi thử tổng hợp · Tách biệt điểm lớp', 'info') +
      '<small>Đề ' + questions.length + ' câu · ' + exam.durationMinutes + ' phút</small></div>' +
      '<div class="mock-timer-readout"><span>Thời gian còn lại</span><strong class="mock-timer-clock" role="timer" data-mock-clock>' +
      esc(formatCountdown(remainingMs)) + '</strong></div></div>' +
      '<p class="notice bad mock-timer-warning" data-mock-warning role="alert"' + (isUrgent ? '' : ' hidden') + '>' +
      'Cảnh báo: Chỉ còn dưới 1 phút! Hệ thống sẽ tự động nộp bài khi hết giờ.</p>' +
      '<progress value="' + answered + '" max="' + questions.length + '" aria-label="Số câu đã trả lời"></progress>' +
      '<section class="panel"><h2 tabindex="-1">' + esc(question.promptVi) + '</h2>' + questionBody +
      '<div class="actions">' + button('Quay lại', 'data-previous' + (!index ? ' disabled' : '')) +
      button('Tiếp theo', 'data-next' + (index === questions.length - 1 ? ' disabled' : '')) +
      button('Kiểm tra và nộp', 'data-submit', 'primary') + '</div></section>' +
      '<details class="panel"><summary>Danh sách câu hỏi · ' + answered + '/' + questions.length + ' đã trả lời</summary><div class="question-nav">' +
      questions.map((entry, number) => button(String(number + 1), 'data-index="' + number + '" aria-label="Câu ' + (number + 1) +
        (answers[entry.id] ? ', đã trả lời"' : ', bỏ trống"') + (number === index ? ' aria-current="step"' : ''),
      answers[entry.id] ? 'selected' : 'secondary')).join('') + '</div></details></div>';

    if (focus) root.querySelector('h2')?.focus();

    const timerBar = root.querySelector('[data-mock-timer-bar]');
    const clockEl = root.querySelector('[data-mock-clock]');
    const warningEl = root.querySelector('[data-mock-warning]');
    const tick = () => {
      if (!clockEl?.isConnected) {
        stopTimer();
        return;
      }
      const left = exam.expiresAt - Date.now();
      if (left <= 0) {
        clockEl.textContent = '00:00';
        triggerAutoSubmit();
        return;
      }
      clockEl.textContent = formatCountdown(left);
      if (left <= 60_000) {
        timerBar?.classList.add('is-warning');
        if (warningEl) warningEl.hidden = false;
        if (!warnedOneMinute) {
          warnedOneMinute = true;
          feedback('Cảnh báo: Chỉ còn dưới 1 phút làm bài thi thử!', true);
        }
      }
    };
    tick();
    timerId = setInterval(tick, 500);

    let viewerApi = null;
    const change = (next) => {
      exam = updateMockExam(user.id, exam.id, next);
      render(true);
    };
    root.querySelectorAll('[name=answer]').forEach((input) => {
      input.onchange = () => {
        exam = updateMockExam(user.id, exam.id, index, question.id, input.value);
        if (!input.isConnected) return;
        const summary = root.querySelector('summary');
        const count = Object.keys(exam.answers).length;
        summary.textContent = 'Danh sách câu hỏi · ' + count + '/' + questions.length + ' đã trả lời';
        root.querySelector('progress').value = count;
        const used = root.querySelector('[data-index="' + index + '"]');
        used.className = 'selected';
        used.setAttribute('aria-label', 'Câu ' + (index + 1) + ', đã trả lời');
        root.querySelectorAll('[data-choice]').forEach((region) => {
          if (region.dataset.choice === input.value) region.setAttribute('aria-current', 'true');
          else region.removeAttribute('aria-current');
        });
        if (isModel3d) {
          const activeOption = question.options.find((entry) => entry.id === exam.answers[question.id]);
          viewerApi?.setSelected(activeOption?.structureId || '');
        }
        feedback('Đã lưu đáp án.');
      };
    });
    if (question.kind === 'svg') {
      const choices = new Map(question.options.map((choice) => [choice.regionId, choice]));
      const selected = question.options.find((choice) => choice.id === answers[question.id]);
      mountBodyAtlas(root.querySelector('[data-svg-atlas]'), data, question.systemId, selected?.regionId, () => '#', {
        choices,
        onOrgan: (_system, organ) => {
          const input = [...root.querySelectorAll('[name=answer]')].find((entry) => entry.value === choices.get(organ.id)?.id);
          input?.click();
        }
      });
    } else if (isModel3d) {
      const viewerHost = root.querySelector('[data-quiz-3d-viewer]');
      const fallbackEl = root.querySelector('[data-quiz-3d-fallback]');
      const showFallback = (message) => {
        if (!fallbackEl) return;
        fallbackEl.textContent = message || 'Không thể hiển thị mô hình 3D (WebGL không khả dụng hoặc lỗi tải tệp). Bạn vẫn có thể chọn đáp án ở danh sách phương án.';
        fallbackEl.hidden = false;
      };
      if (!organModel || !question.options.every((choice) => organModel.parts.some((part) => part.id === choice.structureId))) {
        if (viewerHost) viewerHost.hidden = true;
        showFallback('Mô hình 3D cho cơ quan này hiện chưa khả dụng. Vui lòng chọn đáp án ở danh sách phương án.');
      } else if (viewerHost) {
        const allowedPartIds = question.options.map((choice) => choice.structureId).filter(Boolean);
        const selectedOption = question.options.find((choice) => choice.id === exam.answers[question.id]);
        import('./role-viewer.js').then(({ mountOrganModel }) => {
          if (!viewerHost.isConnected) return;
          return mountOrganModel(viewerHost, organModel.modelEntry, {
            quizMode: true,
            hideLabels: true,
            initialSpread: 45,
            allowedPartIds,
            selectedPartId: selectedOption?.structureId || '',
            onReady: (api) => {
              if (!viewerHost.isConnected) return;
              fallbackEl.hidden = true;
              viewerApi = api;
              const current = question.options.find((choice) => choice.id === exam.answers[question.id]);
              if (current?.structureId) api.setSelected(current.structureId);
            },
            onPick: (partId) => {
              if (!viewerHost.isConnected) return;
              const matched = question.options.find((choice) => choice.structureId === partId);
              const input = [...root.querySelectorAll('[name=answer]')].find((entry) => entry.value === matched?.id);
              if (input && !input.checked) input.click();
            },
            onError: () => {
              if (viewerHost.isConnected) showFallback();
            }
          });
        }).catch(() => {
          if (viewerHost.isConnected) showFallback();
        });
      }
    }
    root.querySelector('[data-previous]').onclick = () => change(index - 1);
    root.querySelector('[data-next]').onclick = () => change(index + 1);
    root.querySelectorAll('[data-index]').forEach((control) => {
      control.onclick = () => change(Number(control.dataset.index));
    });
    root.querySelector('[data-submit]').onclick = () => {
      const count = Object.keys(exam.answers).length;
      const modal = dialog('Kiểm tra và nộp bài thi thử', '<p>Đã trả lời ' + count + '/' + questions.length + ' câu. Có ' +
        (questions.length - count) + ' câu bỏ trống. Kết quả thi thử không ảnh hưởng điểm nhiệm vụ lớp.</p><div class="question-nav">' +
        questions.map((entry, number) => button(String(number + 1),
          'data-jump="' + number + '" aria-label="Quay về câu ' + (number + 1) +
          (exam.answers[entry.id] ? ', đã trả lời"' : ', bỏ trống"'))).join('') + '</div>',
      async () => {
        stopTimer();
        submitMockExam(user.id, exam.id, false);
        return () => location.assign(href(resultPage, { mock: exam.id }));
      }, 'Nộp bài thi thử');
      modal.querySelectorAll('[data-jump]').forEach((control) => {
        control.onclick = () => {
          modal.close();
          change(Number(control.dataset.jump));
        };
      });
    };
  }
}

async function quiz(root, user) {
  const mockId = params.get('mock');
  if (mockId) return mockExamSession(root, user, mockId);
  const id = params.get('quiz');
  if (!id) return studyList(root, 'quiz', user);
  const reference = assignmentReference();
  const task = reference && await assignmentMaterial(reference);
  check(!task || task.assigned.type === 'quiz' && task.assigned.contentId === id, 404, 'Trắc nghiệm không khớp nhiệm vụ.');
  const list = task ? studentAssignmentLink(reference.assignmentId) : link(quizPage, 'Về bộ trắc nghiệm', { system: params.get('system') });
  if (task && showStudyStatus(root, task, list)) return;
  const data = await studentCatalog();
  let attempt = await openQuiz(id, false, reference);
  if (!attempt) {
    const published = task?.material || data.quizzes.find((entry) => entry.id === id);
    check(published, 404, 'Bộ trắc nghiệm hiện không khả dụng.');
    root.innerHTML = '<div class="study">' + list + heading(published.title, systemName(data, published.systemId) + ' · ' + published.count + ' câu') +
      (task ? assignmentBanner(task) : '') +
      article('Bắt đầu lượt làm', '<p>Bạn có thể quay lại câu đã trả lời và tiếp tục lượt làm sau.</p>' +
        button('Bắt đầu làm bài', 'data-start', 'primary')) + '</div>';
    root.querySelector('[data-start]').onclick = (event) => run(event.currentTarget, async () => {
      attempt = await openQuiz(id, true, reference);
      render(true);
    });
    return;
  }
  render();
  function render(focus = false) {
    const { questions, index, answers } = attempt;
    const question = questions[index];
    const answered = Object.keys(answers).length;
    const isModel3d = question.kind === 'model3d';
    const organModel = isModel3d ? getQuiz3DModel(data, question) : null;
    const answerFieldset = '<fieldset class="answer-list"><legend>' +
      (isModel3d ? 'Chọn cấu trúc tương ứng hoặc bấm trực tiếp trên mô hình 3D' : 'Chọn một đáp án') + '</legend>' +
      question.options.map((entry, optionIndex) => '<label class="answer"><input type="radio" name="answer" value="' + esc(entry.id) + '"' +
        (answers[question.id] === entry.id ? ' checked' : '') + '><span class="answer-letter">' + esc(optionLetter(entry, optionIndex)) + '</span>' +
        esc(entry.label) + '</label>').join('') + '</fieldset>';
    const questionBody = isModel3d
      ? '<div class="quiz-3d-layout">' + quiz3dViewerMarkup(organModel?.nameVi) + '<div class="quiz-3d-options">' + answerFieldset + '</div></div>'
      : (question.kind === 'svg' ? bodyAtlasMarkup() : '') + answerFieldset;
    root.innerHTML = '<div class="study">' + list + heading(attempt.title, 'Câu ' + (index + 1) + ' / ' + questions.length) +
      '<progress value="' + answered + '" max="' + questions.length + '" aria-label="Số câu đã trả lời"></progress>' +
      '<section class="panel"><h2 tabindex="-1">' + esc(question.promptVi) + '</h2>' + questionBody +
      '<div class="actions">' + button('Quay lại', 'data-previous' + (!index ? ' disabled' : '')) +
      button('Tiếp theo', 'data-next' + (index === questions.length - 1 ? ' disabled' : '')) +
      button('Kiểm tra và nộp', 'data-submit', 'primary') + '</div></section>' +
      '<details class="panel"><summary>Danh sách câu hỏi · ' + answered + '/' + questions.length + ' đã trả lời</summary><div class="question-nav">' +
      questions.map((entry, number) => button(String(number + 1), 'data-index="' + number + '" aria-label="Câu ' + (number + 1) +
        (answers[entry.id] ? ', đã trả lời"' : ', bỏ trống"') + (number === index ? ' aria-current="step"' : ''),
      answers[entry.id] ? 'selected' : 'secondary')).join('') + '</div></details></div>';
    if (focus) root.querySelector('h2')?.focus();
    let viewerApi = null;
    const change = (control, next) => run(control, async () => {
      attempt = await updateQuiz(attempt.id, next);
      render(true);
    });
    root.querySelectorAll('[name=answer]').forEach((input) => {
      input.onchange = () => run(input, async () => {
        attempt = await updateQuiz(attempt.id, index, question.id, input.value);
        if (!input.isConnected) return;
        const summary = root.querySelector('summary');
        const count = Object.keys(attempt.answers).length;
        summary.textContent = 'Danh sách câu hỏi · ' + count + '/' + questions.length + ' đã trả lời';
        root.querySelector('progress').value = count;
        const used = root.querySelector('[data-index="' + index + '"]');
        used.className = 'selected';
        used.setAttribute('aria-label', 'Câu ' + (index + 1) + ', đã trả lời');
        root.querySelectorAll('[data-choice]').forEach((region) => {
          if (region.dataset.choice === input.value) region.setAttribute('aria-current', 'true');
          else region.removeAttribute('aria-current');
        });
        feedback('Đã lưu đáp án.');
      }).then(() => {
        if (!input.isConnected) return;
        root.querySelectorAll('[name=answer]').forEach((choice) => { choice.checked = attempt.answers[question.id] === choice.value; });
        if (isModel3d) {
          const activeOption = question.options.find((entry) => entry.id === attempt.answers[question.id]);
          viewerApi?.setSelected(activeOption?.structureId || '');
        }
      });
    });
    if (question.kind === 'svg') {
      const choices = new Map(question.options.map((choice) => [choice.regionId, choice]));
      const selected = question.options.find((choice) => choice.id === answers[question.id]);
      mountBodyAtlas(root.querySelector('[data-svg-atlas]'), data, attempt.systemId, selected?.regionId, () => '#', {
        choices,
        onOrgan: (_system, organ) => {
          const input = [...root.querySelectorAll('[name=answer]')].find((entry) => entry.value === choices.get(organ.id)?.id);
          input?.click();
        }
      });
    } else if (isModel3d) {
      const viewerHost = root.querySelector('[data-quiz-3d-viewer]');
      const fallbackEl = root.querySelector('[data-quiz-3d-fallback]');
      const showFallback = (message) => {
        if (!fallbackEl) return;
        fallbackEl.textContent = message || 'Không thể hiển thị mô hình 3D (WebGL không khả dụng hoặc lỗi tải tệp). Bạn vẫn có thể chọn đáp án ở danh sách phương án.';
        fallbackEl.hidden = false;
      };
      if (!organModel || !question.options.every((choice) => organModel.parts.some((part) => part.id === choice.structureId))) {
        if (viewerHost) viewerHost.hidden = true;
        showFallback('Mô hình 3D cho cơ quan này hiện chưa khả dụng. Vui lòng chọn đáp án ở danh sách phương án.');
      } else if (viewerHost) {
        const allowedPartIds = question.options.map((choice) => choice.structureId).filter(Boolean);
        const selectedOption = question.options.find((choice) => choice.id === attempt.answers[question.id]);
        import('./role-viewer.js').then(({ mountOrganModel }) => {
          if (!viewerHost.isConnected) return;
          return mountOrganModel(viewerHost, organModel.modelEntry, {
            quizMode: true,
            hideLabels: true,
            initialSpread: 45,
            allowedPartIds,
            selectedPartId: selectedOption?.structureId || '',
            onReady: (api) => {
              if (!viewerHost.isConnected) return;
              fallbackEl.hidden = true;
              viewerApi = api;
              const current = question.options.find((choice) => choice.id === attempt.answers[question.id]);
              if (current?.structureId) api.setSelected(current.structureId);
            },
            onPick: (partId) => {
              if (!viewerHost.isConnected) return;
              const matched = question.options.find((choice) => choice.structureId === partId);
              const input = [...root.querySelectorAll('[name=answer]')].find((entry) => entry.value === matched?.id);
              if (input && !input.checked) input.click();
            },
            onError: () => {
              if (viewerHost.isConnected) showFallback();
            }
          });
        }).catch(() => {
          if (viewerHost.isConnected) showFallback();
        });
      }
    }
    root.querySelector('[data-previous]').onclick = (event) => change(event.currentTarget, index - 1);
    root.querySelector('[data-next]').onclick = (event) => change(event.currentTarget, index + 1);
    root.querySelectorAll('[data-index]').forEach((control) => {
      control.onclick = () => change(control, Number(control.dataset.index));
    });
    root.querySelector('[data-submit]').onclick = () => {
      const count = Object.keys(attempt.answers).length;
      const modal = dialog('Kiểm tra và nộp bài', '<p>Đã trả lời ' + count + '/' + questions.length + ' câu. Có ' +
        (questions.length - count) + ' câu bỏ trống. Câu bỏ trống tính 0 điểm.</p><div class="question-nav">' +
        questions.map((entry, number) => button(String(number + 1),
          'data-jump="' + number + '" aria-label="Quay về câu ' + (number + 1) +
          (attempt.answers[entry.id] ? ', đã trả lời"' : ', bỏ trống"'))).join('') + '</div>',
      async () => {
        const submitted = await submitQuiz(attempt.id);
        return () => location.assign(href(resultPage, { attempt: submitted }));
      }, 'Nộp bài');
      modal.querySelectorAll('[data-jump]').forEach((control) => {
        control.onclick = () => {
          modal.close();
          change(null, Number(control.dataset.jump));
        };
      });
    };
  }
}

async function result(root, user) {
  const mockId = params.get('mock');
  let data;
  let catalog;
  if (mockId) {
    data = getMockExam(user.id, mockId);
    check(data && data.status === 'submitted', 404, 'Không tìm thấy kết quả bài thi thử.');
    catalog = await studentCatalog();
  } else {
    [data, catalog] = await Promise.all([quizResult(params.get('attempt')), studentCatalog()]);
  }
  const isMock = Boolean(mockId);
  const { correct, total } = data.result;
  const percent = total ? Math.round(100 * correct / total) : 0;
  const scoreMeta = isMock
    ? [
        'Thời gian làm: ' + formatDuration(data.result?.elapsedSeconds) + ' / ' + data.durationMinutes + ' phút',
        date(data.submittedAt)
      ].filter(Boolean).join(' · ')
    : date(data.submittedAt);
  root.innerHTML = '<div class="study">' + (data.assignmentId ? studentAssignmentLink(data.assignmentId) : link('student-dashboard', 'Về tổng quan')) +
    heading(isMock ? 'Kết quả thi thử tổng hợp' : 'Kết quả trắc nghiệm', data.title) +
    '<section class="panel score">' +
    (isMock ? '<div class="mock-result-badges">' + badge('Thi thử tổng hợp · Tách biệt điểm nhiệm vụ lớp', 'info') +
      (data.autoSubmitted ? badge('Tự động nộp khi hết giờ', 'warn') : '') + '</div>' : '') +
    '<div class="score-number">' + percent + '%</div><strong>' + correct + '/' + total +
    ' câu đúng</strong>' + small(scoreMeta) + '<div class="actions">' +
    (isMock
      ? '<a class="button primary" href="' + esc(href(quizPage)) + '#mock-exam">Thi thử đề mới</a>' +
        link(quizPage, 'Về danh sách trắc nghiệm')
      : systemLink(data.systemId) +
        (data.retryAvailable ? link(quizPage, 'Làm lại', { quiz: data.quizId, system: data.systemId,
          assignment: data.assignmentId, item: data.itemId, retry: data.assignmentId ? '1' : '' }, 'primary') : '')) +
    '</div></section>' +
    '<form method="get" class="filters"><input type="hidden" name="' + (isMock ? 'mock' : 'attempt') + '" value="' + esc(data.id) + '">' +
    select('Hiển thị', 'review', option('', 'Tất cả câu') + option('missed', 'Câu sai hoặc bỏ trống', params.get('review'))) +
    '<button>Áp dụng</button></form>' + data.questions.map((entry, index) => {
      const questionSystem = entry.systemId || data.systemId;
      const isModel3d = entry.kind === 'model3d';
      const answer = data.answers[entry.id];
      const chosenIndex = entry.options.findIndex((option) => option.id === answer);
      const chosen = chosenIndex >= 0 ? entry.options[chosenIndex] : null;
      const expectedIndex = entry.options.findIndex((option) => option.id === entry.correctOptionId);
      const expected = expectedIndex >= 0 ? entry.options[expectedIndex] : null;
      const chosenLetter = chosen ? optionLetter(chosen, chosenIndex) : '';
      const expectedLetter = expected ? optionLetter(expected, expectedIndex) : '';
      const missed = answer !== entry.correctOptionId;
      if (!missed && params.get('review') === 'missed') return '';
      const lesson = catalog.lessons.find((item) => item.organId === entry.organId);
      const cards = catalog.groups.some((item) => item.systemId === questionSystem && item.relatedOrganIds.includes(entry.organId));
      const reviewLinks = isModel3d
        ? '<div class="actions">' + (lesson ? organLink(lesson, questionSystem, 'Ôn bài cơ quan 3D', { tab: 'model' }) :
            systemLink(questionSystem, 'Xem lại hệ cơ quan', entry.organId)) +
          (missed && cards ? link(flashPage, 'Ôn thẻ liên quan', { system: questionSystem, organ: entry.organId, related: '1' }) : '') + '</div>'
        : (missed ? '<div class="actions">' + (lesson ? organLink(lesson, questionSystem, 'Ôn bài cơ quan') : '') +
            (cards ? link(flashPage, 'Ôn thẻ liên quan', { system: questionSystem, organ: entry.organId, related: '1' }) : '') +
            (!lesson && !cards ? systemLink(questionSystem, 'Ôn theo hệ', entry.organId) : '') + '</div>' : '');
      const questionHeading = isMock && questionSystem
        ? 'Câu ' + (index + 1) + ' · ' + systemName(catalog, questionSystem)
        : 'Câu ' + (index + 1);
      if (isModel3d) {
        const chosenText = chosen ? chosenLetter + ' · ' + chosen.label : 'Chưa trả lời';
        const expectedText = expected ? expectedLetter + ' · ' + expected.label :
          getOrgan3DPartLabel(getQuiz3DModel(catalog, entry), entry.structureId);
        return article(questionHeading,
          '<details class="result-3d-details"><summary>Xem cấu trúc đúng trên mô hình 3D</summary>' +
          '<div class="quiz-3d-legend" aria-label="Chú thích màu mô hình 3D">' +
          '<span class="legend-item legend-correct"><span class="legend-swatch" aria-hidden="true"></span>Đáp án đúng</span>' +
          (chosen && missed ? '<span class="legend-item legend-wrong"><span class="legend-swatch" aria-hidden="true"></span>Lựa chọn của bạn</span>' : '') +
          '</div>' +
          '<div class="viewer compact-viewer quiz-3d-viewer" data-result-model="' + index + '">' +
          '<div class="viewer-stage" data-organ-stage><p role="status">Đang tải mô hình 3D…</p></div>' +
          '<div class="viewer-controls" data-organ-controls></div>' +
          '</div>' +
          '<p class="quiz-3d-fallback notice" data-result-3d-fallback hidden role="status"></p>' +
          '</details>' +
          badge(!chosen ? 'Chưa trả lời' : chosen.id === expected?.id ? 'Đúng' : 'Sai', !chosen ? 'warn' : chosen.id === expected?.id ? 'good' : 'bad') +
          '<h3>' + esc(entry.promptVi) + '</h3>' +
          '<div class="result-3d-summary">' +
          '<p class="result-answer-row ' + (!chosen ? 'result-answer-blank' : missed ? 'result-highlight-wrong' : 'result-highlight-correct') + '">' +
          '<strong>Cấu trúc bạn chọn:</strong> ' + esc(chosenText) + '</p>' +
          '<p class="result-answer-row result-highlight-correct">' +
          '<strong>Cấu trúc đúng:</strong> ' + esc(expectedText) + '</p>' +
          '</div>' +
          '<p class="body-copy">' + esc(entry.explanationVi) + '</p>' +
          studyReference(entry.reference) + reviewLinks);
      }
      return article(questionHeading, (entry.kind === 'svg' ? '<details><summary>Xem vị trí đúng trên sơ đồ</summary>' +
        '<div data-result-region="' + index + '">' + bodyAtlasMarkup() + '</div></details>' : '') + badge(!chosen ? 'Bỏ trống' : missed ? 'Sai' : 'Đúng',
        !chosen ? '' : missed ? 'bad' : 'good') + '<h3>' + esc(entry.promptVi) + '</h3><p>Đáp án của bạn · ' +
        esc(chosen ? chosenLetter + ' · ' + chosen.label : 'Bỏ trống') + '</p><p>Đáp án đúng · ' +
        esc(expected ? expectedLetter + ' · ' + expected.label : '—') + '</p><p>' + esc(entry.explanationVi) + '</p>' +
        studyReference(entry.reference) + reviewLinks);
    }).join('') + (params.get('review') === 'missed' && correct === total ? empty('Bạn đã trả lời đúng tất cả câu hỏi.') : '') + '</div>';
  root.querySelectorAll('[data-result-region]').forEach((container) => {
    const question = data.questions[Number(container.dataset.resultRegion)];
    container.parentElement.addEventListener('toggle', () => {
      if (!container.parentElement.open || container.dataset.loaded) return;
      container.dataset.loaded = 'true';
      const expected = question.options.find((choice) => choice.id === question.correctOptionId);
      mountBodyAtlas(container.querySelector('[data-svg-atlas]'), catalog, question.systemId || data.systemId, expected?.regionId, () => '#', {
        choices: new Map(question.options.map((choice) => [choice.regionId, choice])), readOnly: true
      });
    });
  });
  root.querySelectorAll('[data-result-model]').forEach((viewerHost) => {
    const details = viewerHost.closest('details');
    const question = data.questions[Number(viewerHost.dataset.resultModel)];
    details?.addEventListener('toggle', () => {
      if (!details.open || viewerHost.dataset.loaded) return;
      viewerHost.dataset.loaded = 'true';
      const fallbackEl = details.querySelector('[data-result-3d-fallback]');
      const showFallback = (message) => {
        if (!fallbackEl) return;
        fallbackEl.textContent = message || 'Không thể hiển thị mô hình 3D. Bạn vẫn có thể xem đáp án đúng và giải thích bằng văn bản bên dưới.';
        fallbackEl.hidden = false;
      };
      const organModel = getQuiz3DModel(catalog, question);
      if (!organModel || !question.options.every((choice) => organModel.parts.some((part) => part.id === choice.structureId))) {
        viewerHost.hidden = true;
        showFallback('Mô hình 3D của cơ quan này hiện chưa khả dụng.');
        return;
      }
      const chosenOpt = question.options.find((choice) => choice.id === data.answers[question.id]);
      const expectedOpt = question.options.find((choice) => choice.id === question.correctOptionId);
      import('./role-viewer.js').then(({ mountOrganModel }) => {
        if (!viewerHost.isConnected) return;
        return mountOrganModel(viewerHost, organModel.modelEntry, {
          reviewMode: true,
          initialSpread: 55,
          selectedPartId: chosenOpt?.structureId || '',
          correctPartId: expectedOpt?.structureId || question.structureId || '',
          onReady: () => { fallbackEl.hidden = true; },
          onError: () => {
            if (viewerHost.isConnected) showFallback();
          }
        });
      }).catch(() => {
        if (viewerHost.isConnected) showFallback();
      });
    });
  });
}

async function flash(root, user) {
  const id = params.get('group');
  if (!id) return studyList(root, 'flash', user);
  const reference = assignmentReference();
  const task = reference && await assignmentMaterial(reference);
  check(!task || task.assigned.type === 'flash' && task.assigned.contentId === id, 404, 'Nhóm thẻ không khớp nhiệm vụ.');
  const list = task ? studentAssignmentLink(reference.assignmentId) : link(flashPage, 'Về nhóm thẻ', { system: params.get('system') });
  if (task && showStudyStatus(root, task, list)) return;
  const reviewFocus = task ? '' : params.get('focus') || '';
  let review = await openReview(id, false, '', reference, reviewFocus);
  let flipped = false;
  if (!review) {
    const data = await studentCatalog();
    const group = task?.material || data.groups.find((entry) => entry.id === id);
    check(group, 404, 'Nhóm thẻ hiện không khả dụng.');
    root.innerHTML = '<div class="study">' + list + heading(group.title, systemName(data, group.systemId) + ' · ' + group.count + ' thẻ') +
      (task ? assignmentBanner(task) : '') +
      article('Bắt đầu lượt ôn', '<p>Nhớ câu trả lời, lật thẻ rồi tự đánh giá.</p>' +
        button(reviewFocus === 'due' ? 'Ôn thẻ đến hạn' : 'Bắt đầu ôn', 'data-start', 'primary')) + '</div>';
    root.querySelector('[data-start]').onclick = (event) => run(event.currentTarget, async () => {
      review = await openReview(id, true, '', reference, reviewFocus);
      render(true);
    });
    return;
  }
  render();
  function render(focusCard = false) {
    const total = review.cards.length;
    if (review.status === 'completed') {
      const known = Object.values(review.ratings).filter(Boolean).length;
      root.innerHTML = '<div class="study">' + list + heading('Hoàn thành lượt ôn', review.title) +
        article('Kết quả tự đánh giá', '<div class="actions">' + badge(known + ' đã thuộc', 'good') +
          badge(total - known + ' cần ôn lại', 'warn') + '</div>' +
          (known < total ? button('Ôn lại thẻ cần ôn', 'data-retry', 'primary') : '')) + '</div>';
      root.querySelector('[data-retry]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
        review = await openReview(id, true, review.id, reference, reviewFocus);
        flipped = false;
        render(true);
      }));
      return;
    }
    const card = review.cards[review.index];
    root.innerHTML = '<div class="study">' + list + heading(review.title, 'Thẻ ' + (review.index + 1) + ' / ' + total) +
      '<progress value="' + review.index + '" max="' + total + '" aria-label="Số thẻ đã đánh giá"></progress>' +
      '<section class="panel flash-card"><small>' + (flipped ? 'Mặt sau' : 'Mặt trước') + '</small><h2 tabindex="-1">' +
      esc(flipped ? card.back : card.front) + '</h2>' + (flipped ? studyReference(card.reference) : '') + '</section><div class="actions">' +
      button(flipped ? 'Xem mặt trước' : 'Hiện đáp án', 'data-flip aria-pressed="' + flipped + '"', flipped ? 'secondary' : 'primary') +
      (flipped ? button('Cần ôn lại', 'data-rate="false"') + button('Đã thuộc', 'data-rate="true"', 'primary') : '') +
      '</div></div>';
    if (focusCard) root.querySelector('h2').focus();
    root.querySelector('[data-flip]').onclick = () => {
      flipped = !flipped;
      render(true);
    };
    root.querySelectorAll('[data-rate]').forEach((control) => {
      control.onclick = () => run(control, async () => {
        review = await rateCard(review.id, card.id, control.dataset.rate === 'true');
        flipped = false;
        render(true);
      });
    });
  }
}

function showStudyStatus(root, task, back) {
  const result = task.progress.rows.find((row) => row.itemId === task.assigned.id);
  const active = task.assignment.status === 'assigned' && (!task.assignment.startsAt || Date.parse(task.assignment.startsAt) <= Date.now());
  if (active && (!result?.completedAt || params.has('retry'))) return false;
  root.innerHTML = back + heading(task.material.title, '') + article(result?.completedAt ? 'Đã hoàn thành' : 'Nhiệm vụ chưa mở hoặc đã đóng',
    result?.attemptId ? link(resultPage, 'Xem kết quả', { attempt: result.attemptId }) : '<p>' + esc(task.assignment.title) + '</p>');
  return true;
}

export const studentPages = {
  'student-dashboard': dashboard,
  'student-system-view': systems,
  'student-organ-model': organ,
  'student-memory-quiz': quiz,
  'student-flashcards': flash,
  'student-quiz-result': result
};
