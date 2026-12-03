
import * as ui from './role-ui.js';
import { belongs, mediaTypes, safeUrl, stateLabels, teacherContent, saveContent, teacherContentAction, handleSuggestion } from './role-content.js';
import { teacherDashboard, teacherClasses, teacherProgress, updateClass } from './role-learning.js';
import { check } from '../api.js';

const { esc, href, link, button, badge, heading, empty, field, select, option, options, textarea,
  params, value, dialog, feedback, run, formError, statusColor, filterText, date, progressLine } = ui;
const pages = { organ: 'teacher-organ-editor', visual: 'teacher-visual-builder', quiz: 'teacher-quiz-builder', flash: 'teacher-flashcard-builder' };
const titles = { organ: 'Biên tập học liệu', visual: 'Dựng học liệu SVG', quiz: 'Soạn trắc nghiệm', flash: 'Soạn thẻ ghi nhớ' };
const nouns = { organ: 'bài cơ quan', visual: 'sơ đồ', quiz: 'bộ trắc nghiệm', flash: 'nhóm thẻ' };
const state = (status) => badge(stateLabels[status] || status, statusColor(status));
const classState = (status) => status === 'open' ? badge('Đang mở', 'good') : badge('Đã lưu trữ', 'info');
const small = (text) => '<small>' + esc(text) + '</small>';
const article = (title, inner, style = '') => '<section class="panel ' + style + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
const labelled = (label, content) => '<div class="record-field"><small>' + esc(label) + '</small>' + content + '</div>';

async function dashboard(root, user, paint) {
  const data = await teacherDashboard();
  const count = data.suggestions.filter((entry) => entry.status === 'pending').length;
  const cards = [
    ['Lớp đang mở', data.classes.filter((entry) => entry.status === 'open').length, 'teacher-class-management', 'people'],
    ['Học liệu chờ duyệt', data.pending.length, 'teacher-anatomy-manage', 'layers'],
    ['Đề xuất đang chờ', count, '', 'quiz']
  ];
  root.innerHTML = heading('Bảng điều khiển', 'Theo dõi lớp, học liệu và đề xuất được giao.',
    link('teacher-organ-editor', 'Tạo học liệu', {}, 'primary')) +
    '<div class="grid three">' + cards.map(([label, number, page, icon]) =>
      '<a class="panel statistic" href="' + (page ? href(page) : '#requests') + '"><span class="symbol">' + ui.icon(icon) +
      '</span><strong>' + number + '</strong><span>' + esc(label) + '</span></a>').join('') + '</div>' +
    '<div class="grid two">' + article('Lớp phụ trách', data.classes.map((entry) =>
      '<div class="record"><div><strong>' + esc(entry.name) + '</strong>' + small(entry.count + ' sinh viên') + '</div>' +
      classState(entry.status) + link('teacher-student-progress', 'Xem tiến độ', { class: entry.id }) + '</div>').join('') || empty('Bạn chưa có lớp.')) +
    article('Bản chờ duyệt', data.pending.map((entry) => '<div class="record"><strong>' + esc(entry.title) + '</strong>' +
      link(pages[entry.contentType], 'Xem bản gửi', { edit: entry.contentId }) + '</div>').join('') || empty('Chưa có bản chờ duyệt.')) + '</div>' +
    '<section class="panel" id="requests"><h2>Đề xuất học liệu</h2>' + (data.suggestions.map((entry) =>
      '<div class="record"><div><strong>' + esc(entry.requestedName) + '</strong>' +
      small(entry.displayName + ' · ' + (mediaTypes[entry.kind] || 'Học liệu')) + '</div>' +
      (entry.status === 'pending' ? badge('Đang chờ', 'warn') : state(entry.status)) +
      button('Xem đề xuất', 'data-request="' + esc(entry.id) + '"') + '</div>').join('') || empty('Chưa có đề xuất được giao.')) + '</section>';

  root.querySelectorAll('[data-request]').forEach((control) => {
    control.onclick = () => {
      const entry = data.suggestions.find((suggestion) => suggestion.id === control.dataset.request);
      const isSystem = entry.topicType === 'system';
      const targets = isSystem ? data.visuals : data.lessons.filter((lesson) => lesson.organId === entry.organId);
      const targetOptions = option('', 'Chọn học liệu') + options(targets, entry.targetContentId, 'title');
      const description = '<p>' + esc(entry.note) + '</p>' + (entry.status === 'pending' ? badge('Đang chờ', 'warn') : state(entry.status)) +
        (entry.responseVi ? '<p><strong>Phản hồi</strong> ' + esc(entry.responseVi) + '</p>' : '');
      if (!['pending', 'accepted'].includes(entry.status)) {
        dialog(entry.requestedName, description);
        return;
      }
      const mode = entry.status === 'accepted' ? 'link' : 'accept';
      dialog(entry.requestedName, description +
        (mode === 'link' ? select('Học liệu đáp ứng', 'target', targetOptions, 'required') +
          link(isSystem ? pages.visual : pages.organ, 'Soạn học liệu', { new: '1', system: entry.systemId, organ: entry.organId }) :
          select('Xử lý yêu cầu', 'decision', option('accept', 'Tiếp nhận') + option('reject', 'Từ chối'))) +
        textarea('Phản hồi cho người gửi', 'response', entry.responseVi, 'rows="3"'),
      async (form) => {
        await handleSuggestion(entry.id, mode === 'link' ? mode : value(form, 'decision'), {
          targetContentId: value(form, 'target'), responseVi: value(form, 'response')
        });
        return async () => {
          await paint();
          feedback('Đã lưu phản hồi đề xuất.');
        };
      }, mode === 'link' ? 'Liên kết học liệu' : 'Lưu phản hồi');
    };
  });
}

async function classes(root, user, paint) {
  const data = await teacherClasses();
  const selected = params.get('class');
  const entry = data.classes.find((group) => group.id === selected);
  check(!selected || entry, 404, 'Không tìm thấy lớp bạn phụ trách.');
  const refresh = (message) => async () => {
    await paint();
    feedback(message);
  };
  if (entry) {
    const open = entry.status === 'open';
    root.innerHTML = link('teacher-class-management', 'Về danh sách lớp') +
      heading(entry.name, entry.students.length + ' sinh viên', link('teacher-student-progress', 'Xem tiến độ', { class: entry.id })) +
      '<div class="grid two">' +
      article('Thông tin lớp', '<div class="actions">' + classState(entry.status) + '</div>' +
        (open ? field('Mã tham gia', 'joinCode', entry.joinCode, 'text', 'readonly') +
          '<div class="actions">' + button('Sao chép mã', 'data-copy') + button('Đổi tên', 'data-rename') +
          button('Lưu trữ lớp', 'data-archive', 'danger-outline') + '</div>' :
          '<p>Lớp đã lưu trữ ngày ' + date(entry.archivedAt) + '.</p>')) +
      article('Thành viên', (open ? button('Thêm sinh viên', 'data-add', 'primary') : '') +
        (entry.students.map((student) => '<div class="record"><strong>' + esc(student.displayName) + '</strong>' +
          (open ? button('Gỡ khỏi lớp', 'data-remove="' + esc(student.id) + '"') : '') + '</div>').join('') ||
          empty('Lớp chưa có thành viên.'))) + '</div>';
    if (!open) return;
    root.querySelector('[data-copy]').onclick = () => run(root.querySelector('[data-copy]'), async () => {
      await navigator.clipboard.writeText(entry.joinCode);
      feedback('Đã sao chép mã ' + entry.joinCode + '.');
    });
    root.querySelector('[data-rename]').onclick = () => dialog('Đổi tên lớp', field('Tên lớp', 'name', entry.name, 'text', 'required'),
      async (form) => {
        await updateClass('rename', entry.id, { name: value(form, 'name') });
        return refresh('Đã đổi tên lớp.');
      }, 'Lưu tên lớp');
    root.querySelector('[data-archive]').onclick = () => dialog('Lưu trữ ' + entry.name,
      '<p>Lớp dừng nhận thành viên và các tài nguyên riêng của lớp ngừng cấp quyền qua lớp này. Báo cáo được chốt.</p>',
      async () => {
        await updateClass('archive', entry.id);
        return refresh('Đã lưu trữ lớp.');
      }, 'Lưu trữ lớp', true);
    root.querySelector('[data-add]').onclick = () => {
      const available = data.students.filter((student) => !entry.studentIds.includes(student.id));
      if (!available.length) {
        dialog('Thêm sinh viên', empty('Mọi sinh viên đang hoạt động đều đã thuộc lớp.'));
        return;
      }
      dialog('Thêm sinh viên', select('Sinh viên', 'student', available.map((student) =>
        option(student.id, student.displayName + ' · ' + student.email)).join(''), 'required'), async (form) => {
        await updateClass('add', entry.id, { studentId: value(form, 'student') });
        return refresh('Đã thêm sinh viên.');
      }, 'Thêm vào lớp');
    };
    root.querySelectorAll('[data-remove]').forEach((control) => {
      control.onclick = () => dialog('Gỡ sinh viên khỏi lớp',
        '<p>Giảng viên ngừng xem tiến độ của sinh viên này qua lớp ' + esc(entry.name) + '.</p>',
        async () => {
          await updateClass('remove', entry.id, { studentId: control.dataset.remove });
          return refresh('Đã gỡ sinh viên khỏi lớp.');
        }, 'Gỡ khỏi lớp', true);
    });
    return;
  }
  root.innerHTML = heading('Quản lý lớp', 'Các lớp do bạn phụ trách.', button('Tạo lớp ＋', 'data-create', 'primary')) +
    '<div class="filters">' + field('Tìm', 'search', params.get('q'), 'search', 'placeholder="Nhập tên lớp…"') +
    select('Lọc', 'status', option('', 'Tất cả trạng thái') + option('open', 'Đang mở', params.get('status')) +
      option('archived', 'Đã lưu trữ', params.get('status'))) + '</div><section class="panel"><h2>Danh sách</h2><div data-records></div></section>';
  const search = root.querySelector('[name=search]');
  const filter = root.querySelector('[name=status]');
  function rows() {
    root.querySelector('[data-records]').innerHTML = data.classes.filter((group) =>
      filterText(group.name).includes(filterText(search.value)) && (!filter.value || group.status === filter.value)).map((group) =>
      '<div class="record"><div><strong>' + esc(group.name) + '</strong>' + small(group.students.length + ' sinh viên') + '</div>' +
      labelled('Mã tham gia', group.status === 'open' ? '<code>' + esc(group.joinCode) + '</code>' : '—') + classState(group.status) +
      link('teacher-class-management', 'Xem lớp', { class: group.id }) + '</div>').join('') ||
      empty(data.classes.length ? 'Không có lớp khớp bộ lọc.' : 'Bạn chưa tạo lớp nào.');
  }
  search.oninput = rows;
  filter.onchange = rows;
  rows();
  root.querySelector('[data-create]').onclick = () => dialog('Tạo lớp', field('Tên lớp', 'name', '', 'text', 'required'),
    async (form) => {
      const created = await updateClass('create', '', { name: value(form, 'name') });
      return () => location.assign(href('teacher-class-management', { class: created.id }));
    }, 'Tạo lớp');
}

async function report(root) {
  const { classes: entries } = await teacherClasses();
  const classId = params.get('class') || entries[0]?.id;
  const studentId = params.get('student');
  const systemId = params.get('system');
  root.innerHTML = heading('Tiến độ sinh viên', 'Theo dõi số cơ quan đã thuộc, lượt ôn thẻ và kết quả trắc nghiệm.');
  if (!classId) {
    root.innerHTML += article('Lớp học', empty('Tạo lớp để xem tiến độ sinh viên.') + link('teacher-class-management', 'Quản lý lớp'));
    return;
  }
  const data = await teacherProgress(classId, studentId);
  root.innerHTML += '<form class="filters" method="get">' +
    select('Lớp', 'class', options(entries, classId, 'name')) +
    select('Sinh viên', 'student', option('', 'Tất cả sinh viên') + options(data.students, studentId, 'displayName')) +
    select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems, systemId)) +
    '<button class="primary">Áp dụng</button></form>' +
    (data.archivedAt ? '<p class="notice">Báo cáo chốt ngày ' + date(data.archivedAt) + '.</p>' : '') +
    (data.rows.length ? '<div class="stack">' + data.rows.map((row) => {
      const attempts = row.attempts.filter((entry) => !systemId || entry.systemId === systemId);
      const reviews = row.reviews.filter((entry) => !systemId || entry.systemId === systemId);
      const selected = row.systems.find((entry) => entry.id === systemId) || row.aggregate;
      return article(row.displayName, '<div class="grid two">' + progressLine(selected) +
        '<div><strong>Thẻ ghi nhớ</strong>' + (reviews.length ? reviews.map((entry) =>
          small(entry.title + ' · ' + entry.known + '/' + entry.total + ' đã thuộc')).join('') : small('Chưa có lượt ôn')) + '</div></div>' +
        '<details><summary>Trắc nghiệm · ' + (attempts.length ? attempts[0].correct + '/' + attempts[0].total + ' câu đúng gần nhất' : 'Chưa có lượt làm') +
        '</summary>' + (attempts.map((entry) => '<div class="record"><strong>' + esc(entry.title) + '</strong><span>' +
          entry.correct + '/' + entry.total + ' câu đúng</span>' + small(date(entry.submittedAt)) + '</div>').join('') || empty('Chưa có dữ liệu.')) + '</details>');
    }).join('') + '</div>' : article('Thành viên', empty('Lớp chưa có thành viên.')));
  root.querySelector('[name=class]').onchange = (event) => location.assign(href('teacher-student-progress', {
    class: event.target.value, system: systemId
  }));
}

async function listing(root, type) {
  const data = await teacherContent(type);
  root.innerHTML = heading(type === 'organ' ? 'Quản lý mô hình' : titles[type], 'Học liệu do bạn phụ trách.',
    link(pages[type], 'Tạo ' + nouns[type] + ' ＋', { new: '1' }, 'primary')) +
    '<div class="filters">' + field('Tìm học liệu', 'search', '', 'search', 'placeholder="Nhập tiêu đề…"') +
    select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems)) +
    select('Trạng thái', 'status', option('', 'Tất cả trạng thái') + ['draft', 'pending', 'rejected', 'published', 'archived']
      .map((key) => option(key, stateLabels[key])).join('')) +
    '</div><section class="panel"><h2>Danh sách học liệu</h2><div data-records></div></section>';
  const search = root.querySelector('[name=search]');
  const system = root.querySelector('[name=system]');
  const status = root.querySelector('[name=status]');
  function rows() {
    root.querySelector('[data-records]').innerHTML = data.entries.map((entry) => ({
      ...entry, view: entry.working || entry.published, status: entry.archivedAt ? 'archived' : (entry.working || entry.published)?.state
    })).filter(({ view, status: current }) => view && (!status.value || current === status.value) &&
      (!system.value || view.systemId === system.value) && filterText(view.title).includes(filterText(search.value)))
      .map(({ view, id, status: current, published }) =>
        '<div class="record"><div><strong>' + esc(view.title) + '</strong>' + small(data.systems.find((entry) => entry.id === view.systemId)?.nameVi) + '</div>' +
        labelled('Phạm vi', view.visibility === 'class' ? 'Theo lớp' : 'Công khai') +
        '<div>' + state(current) + (published && current !== 'published' ? small('Có bản đang công bố') : '') + '</div>' +
        link(pages[type], current === 'archived' || current === 'pending' ? 'Xem' : 'Biên tập', { edit: id }) + '</div>').join('') ||
      empty(data.entries.length ? 'Không có học liệu khớp bộ lọc.' : 'Chưa có học liệu. Tạo bản đầu tiên để bắt đầu.');
  }
  search.oninput = rows;
  system.onchange = status.onchange = rows;
  rows();
}

const textField = (form, name) => form.elements.namedItem(name)?.value?.trim() || '';
const languageScope = (scope) => scope === 'class' ? 'Theo lớp' : 'Công khai';
const blankScope = () => ({ visibility: 'public', classIds: [] });

function scopeFields(data, scope) {
  return select('Phạm vi hiển thị', 'visibility', option('public', 'Công khai', scope.visibility) + option('class', 'Theo lớp', scope.visibility)) +
    '<fieldset data-class-scope' + (scope.visibility === 'class' ? '' : ' hidden') + '><legend>Lớp được cấp quyền</legend>' +
    (data.classes.filter((entry) => entry.status === 'open').map((entry) => '<label class="check"><input type="checkbox" name="classId" value="' +
      esc(entry.id) + '"' + (scope.classIds?.includes(entry.id) ? ' checked' : '') + '> ' + esc(entry.name) + '</label>').join('') ||
      '<small>Tạo một lớp đang mở để cấp quyền.</small>') + '</fieldset>';
}

function readScope(container) {
  return {
    visibility: container.querySelector('[name=visibility]').value,
    classIds: [...container.querySelectorAll('[name=classId]:checked')].map((input) => input.value)
  };
}

function organChoices(data, system, selected, none = 'Chọn cơ quan') {
  return option('', none) + options(data.organs.filter((entry) => belongs(entry, system)), selected);
}

function mediaEditor(data, resource, svg = false) {
  const entries = Object.entries(mediaTypes).filter(([key]) => svg ? key === 'svg' : key !== 'theory');
  return (svg ? '<input type="hidden" name="kind" value="svg">' :
    select('Loại tài nguyên', 'kind', entries.map(([key, label]) => option(key, label, resource.kind)).join(''))) +
    select('Tài nguyên thư viện', 'assetId', option('', 'Dùng URL HTTPS') +
      options(data.assets.filter((asset) => asset.kind === resource.kind), resource.assetId, 'title')) +
    field('Tên tài nguyên', 'mediaTitle', resource.title) +
    field('URL tệp hoặc phương tiện (HTTPS)', 'url', resource.assetId ? '' : resource.url, 'url') +
    '<div class="grid two">' + field('Tác giả', 'author', resource.author) + field('Giấy phép', 'license', resource.license) + '</div>' +
    field('URL nguồn (HTTPS)', 'mediaSource', resource.sourceUrl, 'url') +
    field('Mô tả thay thế', 'altText', resource.altText) +
    (resource.kind === 'model' ? field('Tên node hoặc mesh (tùy chọn)', 'meshName', resource.meshName) : '') +
    '<div data-scope>' + scopeFields(data, resource) + '</div>';
}

function readMedia(container, fallback) {
  const read = (name) => container.querySelector('[name=' + name + ']')?.value.trim() || '';
  return {
    id: fallback.id, kind: read('kind'), assetId: read('assetId'), title: read('mediaTitle'), url: read('url'),
    author: read('author'), license: read('license'), sourceUrl: read('mediaSource'), altText: read('altText'),
    meshName: read('meshName') || (read('kind') === 'model' ? fallback.meshName : ''), ...readScope(container)
  };
}

function editorPreview(type, input, data) {
  const text = (label, value) => value ? '<p><strong>' + esc(label) + '</strong> ' + esc(value) + '</p>' : '';
  if (type === 'organ') return text('Vị trí', input.location) + text('Chức năng', input.function) + text('Cấu tạo', input.anatomy) +
    (input.resources.length ? input.resources.map((entry, index) => {
      const asset = data.assets.find((asset) => asset.id === entry.assetId);
      const url = safeUrl(asset?.path || entry.url, Boolean(asset));
      const title = entry.title || asset?.title || mediaTypes[entry.kind];
      const alt = entry.altText || asset?.altText || title;
      let media = '';
      if (url && ['image', 'svg'].includes(entry.kind)) {
        media = '<img class="lesson-image" src="' + esc(url) + '" alt="' + esc(alt) + '">';
      } else if (url && entry.kind === 'model') {
        media = '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage><p>Chọn tải để xem mô hình.</p></div>' +
          '<div class="viewer-controls" data-organ-controls>' + button('Tải mô hình 3D', 'data-preview-model="' + index + '"', 'selected') + '</div></div>';
      } else if (url) {
        media = '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Mở tài nguyên ↗</a>';
      }
      return '<section class="preview-item"><h3>' + esc(title) + '</h3>' + small(languageScope(entry.visibility)) + media + '</section>';
    }).join('') : empty('Chưa gắn tài nguyên.'));
  if (type === 'visual') return diagramPreview(input, data);
  if (type === 'quiz') return input.questions.map((entry) => '<section class="preview-item"><strong>' + esc(entry.promptVi) + '</strong><ol type="A">' +
    entry.options.map(({ id, label }) => '<li>' + esc(label) + (id === entry.correctOptionId ? ' · Đáp án đúng' : '') + '</li>').join('') +
    '</ol>' + text('Giải thích', entry.explanationVi) + '</section>').join('') || empty('Chưa có câu hỏi.');
  return input.cards.map((entry) => '<section class="preview-item">' + text('Mặt trước', entry.front) +
    text('Mặt sau', entry.back) + '</section>').join('') || empty('Chưa có thẻ.');
}

function diagramPreview(input, data) {
  const asset = data.assets.find((entry) => entry.id === input.svg.assetId);
  const url = safeUrl(asset?.path || input.svg.url, Boolean(asset));
  if (!url) return empty('Chọn sơ đồ SVG để xem trước.');
  return '<div class="diagram" data-diagram><img alt="' + esc(input.svg.altText || asset?.altText || 'Sơ đồ') + '" src="' + esc(url) + '">' +
    input.annotations.map((pin, index) => {
      const x = Number(pin.x);
      const y = Number(pin.y);
      if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return '';
      return '<button type="button" class="hotspot" style="left:' + x * 100 + '%;top:' + y * 100 + '%" title="' +
        esc(pin.labelVi) + '" data-preview-pin="' + index + '" aria-label="' + esc(pin.labelVi || 'Chú thích ' + (index + 1)) + '">' + (index + 1) + '</button>';
    }).join('') + '</div>';
}

function collectionEditor(type, row, index, data, system) {
  const organ = select('Cơ quan', 'rowOrgan', organChoices(data, system, row.organId, type === 'visual' ? 'Chọn cơ quan' : 'Không bắt buộc'));
  if (type === 'visual') return organ + field('Nhãn chú thích', 'labelVi', row.labelVi) + '<div class="grid two">' +
    field('Vị trí X (0–1)', 'x', row.x, 'number', 'min="0" max="1" step="any"') +
    field('Vị trí Y (0–1)', 'y', row.y, 'number', 'min="0" max="1" step="any"') + '</div>';
  if (type === 'flash') return organ + textarea('Mặt trước', 'front', row.front, 'rows="2"') + textarea('Mặt sau', 'back', row.back, 'rows="2"');
  return organ + textarea('Câu hỏi', 'promptVi', row.promptVi, 'rows="2"') +
    row.options.map((option) => field('Phương án ' + option.id, 'option' + option.id, option.label)).join('') +
    select('Đáp án đúng', 'correct', option('', 'Chọn đáp án') + row.options.map(({ id }) => option(id, id, row.correctOptionId)).join('')) +
    textarea('Giải thích', 'explanationVi', row.explanationVi, 'rows="2"');
}

function newRow(type) {
  if (type === 'organ') return { kind: 'image', ...blankScope() };
  if (type === 'visual') return { organId: '', labelVi: '', x: .5, y: .5 };
  if (type === 'flash') return { organId: '', front: '', back: '' };
  return { organId: '', promptVi: '', explanationVi: '', correctOptionId: '', options: [...'ABCD'].map((id) => ({ id, label: '' })) };
}

async function editor(root, type) {
  const id = params.get('edit');
  const data = await teacherContent(type, id);
  const entity = id ? data.entries[0] : null;
  const base = entity?.working || entity?.published;
  const editable = !entity?.archivedAt && base?.state !== 'pending';
  const listPage = type === 'organ' ? 'teacher-anatomy-manage' : pages[type];
  const lessonOrgan = data.organs.find((entry) => entry.id === params.get('organ'));
  const draft = {
    title: lessonOrgan?.nameVi || '', systemId: params.get('system') || lessonOrgan?.systemId || data.systems[0].id,
    organId: lessonOrgan?.id || '', proposedName: '', location: '', function: '', anatomy: '', sourceUrl: '',
    resources: [], annotations: [], questions: [], cards: [], ...blankScope(), ...structuredClone(base ?? {}),
    svg: structuredClone(base?.svg || { kind: 'svg', ...blankScope() })
  };
  const key = { organ: 'resources', visual: 'annotations', quiz: 'questions', flash: 'cards' }[type];
  const rowName = { organ: 'Tài nguyên', visual: 'Chú thích', quiz: 'Câu hỏi', flash: 'Thẻ' }[type];
  const action = (name, label, danger) => dialog(label, '<p>' + esc(draft.title) + '</p>', async () => {
    await teacherContentAction(type, id, name, base.updatedAt);
    return () => location.assign(href(name === 'archive' ? listPage : pages[type], name === 'archive' ? {} : { edit: id }));
  }, label, danger);
  let dirty = false;
  const leave = (event) => {
    if (dirty) event.preventDefault();
  };
  window.addEventListener('beforeunload', leave);

  function render() {
    root.innerHTML = link(listPage, 'Về danh sách') + heading(titles[type], draft.title, base ? state(entity?.archivedAt ? 'archived' : base.state) : '', type === 'organ' ? 'literary' : '') +
      (base?.reviewReason ? '<p class="notice bad">' + esc(base.reviewReason) + '</p>' : '') +
      (!editable ? '<p class="notice">' + (entity.archivedAt ? 'Bản lưu trữ chỉ có thể xem.' : 'Bản đang chờ quản trị viên duyệt.') + '</p>' : '') +
      '<form novalidate><div class="editor-grid"><section class="panel"><h2>Thông tin học liệu</h2>' +
      '<fieldset ' + (editable ? '' : 'disabled') + '>' +
      field('Tiêu đề', 'title', draft.title, 'text', 'required') +
      select('Hệ cơ quan', 'system', options(data.systems, draft.systemId)) +
      (type === 'organ' ? select('Cơ quan', 'organ', organChoices(data, draft.systemId, draft.organId, 'Đề xuất cơ quan mới')) +
        (draft.organId ? '' : field('Tên cơ quan đề xuất', 'proposedName', draft.proposedName)) +
        textarea('Vị trí', 'location', draft.location, 'rows="2"') + textarea('Chức năng', 'function', draft.function, 'rows="2"') +
        textarea('Cấu tạo', 'anatomy', draft.anatomy, 'rows="3"') + field('URL nguồn lý thuyết (HTTPS)', 'sourceUrl', draft.sourceUrl, 'url') : '') +
      (type === 'visual' ? '<div class="editor-row" data-svg><h3>Sơ đồ nguồn</h3>' + mediaEditor(data, draft.svg, true) + '</div>' : '') +
      '<div class="editor-rows">' + draft[key].map((entry, index) =>
        '<fieldset class="editor-row" data-row="' + index + '"><legend>' + rowName + ' ' + (index + 1) + '</legend>' +
        (type === 'organ' ? mediaEditor(data, entry) : collectionEditor(type, entry, index, data, draft.systemId)) +
        '<div class="actions">' + (index > 0 ? button('Lên', 'data-move="-1" aria-label="Đưa ' + rowName.toLowerCase() + ' ' + (index + 1) + ' lên"') : '') +
        (index < draft[key].length - 1 ? button('Xuống', 'data-move="1" aria-label="Đưa ' + rowName.toLowerCase() + ' ' + (index + 1) + ' xuống"') : '') +
        button('Xóa', 'data-remove-row') + '</div></fieldset>').join('') + '</div>' +
      button('Thêm ' + rowName.toLowerCase(), 'data-add-row') + '</fieldset></section>' +
      '<aside class="panel editor-aside"><h2>Phạm vi hiển thị</h2><fieldset data-main-scope ' + (editable ? '' : 'disabled') + '>' + scopeFields(data, draft) +
      '</fieldset><p class="muted">Sinh viên xem phiên bản đã được quản trị viên duyệt.</p>' + formError +
      '<div class="actions">' + button('Xem trước', 'data-preview') +
      (editable ? '<button type="submit" name="saveAction" value="draft">Lưu bản nháp</button><button class="primary" type="submit" name="saveAction" value="send">Gửi duyệt</button>' : '') +
      (base?.state === 'pending' && !entity.archivedAt ? button('Rút yêu cầu', 'data-withdraw') : '') +
      (id && entity.working && !entity.publishedVersionId && editable ? button('Lưu trữ', 'data-archive', 'danger-outline') : '') +
      '</div>' + (type === 'visual' ? '<div data-live-preview></div>' : '') + '</aside></div></form>';

    const form = root.querySelector('form');
    const saveInput = () => {
      Object.assign(draft, { title: textField(form, 'title'), systemId: textField(form, 'system'), ...readScope(form.querySelector('[data-main-scope]')) });
      if (type === 'organ') {
        const organId = textField(form, 'organ');
        Object.assign(draft, { organId, proposedName: textField(form, 'proposedName') || draft.proposedName,
          location: textField(form, 'location'), function: textField(form, 'function'), anatomy: textField(form, 'anatomy'), sourceUrl: textField(form, 'sourceUrl') });
      }
      if (type === 'visual') draft.svg = readMedia(form.querySelector('[data-svg]'), draft.svg);
      draft[key] = [...form.querySelectorAll('[data-row]')].map((container, index) => {
        const row = draft[key][index];
        if (type === 'organ') return readMedia(container, row);
        const read = (name) => container.querySelector('[name=' + name + ']')?.value.trim() || '';
        const organId = read('rowOrgan');
        if (type === 'visual') return { id: row.id, organId, labelVi: read('labelVi'), x: read('x'), y: read('y') };
        if (type === 'flash') return { id: row.id, organId, front: read('front'), back: read('back') };
        return { id: row.id, organId, promptVi: read('promptVi'), explanationVi: read('explanationVi'), correctOptionId: read('correct'),
          options: [...'ABCD'].map((id) => ({ id, label: read('option' + id) })) };
      });
    };
    form.oninput = () => { dirty = true; };
    form.onchange = (event) => {
      if (event.target.name === 'visibility') {
        event.target.closest('[data-main-scope], [data-scope]').querySelector('[data-class-scope]').hidden = event.target.value !== 'class';
      }
      if (['system', 'organ', 'kind'].includes(event.target.name)) {
        saveInput();
        if (event.target.name === 'kind') draft.resources[Number(event.target.closest('[data-row]').dataset.row)].assetId = '';
        const changed = event.target.name;
        const row = event.target.closest('[data-row]')?.dataset.row;
        render();
        const container = row === undefined ? root : root.querySelector('[data-row="' + row + '"]');
        container.querySelector('[name=' + changed + ']')?.focus();
      }
      if (type === 'visual') refreshPreview();
    };
    root.querySelector('[data-add-row]').onclick = () => {
      saveInput();
      draft[key].push(newRow(type));
      dirty = true;
      render();
      root.querySelector('[data-row]:last-child input, [data-row]:last-child select')?.focus();
    };
    root.querySelectorAll('[data-remove-row], [data-move]').forEach((control) => {
      control.onclick = () => {
        const index = Number(control.closest('[data-row]').dataset.row);
        const change = () => {
          saveInput();
          const [row] = draft[key].splice(index, 1);
          if (control.dataset.move) draft[key].splice(index + Number(control.dataset.move), 0, row);
          dirty = true;
          render();
          root.querySelector('[data-add-row]').focus();
        };
        if (control.dataset.move) change();
        else dialog('Xóa ' + rowName.toLowerCase(), '<p>Mục này sẽ được gỡ khỏi bản đang soạn.</p>', async () => change, 'Xóa', true);
      };
    });
    function refreshPreview() {
      if (type !== 'visual') return;
      saveInput();
      const preview = root.querySelector('[data-live-preview]');
      preview.innerHTML = '<h3>Xem trước sơ đồ</h3>' + diagramPreview(draft, data) +
        '<small>Kéo điểm trên sơ đồ hoặc nhập tọa độ ở biểu mẫu.</small>';
      preview.querySelectorAll('[data-preview-pin]').forEach((pin) => {
        const index = Number(pin.dataset.previewPin);
        pin.onclick = () => root.querySelector('[data-row="' + index + '"] [name=labelVi]')?.focus();
        if (!editable) return;
        pin.onpointerdown = (event) => {
          pin.setPointerCapture(event.pointerId);
          const rect = pin.parentElement.getBoundingClientRect();
          pin.onpointermove = (move) => {
            const clamp = (number) => Math.round(Math.min(1, Math.max(0, number)) * 1000) / 1000;
            const x = clamp((move.clientX - rect.left) / rect.width);
            const y = clamp((move.clientY - rect.top) / rect.height);
            const row = form.querySelector('[data-row="' + index + '"]');
            row.querySelector('[name=x]').value = x;
            row.querySelector('[name=y]').value = y;
            pin.style.left = x * 100 + '%';
            pin.style.top = y * 100 + '%';
            dirty = true;
          };
          pin.onpointerup = pin.onpointercancel = () => { pin.onpointermove = null; };
        };
      });
    }
    refreshPreview();
    root.querySelector('[data-preview]').onclick = () => {
      saveInput();
      const preview = dialog(draft.title || 'Xem trước học liệu', editorPreview(type, draft, data));
      preview.querySelectorAll('[data-preview-model]').forEach((control) => {
        control.onclick = () => run(control, async () => {
          const entry = draft.resources[Number(control.dataset.previewModel)];
          const asset = data.assets.find((asset) => asset.id === entry.assetId);
          const { mountOrganModel } = await import('./role-viewer.js');
          await mountOrganModel(control.closest('.viewer'), {
            ...entry, url: safeUrl(asset?.path || entry.url, Boolean(asset)), meshName: entry.meshName || asset?.meshName
          });
        });
      });
    };
    root.querySelector('[data-withdraw]')?.addEventListener('click', () => action('withdraw', 'Rút yêu cầu duyệt', false));
    root.querySelector('[data-archive]')?.addEventListener('click', () => action('archive', 'Lưu trữ bản nháp', true));
    form.onsubmit = (event) => {
      event.preventDefault();
      saveInput();
      run(event.submitter, async () => {
        const sending = event.submitter?.value === 'send';
        const result = await saveContent(type, id, draft, base?.updatedAt, sending);
        dirty = false;
        const destination = href(pages[type], { edit: result.id });
        if (result.id === id) location.reload();
        else location.assign(destination);
      }, form.querySelector('.form-message'));
    };
  }
  render();
}

export const teacherPages = {
  'teacher-dashboard': dashboard,
  'teacher-class-management': classes,
  'teacher-student-progress': report,
  'teacher-anatomy-manage': (root) => listing(root, 'organ'),
  'teacher-organ-editor': (root) => editor(root, 'organ'),
  'teacher-visual-builder': (root) => params.has('edit') || params.has('new') ? editor(root, 'visual') : listing(root, 'visual'),
  'teacher-quiz-builder': (root) => params.has('edit') || params.has('new') ? editor(root, 'quiz') : listing(root, 'quiz'),
  'teacher-flashcard-builder': (root) => params.has('edit') || params.has('new') ? editor(root, 'flash') : listing(root, 'flash')
};
