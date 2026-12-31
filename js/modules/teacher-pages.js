
import * as ui from './role-ui.js';
import { svgRegionIds } from './atlas-regions.js';
import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { modelMeshNodes, modelUploadLimitMb, validateModelFile } from './model-uploads.js';
import { isModelResource, modelOverview, modelViewer } from './organ-model-media.js';
import { belongs, contentPages, getOrgan3DPartLabel, getQuiz3DModel, listOrgan3DModels, listSeparable3DOrgans,
  mediaTypes, safeUrl, stateLabels, teacherContent, teacherMaterials, saveContent,
  teacherContentAction } from './role-content.js';
import { library } from './teacher-library.js';
import { assignments, table, teacherAssignmentRows } from './assignment-pages.js';
import { teacherAssignments } from './role-assignments.js';
import { proposals } from './teacher-proposals.js';
import { teachingPreview } from './teaching-preview.js';
import { teacherDashboard, teacherClasses, teacherProgress, updateClass } from './role-learning.js';
import {
  formatReminderFeedback, remindAtRiskStudents,
  teacherAtRiskStudents, teacherExportStudentCsv
} from './teacher-analytics.js';
import { openBulkImportDialog } from './teacher-import.js';
import { check, newId } from '../api.js';

const { esc, href, link, button, badge, heading, empty, field, select, option, options, textarea,
  params, value, dialog, feedback, run, formError, statusColor, filterText, date, progressLine } = ui;
const pages = contentPages;
const titles = { organ: 'Biên tập học liệu', visual: 'Dựng học liệu SVG', quiz: 'Soạn trắc nghiệm', flash: 'Soạn thẻ ghi nhớ' };
const nouns = { organ: 'bài cơ quan', visual: 'sơ đồ', quiz: 'bộ trắc nghiệm', flash: 'nhóm thẻ' };
const state = (status) => badge(stateLabels[status] || status, statusColor(status));
const classState = (status) => status === 'open' ? badge('Đang mở', 'good') : badge('Đã lưu trữ', 'info');
const small = (text) => '<small>' + esc(text) + '</small>';
const article = (title, inner, style = '') => '<section class="panel ' + style + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
const labelled = (label, content) => '<div class="record-field"><small>' + esc(label) + '</small>' + content + '</div>';

const percent = (value, total) => total ? Math.round(100 * value / total) + '%' : '—';

function classMetrics(rows, assignments, systemId = '') {
  const levels = rows.map((row) => systemId ? row.systems.find((system) => system.id === systemId) : row.aggregate).filter((row) => row?.total);
  const attempts = rows.flatMap((row) => row.attempts.filter((attempt) => attempt.total && (!systemId || attempt.systemId === systemId)));
  const progress = assignments.filter((entry) => entry.assignedAt && (!systemId || entry.items.some((item) =>
    item.systemId === systemId || item.systemIds?.includes(systemId))))
    .flatMap((entry) => entry.students);
  return {
    memorized: percent(levels.reduce((value, row) => value + row.known / row.total, 0), levels.length),
    score: percent(attempts.reduce((value, row) => value + row.correct / row.total, 0), attempts.length),
    completion: percent(progress.filter((student) => student.status === 'complete').length, progress.length)
  };
}

function renderAtRiskBadges(item) {
  const tags = [];
  if (item.overdueItems.length) tags.push(badge('Quá hạn chưa hoàn thành', 'bad'));
  if (item.dueSoonItems.length) {
    const has24h = item.dueSoonItems.some((entry) => entry.within24h);
    tags.push(badge(has24h ? 'Sắp đến hạn ≤ 24 giờ' : 'Sắp đến hạn 24–48 giờ', has24h ? 'bad' : 'warn'));
  }
  if (item.lowQuizItems.length) tags.push(badge('Điểm trắc nghiệm thấp', 'warn'));
  return '<div class="at-risk-badges">' + tags.join('') + '</div>';
}

const riskDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const riskScore = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

function renderAtRiskDetails(item) {
  const task = (entry) => entry.title + ' · ' + entry.completed + '/' + entry.total + ' mục · Hạn ' + riskDate.format(new Date(entry.dueAt));
  const lines = [
    ...item.overdueItems.map((entry) => 'Quá hạn · ' + task(entry)),
    ...item.dueSoonItems.map((entry) => (entry.within24h ? 'Còn ≤ 24 giờ · ' : 'Còn 24–48 giờ · ') + task(entry)),
    ...item.lowQuizItems.map((entry) => {
      const score = riskScore.format(entry.scorePercent);
      const threshold = riskScore.format(entry.threshold);
      const comparison = score === threshold ? 'Dưới ngưỡng ' + threshold + '%' : score + '% · Ngưỡng ' + threshold + '%';
      return 'Trắc nghiệm · ' + entry.title + ' · ' + entry.correct + '/' + entry.total + ' câu đúng · ' + comparison;
    })
  ];
  return '<div class="at-risk-detail">' + lines.map(small).join('') + '</div>';
}

function mountAtRiskSection(container, allItems, { classes = [], classId = '', systemId = '', assignmentId = '' } = {}) {
  if (!container) return;
  if (!allItems.length) {
    container.innerHTML = article('Sinh viên cần chú ý', empty('Chưa có sinh viên cần chú ý trong phạm vi hiện tại.'));
    return;
  }
  let activeReason = 'all';
  let activeClassId = '';

  function renderPanel() {
    const classScoped = activeClassId ? allItems.filter((entry) => entry.classId === activeClassId) : allItems;
    const counts = {
      all: classScoped.length,
      due_soon: classScoped.filter((entry) => entry.reasons.includes('due_soon')).length,
      overdue: classScoped.filter((entry) => entry.reasons.includes('overdue')).length,
      low_quiz: classScoped.filter((entry) => entry.reasons.includes('low_quiz')).length
    };
    const filtered = classScoped.filter((entry) => activeReason === 'all' || entry.reasons.includes(activeReason));
    const recipientCount = new Set(filtered.map((entry) => entry.studentId)).size;
    const filters = [
      ['all', 'Tất cả (' + counts.all + ')'],
      ['due_soon', 'Sắp đến hạn ≤ 48 giờ (' + counts.due_soon + ')'],
      ['overdue', 'Quá hạn (' + counts.overdue + ')'],
      ['low_quiz', 'Điểm trắc nghiệm dưới ngưỡng (' + counts.low_quiz + ')']
    ];
    const headers = ['Sinh viên', ...(!classId ? ['Lớp'] : []), 'Cảnh báo', 'Chi tiết'];
    const tableRows = filtered.map((item) => {
      const studentCell = link('teacher-student-progress', item.displayName, {
        class: item.classId, student: item.studentId, system: systemId, assignment: assignmentId
      }) + small(item.email);
      const badgeCell = renderAtRiskBadges(item);
      const detailCell = renderAtRiskDetails(item);
      return [studentCell, ...(!classId ? [esc(item.className)] : []), badgeCell, detailCell];
    });

    container.innerHTML = '<section class="panel at-risk-panel has-risks" data-at-risk-panel>' +
      '<div class="section-heading"><div><h2>Sinh viên cần chú ý</h2>' +
      small('Điểm được lấy từ lượt nộp gần nhất. Ngưỡng mặc định là 70% nếu nhiệm vụ chưa đặt điểm tối thiểu.') +
      '</div><div class="actions">' +
      button('Nhắc ' + recipientCount + ' sinh viên', 'data-bulk-remind' + (recipientCount ? '' : ' disabled'), 'primary') +
      '</div></div>' +
      '<div class="at-risk-controls">' +
      '<div class="segmented at-risk-filters" role="group" aria-label="Lọc nhóm sinh viên nguy cơ">' +
      filters.map(([key, label]) =>
        '<button type="button" class="' + (activeReason === key ? 'selected' : 'secondary') +
        '" data-risk-filter="' + key + '" aria-pressed="' + (activeReason === key ? 'true' : 'false') + '">' +
        esc(label) + '</button>'
      ).join('') + '</div>' +
      (classes.length > 1
        ? '<label class="at-risk-class-filter">Lớp<select data-risk-class>' +
          option('', 'Tất cả lớp đang mở') +
          classes.map((entry) => option(entry.id, entry.name, activeClassId)).join('') +
          '</select></label>'
        : '') +
      '</div>' +
      '<div data-at-risk-list>' +
      (tableRows.length
        ? table(headers, tableRows)
        : empty(activeReason === 'all'
          ? 'Lớp đã chọn hiện không có sinh viên cần chú ý.'
          : 'Chưa có sinh viên khớp bộ lọc.')) +
      '</div></section>';

    container.querySelectorAll('[data-risk-filter]').forEach((control) => {
      control.onclick = () => {
        activeReason = control.dataset.riskFilter;
        renderPanel();
        container.querySelector('[data-risk-filter="' + activeReason + '"]')?.focus();
      };
    });
    const classSelect = container.querySelector('[data-risk-class]');
    if (classSelect) {
      classSelect.onchange = () => {
        activeClassId = classSelect.value;
        renderPanel();
        container.querySelector('[data-risk-class]')?.focus();
      };
    }
    container.querySelector('[data-bulk-remind]').onclick = () => dialog('Nhắc sinh viên',
      '<p>Gửi thông báo trong ứng dụng cho ' + recipientCount + ' sinh viên theo bộ lọc hiện tại.</p>', async () => {
        const result = await remindAtRiskStudents({ classId: activeClassId || classId, systemId, assignmentId, reason: activeReason }, filtered);
        return () => feedback(formatReminderFeedback(result));
      }, 'Gửi lời nhắc');
  }

  renderPanel();
}

async function dashboard(root) {
  const [data, atRisk] = await Promise.all([teacherDashboard(), teacherAtRiskStudents()]);
  const pending = data.materials.filter((entry) => entry.working?.state === 'pending');
  const rejected = data.materials.filter((entry) => entry.working?.state === 'rejected');
  const proposals = data.suggestions.filter((entry) => entry.status === 'pending');
  const active = data.classes.flatMap((entry) => entry.assignments.filter((assignment) => assignment.state === 'active'));
  const upcoming = active.filter((entry) => Date.parse(entry.dueAt) - Date.now() <= 3 * 86400000);
  const cards = [
    ['Lớp đang mở', data.classes.length, 'teacher-class-management'],
    ['Sinh viên', new Set(data.classes.flatMap((entry) => entry.studentIds)).size, 'teacher-class-management'],
    ['Học liệu đã xuất bản', data.materials.filter((entry) => entry.published).length, 'teacher-library'],
    ['Học liệu chờ duyệt', pending.length, 'teacher-library', { status: 'pending' }],
    ['Đề xuất chưa xử lý', proposals.length, 'teacher-proposals', { status: 'pending' }],
    ['Nhiệm vụ đang hoạt động', active.length, 'teacher-assignments', { status: 'active' }]
  ];
  const rows = data.classes.map((entry) => {
    const metrics = classMetrics(entry.rows, entry.assignments);
    const review = new Map();
    for (const row of entry.rows) for (const system of row.systems) {
      if (system.total > system.known) review.set(system.nameVi, (review.get(system.nameVi) || 0) + system.total - system.known);
    }
    return [link('teacher-student-progress', entry.name, { class: entry.id }), metrics.memorized, metrics.completion, metrics.score,
      esc([...review].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name).join(', ') || '—')];
  });
  const taskLink = (label, page, title, query) => '<div class="record"><div><strong>' + esc(title) + '</strong>' + small(label) +
    '</div>' + link(page, 'Mở', query) + '</div>';
  const materialTask = (entry) => taskLink(stateLabels[entry.working.state], pages[entry.type], entry.working.title, { edit: entry.id });
  root.innerHTML = heading('Tổng quan giảng dạy', '') + '<div class="actions">' +
    link('teacher-library', 'Tạo học liệu', {}, 'primary') + link('teacher-class-management', 'Tạo lớp học', { new: '1' }) +
    link('teacher-assignments', 'Giao nhiệm vụ', { new: '1' }) + link(pages.organ, 'Mở Atlas giảng dạy') + '</div>' +
    '<div class="grid three teaching-statistics">' + cards.map(([label, number, page, query]) =>
      '<a class="panel statistic" href="' + esc(href(page, query)) + '"><strong>' + number + '</strong><span>' +
      esc(label) + '</span></a>').join('') + '</div>' +
    '<div data-at-risk-slot></div>' +
    article('Tiến độ theo lớp', rows.length ? table(['Lớp', 'Ghi nhớ trung bình', 'Hoàn thành nhiệm vụ', 'Điểm trắc nghiệm', 'Hệ cần ôn'], rows) :
      empty('Chưa có lớp đang mở.')) +
    article('Công việc cần xử lý', [
      ...proposals.map((entry) => taskLink('Đề xuất mới', 'teacher-proposals', entry.requestedName, { proposal: entry.id })),
      ...rejected.map(materialTask),
      ...upcoming.map((entry) => taskLink('Hạn ' + date(entry.dueAt), 'teacher-assignments', entry.title, { assignment: entry.id })),
      ...pending.map(materialTask)
    ].join('') || empty('Chưa có công việc cần xử lý.'));
  mountAtRiskSection(root.querySelector('[data-at-risk-slot]'), atRisk, { classes: data.classes });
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
    const tab = params.get('tab') || 'overview';
    const tabs = { overview: 'Tổng quan', members: 'Thành viên', assignments: 'Nhiệm vụ', materials: 'Học liệu', progress: 'Tiến độ' };
    check(Object.hasOwn(tabs, tab), 404, 'Không tìm thấy tab của lớp.');
    const top = link('teacher-class-management', 'Về danh sách lớp') + heading(entry.name, entry.students.length + ' sinh viên',
      '<div class="actions">' + classState(entry.status) + button('Xuất báo cáo (.csv)', 'data-export-class-csv') + '</div>') +
      '<nav class="segmented" aria-label="Chi tiết lớp">' + Object.entries(tabs).map(([key, name]) =>
        '<a class="button ' + (key === tab ? 'selected" aria-current="page' : 'secondary') + '" href="' +
        esc(href('teacher-class-management', { class: entry.id, tab: key })) + '">' + name + '</a>').join('') + '</nav>';
    const bindClassExport = () => {
      root.querySelector('[data-export-class-csv]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
        const exported = await teacherExportStudentCsv({ classId: entry.id });
        feedback('Đã xuất báo cáo CSV (' + exported.count + ' sinh viên): ' + exported.filename);
      }));
    };
    if (tab === 'assignments') {
      const tasks = await teacherAssignments();
      root.innerHTML = top + article('Nhiệm vụ của lớp', (open ? link('teacher-assignments', 'Giao nhiệm vụ', { new: '1', class: entry.id }, 'primary') : '') +
        teacherAssignmentRows(tasks.entries.filter((task) => task.classId === entry.id), tasks.groups));
      bindClassExport();
      return;
    }
    if (tab === 'materials') {
      const catalog = await teacherMaterials();
      const byClass = (scope) => scope?.visibility === 'class' && scope.classIds.includes(entry.id);
      const rows = catalog.entries.flatMap((item) => {
        const version = item.published;
        if (!version || item.archivedAt || version.visibility === 'class' && !byClass(version) ||
          (version.atlasScope || version.svg)?.visibility === 'class' && !byClass(version.atlasScope || version.svg)) return [];
        const preview = link(pages[item.type], 'Xem trước', { edit: item.id, preview: '1', published: '1' });
        if (byClass(version) || byClass(version.atlasScope || version.svg)) return [[esc(version.title), preview]];
        return (version.resources || []).filter(byClass).map((resource) => [esc(resource.title), preview]);
      });
      root.innerHTML = top + article('Học liệu dành riêng cho lớp', rows.length ? table(['Học liệu', ''], rows) :
        empty('Lớp chưa có học liệu riêng.'));
      bindClassExport();
      return;
    }
    if (tab === 'progress') {
      const report = await teacherProgress(entry.id);
      const score = classMetrics(report.rows, report.assignments);
      root.innerHTML = top + article('Tiến độ lớp', '<dl class="facts"><div><dt>Ghi nhớ trung bình</dt><dd>' +
        score.memorized + '</dd></div><div><dt>Điểm bài làm</dt><dd>' + score.score + '</dd></div><div><dt>Hoàn thành nhiệm vụ</dt><dd>' +
        score.completion + '</dd></div></dl><div class="actions">' +
        link('teacher-student-progress', 'Mở báo cáo chi tiết', { class: entry.id }) + '</div>');
      bindClassExport();
      return;
    }
    root.innerHTML = top + (tab === 'overview' ?
      article('Thông tin lớp', '<p class="body-copy">' + esc(entry.description) + '</p>' +
        (open ? field('Mã tham gia', 'joinCode', entry.joinCode, 'text', 'readonly') +
          '<div class="actions">' + button('Sao chép mã', 'data-copy') + button('Đổi tên', 'data-rename') +
          button('Lưu trữ lớp', 'data-archive', 'danger-outline') + '</div>' :
          '<p>Lớp đã lưu trữ ngày ' + date(entry.archivedAt) + '.</p>')) :
      article('Thành viên', field('Tìm thành viên', 'memberSearch', '', 'search') +
        (open ? button('Thêm sinh viên', 'data-add', 'primary') : '') +
        '<div data-members>' + (entry.students.length ? table(['Sinh viên', ''], entry.students.map((student) => [
          esc(student.displayName), open ? button('Gỡ khỏi lớp', 'data-remove="' + esc(student.id) + '"') : ''
        ])) : empty('Lớp chưa có thành viên.')) + '</div><p role="status" data-member-empty hidden>Không có thành viên khớp tìm kiếm.</p>'));
    bindClassExport();
    const searchMembers = root.querySelector('[name=memberSearch]');
    if (searchMembers) searchMembers.oninput = () => {
      const rows = [...root.querySelectorAll('[data-members] tbody tr')];
      rows.forEach((row) => {
        row.hidden = !filterText(row.querySelector('th').textContent).includes(filterText(searchMembers.value.trim()));
      });
      root.querySelector('[data-member-empty]').hidden = !rows.length || rows.some((row) => !row.hidden);
    };
    if (!open) return;
    root.querySelector('[data-copy]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
      await navigator.clipboard.writeText(entry.joinCode);
      feedback('Đã sao chép mã ' + entry.joinCode + '.');
    }));
    root.querySelector('[data-rename]')?.addEventListener('click', () => dialog('Chỉnh sửa thông tin lớp',
      field('Tên lớp', 'name', entry.name, 'text', 'required') + textarea('Mô tả', 'description', entry.description, 'rows="3"'),
      async (form) => {
        await updateClass('rename', entry.id, { name: value(form, 'name'), description: value(form, 'description') });
        return refresh('Đã sửa thông tin lớp.');
      }, 'Lưu thay đổi'));
    root.querySelector('[data-archive]')?.addEventListener('click', () => dialog('Lưu trữ ' + entry.name,
      '<p>Lớp dừng nhận thành viên và các tài nguyên riêng của lớp ngừng cấp quyền qua lớp này. Báo cáo được chốt.</p>',
      async () => {
        await updateClass('archive', entry.id);
        return refresh('Đã lưu trữ lớp.');
      }, 'Lưu trữ lớp', true));
    root.querySelector('[data-add]')?.addEventListener('click', () => {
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
    });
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
  const create = root.querySelector('[data-create]');
  create.onclick = () => {
    const id = newId();
    dialog('Tạo lớp', field('Tên lớp', 'name', '', 'text', 'required') + textarea('Mô tả', 'description', '', 'rows="3"'),
      async (form) => {
        const created = await updateClass('create', id, { name: value(form, 'name'), description: value(form, 'description') });
        return () => location.assign(href('teacher-class-management', { class: created.id }));
      }, 'Tạo lớp');
  };
  if (params.has('new')) create.click();
}

async function report(root) {
  const { classes: entries } = await teacherClasses();
  const classId = params.get('class') || entries[0]?.id;
  const studentId = params.get('student');
  const systemId = params.get('system');
  root.innerHTML = heading('Tiến độ sinh viên', 'Theo dõi số cơ quan đã thuộc, lượt ôn thẻ và kết quả trắc nghiệm.',
    classId ? button('Xuất báo cáo (.csv)', 'data-export-csv') : '');
  if (!classId) {
    root.innerHTML += article('Lớp học', empty('Tạo lớp để xem tiến độ sinh viên.') + link('teacher-class-management', 'Quản lý lớp'));
    return;
  }
  const assignmentId = params.get('assignment');
  const [data, teaching, atRisk] = await Promise.all([
    teacherProgress(classId, studentId),
    teacherAssignments(),
    studentId ? Promise.resolve(null) : teacherAtRiskStudents({
      classId, systemId: systemId || '', assignmentId: assignmentId || ''
    })
  ]);
  check(!systemId || data.systems.some((entry) => entry.id === systemId), 404, 'Không tìm thấy hệ cơ quan.');
  check(!assignmentId || data.assignments.some((entry) => entry.id === assignmentId), 404, 'Nhiệm vụ không thuộc lớp này.');
  const assignments = data.assignments.filter((entry) => !assignmentId || entry.id === assignmentId);
  const rows = data.rows.map((row) => ({
    ...row, attempts: row.attempts.filter((entry) => (!systemId || entry.systemId === systemId) &&
      (!assignmentId || entry.assignmentId === assignmentId)),
    reviews: row.reviews.filter((entry) => (!systemId || entry.systemId === systemId) && (!assignmentId || entry.assignmentId === assignmentId))
  }));
  root.innerHTML += '<form class="filters" method="get">' +
    select('Lớp', 'class', options(entries, classId, 'name')) +
    select('Sinh viên', 'student', option('', 'Tất cả sinh viên') + options(data.students, studentId, 'displayName')) +
    select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems, systemId)) +
    select('Nhiệm vụ', 'assignment', option('', 'Tất cả nhiệm vụ') + options(data.assignments, assignmentId, 'title')) +
    '<button class="primary">Áp dụng</button></form>' +
    (data.archivedAt ? '<p class="notice">Báo cáo chốt ngày ' + date(data.archivedAt) + '.</p>' : '');
  root.querySelector('[name=class]').onchange = (event) => location.assign(href('teacher-student-progress', {
    class: event.target.value, system: systemId
  }));
  root.querySelector('[data-export-csv]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
    const exported = await teacherExportStudentCsv({
      classId, studentId: studentId || '', systemId: systemId || '', assignmentId: assignmentId || ''
    });
    feedback('Đã xuất báo cáo CSV (' + exported.count + ' sinh viên): ' + exported.filename);
  }));
  if (!rows.length) {
    root.insertAdjacentHTML('beforeend', article('Thành viên', empty('Lớp chưa có thành viên.')));
    return;
  }
  const studentTasks = (id) => assignments.flatMap((assignment) => {
    const result = assignment.students.find((student) => student.id === id);
    return result ? [{ ...assignment, result, students: [result] }] : [];
  });
  if (studentId) {
    const row = rows[0];
    const levels = row.systems.filter((entry) => !systemId || entry.id === systemId);
    const level = systemId ? levels[0] : row.aggregate;
    const memorization = level ? '<p>Đã đánh dấu thuộc ' + level.known + ' cơ quan.</p>' :
      empty('Chưa có dữ liệu ghi nhớ cho hệ này trong báo cáo đã chốt.');
    const studyAgain = [...new Set(row.attempts.flatMap((entry) =>
      (entry.outcomes || []).filter((outcome) => !outcome.correct).map((outcome) => outcome.label)))].slice(0, 5);
    root.insertAdjacentHTML('beforeend', article(row.displayName, memorization + levels.map((entry) => progressLine(entry)).join('')) +
      article('Thẻ ghi nhớ và nội dung cần ôn', row.reviews.length ? table(['Nhóm thẻ', 'Đã thuộc', 'Cần ôn lại'], row.reviews.map((entry) =>
        [esc(entry.title), String(entry.known), String(entry.total - entry.known)])) : empty('Chưa có lượt ôn.')) +
      article('Lịch sử trắc nghiệm', row.attempts.length ? table(['Bài làm', 'Điểm', 'Ngày nộp'], row.attempts.map((entry) =>
        [esc(entry.title), entry.correct + '/' + entry.total, esc(date(entry.submittedAt))])) : empty('Chưa làm bài.')) +
      (studyAgain.length ? article('Câu hỏi cần ôn lại', '<ul>' + studyAgain.map((label) => '<li>' + esc(label) + '</li>').join('') + '</ul>') : '') +
      article('Tiến độ nhiệm vụ', teacherAssignmentRows(studentTasks(row.studentId), entries)));
    return;
  }
  const metrics = classMetrics(rows, assignments, systemId);
  const systems = data.systems.filter((entry) => !systemId || entry.id === systemId).map((system) => {
    const measures = rows.flatMap((row) => row.systems.filter((entry) => entry.id === system.id));
    return {
      nameVi: system.nameVi, known: measures.reduce((sum, row) => sum + row.known, 0),
      total: measures.reduce((sum, row) => sum + row.total, 0)
    };
  });
  const questions = new Map();
  for (const row of rows) {
    const seen = new Set();
    for (const attempt of row.attempts) {
      const versionId = attempt.versionId || attempt.outcomes?.[0]?.id.split(':')[0] || attempt.quizId;
      const run = JSON.stringify([versionId, attempt.assignmentId, attempt.itemId]);
      if (seen.has(run)) continue;
      seen.add(run);
      for (const outcome of attempt.outcomes || []) {
        const key = JSON.stringify([run, outcome.id]);
        const count = questions.get(key) || { label: outcome.label, organId: outcome.organId, systemId: attempt.systemId,
          title: attempt.title, versionNumber: attempt.versionNumber, assignmentId: attempt.assignmentId, wrong: 0, total: 0 };
        count.total++;
        if (!outcome.correct) count.wrong++;
        questions.set(key, count);
      }
    }
  }
  const choices = teaching.choices[classId] || [];
  const followUp = (entry) => {
    const scoped = choices.filter((choice) => choice.systemId === entry.systemId && !choice.resourceId);
    const preferred = scoped.find((choice) => choice.type === 'organ' && choice.organId === entry.organId) ||
      scoped.find((choice) => choice.type === 'flash' && choice.relatedOrganIds.includes(entry.organId)) ||
      scoped.find((choice) => choice.type === 'flash') || scoped.find((choice) => choice.type === 'organ');
    return preferred ? link('teacher-assignments', 'Soạn bài củng cố', {
      new: '1', class: classId, type: preferred.type, material: preferred.contentId, followup: '1'
    }) : '—';
  };
  const missed = [...questions.values()].filter((entry) => entry.wrong > 0)
    .sort((a, b) => b.wrong / b.total - a.wrong / a.total).slice(0, 5);
  root.insertAdjacentHTML('beforeend', article(data.className, '<dl class="facts">' + [
    ['Sinh viên', rows.length], ['Ghi nhớ trung bình', metrics.memorized === '—' ? 'Chưa có học liệu' : metrics.memorized],
    ['Điểm trắc nghiệm trung bình', metrics.score === '—' ? 'Chưa làm bài' : metrics.score],
    ['Hoàn thành nhiệm vụ', metrics.completion === '—' ? 'Chưa có dữ liệu' : metrics.completion]
  ].map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>') +
    (!data.archivedAt ? '<div data-at-risk-slot></div>' : '') +
    article('Ghi nhớ theo hệ', systems.map((entry) => progressLine(entry)).join('')) +
    article('Danh sách sinh viên', table(['Sinh viên', 'Ghi nhớ', 'Trắc nghiệm', 'Hoàn thành nhiệm vụ'], rows.map((row) => {
      const score = classMetrics([row], studentTasks(row.studentId), systemId);
      return [link('teacher-student-progress', row.displayName, { class: classId, student: row.studentId, system: systemId, assignment: assignmentId }),
        score.memorized, score.score, score.completion];
    }))) +
    article('Câu hỏi thường trả lời sai', missed.length ?
      '<p>Lấy lượt nộp cuối của mỗi sinh viên theo phiên bản bài và mục nhiệm vụ.</p>' +
      table(['Câu hỏi và bài', 'Sai / đã nộp', 'Chưa nộp', 'Củng cố'], missed.map((entry) => [
        esc(entry.label) + small([entry.title, entry.versionNumber && 'Bản ' + entry.versionNumber,
          assignments.find((task) => task.id === entry.assignmentId)?.title || 'Tự học'].filter(Boolean).join(' · ')),
        entry.wrong + '/' + entry.total + ' · ' + percent(entry.wrong, entry.total),
        String(rows.length - entry.total), followUp(entry)
      ])) : empty('Chưa có câu trả lời sai trong phạm vi đã chọn.')));
  if (!data.archivedAt && atRisk) {
    mountAtRiskSection(root.querySelector('[data-at-risk-slot]'), atRisk, {
      classId, systemId, assignmentId
    });
  }
}

async function listing(root, type) {
  const data = await teacherContent(type);
  root.innerHTML = heading(titles[type], 'Học liệu do bạn phụ trách.',
    link(pages[type], 'Tạo ' + nouns[type] + ' ＋', { new: '1', diagram: type === 'visual' ? '1' : '' }, 'primary')) +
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
const languageScope = (scope) => scope === 'class' ? 'Theo lớp' : 'Dùng chung cho sinh viên';
const blankScope = () => ({ visibility: 'students', classIds: [] });

function scopeFields(data, scope) {
  return select('Phạm vi hiển thị', 'visibility', option('students', 'Dùng chung cho sinh viên') +
    option('class', 'Chỉ các lớp được chọn', scope.visibility)) +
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

function uploadEditor(data, resource, index, editable) {
  const fileName = resource.file?.name || resource.upload.name;
  const statusId = 'glb-file-' + index;
  return '<p id="' + statusId + '" class="model-file-name" data-upload-name role="status">' +
    esc(fileName || 'Chưa chọn tệp.') + '</p>' +
    (editable ? '<div class="actions model-file-actions">' + button(fileName ? 'Thay tệp GLB' : 'Chọn tệp GLB',
      'data-open-glb aria-describedby="' + statusId + ' glb-help"') +
      '<input name="modelFile" type="file" accept=".glb,model/gltf-binary" hidden></div>' : '') +
    field('Tên mô hình', 'mediaTitle', resource.title) +
    textarea('Vị trí giải phẫu', 'modelLocation', resource.modelLocation, 'rows="2"') +
    textarea('Chức năng', 'modelFunction', resource.modelFunction, 'rows="3"') +
    '<div class="grid two">' + field('Tác giả', 'author', resource.author) + field('Giấy phép', 'license', resource.license) + '</div>' +
    field('URL nguồn mô hình (HTTPS, nếu có)', 'mediaSource', resource.sourceUrl, 'url') +
    '<div data-scope>' + scopeFields(data, resource) + '</div>';
}

function modelSetEditor(data, resource, editable, organId) {
  const wholeName = resource.file?.name || resource.upload?.name;
  const structures = data.organs.filter((organ) => organ.id === organId || organ.parentId === organId);
  const files = resource.partFiles.map((part) =>
    '<details class="document-attachment model-part-file" data-part-file open><summary>' +
    esc(part.file?.name || part.upload.name) + '</summary>' +
    part.meshes.map((mesh) => '<fieldset class="editor-row" data-mesh><legend>' +
      esc(mesh.sourceName) + ' · Mesh ' + (mesh.nodeIndex + 1) + '</legend>' +
      field('Tên bộ phận', 'meshLabel', mesh.name) +
      select('Cấu trúc giải phẫu', 'structureId', option('', 'Dùng định danh riêng của mesh') + options(structures, mesh.structureId)) +
      textarea('Vị trí giải phẫu', 'meshLocation', mesh.modelLocation, 'rows="2"') +
      textarea('Chức năng', 'meshFunction', mesh.modelFunction, 'rows="2"') + '</fieldset>').join('') +
    (editable ? button('Gỡ tệp bộ phận', 'data-remove-part-file') : '') + '</details>').join('');
  return field('Tên bộ mô hình', 'mediaTitle', resource.title) +
    '<h3>Mô hình nguyên vẹn</h3><p class="muted">Có thể thêm một GLB nguyên vẹn để hiển thị ở mức 0% và phát hoạt ảnh có sẵn.</p>' +
    (wholeName ? '<p class="model-file-name">' + esc(wholeName) + '</p>' : '') +
    (editable ? '<div class="actions model-file-actions">' +
      button(wholeName ? 'Thay GLB nguyên vẹn' : 'Chọn GLB nguyên vẹn', 'data-pick-whole') +
      (wholeName ? button('Gỡ GLB nguyên vẹn', 'data-remove-whole') : '') +
      '<input name="wholeFile" type="file" accept=".glb,model/gltf-binary" hidden></div>' : '') +
    '<h3>Tệp bộ phận</h3><p class="muted">Chọn nhiều tệp GLB cùng lúc. Khi xuất các tệp, dùng chung hệ tọa độ, gốc và tỷ lệ để ghép đúng vị trí.</p>' +
    (editable ? '<div class="actions model-file-actions">' + button('Chọn các tệp GLB bộ phận', 'data-pick-parts') +
      '<input name="partFiles" type="file" accept=".glb,model/gltf-binary" multiple hidden></div>' : '') +
    '<p class="form-message" role="alert" data-set-message hidden></p>' +
    (files || empty('Chưa có tệp bộ phận.')) +
    '<div class="grid two">' + field('Tác giả', 'author', resource.author) + field('Giấy phép', 'license', resource.license) + '</div>' +
    field('URL nguồn mô hình (HTTPS, nếu có)', 'mediaSource', resource.sourceUrl, 'url') +
    '<div data-scope>' + scopeFields(data, resource) + '</div>';
}

function mediaEditor(data, resource, embedded = false) {
  const entries = Object.entries(mediaTypes).filter(([key]) => key !== 'theory' &&
    (!embedded || key !== 'model' && (key !== 'animation' || key === resource.kind)));
  return (embedded && isModelResource(resource) ? '<input type="hidden" name="kind" value="' + esc(resource.kind) + '">' :
    select('Loại tài nguyên', 'kind', entries.map(([key, label]) => option(key, label, resource.kind)).join(''))) +
    select('Tài nguyên thư viện', 'assetId', option('', 'Dùng URL HTTPS') +
      options(data.assets.filter((asset) => asset.kind === resource.kind), resource.assetId, 'title')) +
    field('Tên tài nguyên', 'mediaTitle', resource.title) +
    field('URL tệp hoặc phương tiện (HTTPS)', 'url', resource.assetId ? '' : resource.url, 'url') +
    '<div class="grid two">' + field('Tác giả', 'author', resource.author) + field('Giấy phép', 'license', resource.license) + '</div>' +
    field('URL nguồn (HTTPS)', 'mediaSource', resource.sourceUrl, 'url') +
    field('Mô tả thay thế', 'altText', resource.altText) +
    (resource.kind === 'model' && !embedded ? field('Tên node hoặc mesh (tùy chọn)', 'meshName', resource.meshName) : '') +
    '<div data-scope>' + scopeFields(data, resource) + '</div>';
}

function readMedia(container, fallback) {
  const read = (name) => container.querySelector('[name=' + name + ']')?.value.trim() || '';
  if (fallback.partFiles) return {
    ...fallback, title: read('mediaTitle'), author: read('author'), license: read('license'),
    sourceUrl: read('mediaSource'), ...readScope(container),
    partFiles: [...container.querySelectorAll('[data-part-file]')].map((fileRow, index) => {
      const part = fallback.partFiles[index];
      const meshes = [...fileRow.querySelectorAll('[data-mesh]')].map((meshRow, meshIndex) => ({
        ...part.meshes[meshIndex],
        name: meshRow.querySelector('[name=meshLabel]').value.trim(),
        structureId: meshRow.querySelector('[name=structureId]').value,
        modelLocation: meshRow.querySelector('[name=meshLocation]').value.trim(),
        modelFunction: meshRow.querySelector('[name=meshFunction]').value.trim()
      }));
      return { ...part, meshes };
    })
  };
  if (fallback.upload) return {
    ...fallback, title: read('mediaTitle'), author: read('author'), license: read('license'),
    sourceUrl: read('mediaSource'), modelLocation: read('modelLocation'), modelFunction: read('modelFunction'), ...readScope(container)
  };
  return {
    id: fallback.id, kind: read('kind'), assetId: read('assetId'), title: read('mediaTitle'), url: read('url'),
    author: read('author'), license: read('license'), sourceUrl: read('mediaSource'), altText: read('altText'),
    meshName: read('meshName') || (read('kind') === 'model' ? fallback.meshName : ''), ...readScope(container)
  };
}

function editorPreview(type, input, data) {
  const text = (label, value) => value ? '<p><strong>' + esc(label) + '</strong> ' + esc(value) + '</p>' : '';
  if (type === 'organ') return text('Chức năng', input.function) + text('Cấu tạo', input.anatomy) +
    (input.resources.length ? input.resources.map((entry, index) => {
      const asset = data.assets.find((asset) => asset.id === entry.assetId);
      const url = safeUrl(asset?.path || entry.url, Boolean(asset));
      const title = entry.title || entry.file?.name || entry.upload?.name || asset?.title || mediaTypes[entry.kind];
      const alt = entry.altText || asset?.altText || title;
      let media = '';
      if (url && ['image', 'svg'].includes(entry.kind)) {
        media = '<img class="lesson-image" src="' + esc(url) + '" alt="' + esc(alt) + '">';
      } else if (isModelResource({ ...entry, url }) && (url || entry.file || entry.upload?.id || entry.partFiles?.length)) {
        media = modelViewer('data-preview-model="' + index + '"');
      } else if (entry.upload || entry.partFiles) {
        media = empty('Chọn tệp GLB để xem mô hình.');
      } else if (url) {
        media = '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Mở tài nguyên ↗</a>';
      }
      return '<section class="preview-item"><h3>' + esc(title) + '</h3>' + small(languageScope(entry.visibility)) +
        media + modelOverview(entry) + '</section>';
    }).join('') : empty('Chưa gắn tài nguyên.'));
  if (type === 'quiz') return input.questions.map((entry, index) => {
    const is3d = entry.kind === 'model3d';
    const isSvg = entry.kind === 'svg';
    const organ3d = is3d ? getQuiz3DModel(data, entry, input) : null;
    const organName = organ3d?.nameVi || data.organs.find((organ) => organ.id === entry.organId)?.nameVi || '';
    const tag = is3d ? '<div class="actions">' + badge('Định vị 3D', 'info') + (organName ? badge(organName) : '') + '</div>' :
      isSvg ? '<div class="actions">' + badge('Định vị SVG', 'info') + '</div>' : '';
    const list = '<ol type="A">' + entry.options.map(({ id, label, structureId }) => {
      const partLabel = organ3d ? getOrgan3DPartLabel(organ3d, structureId) : '';
      const detail = partLabel && partLabel !== label ? ' (' + partLabel + ')' : '';
      return '<li>' + esc(label || partLabel || 'Chưa nhập') + esc(detail) +
        (id === entry.correctOptionId ? ' · Đáp án đúng' : '') + '</li>';
    }).join('') + '</ol>';
    const viewer = is3d && organ3d?.modelEntry
      ? modelViewer('data-preview-quiz-model="' + index + '"') +
        '<p class="quiz-3d-fallback notice" data-preview-3d-fallback="' + index + '" hidden role="status"></p>'
      : is3d ? '<p class="notice">Bộ mô hình 3D chưa khả dụng trong phạm vi của đề.</p>' : '';
    return '<section class="preview-item">' + tag + '<strong>' + esc(entry.promptVi || 'Chưa nhập câu hỏi') + '</strong>' +
      list + viewer + text('Giải thích', entry.explanationVi) + '</section>';
  }).join('') || empty('Chưa có câu hỏi.');
  return input.cards.map((entry) => '<section class="preview-item">' + text('Mặt trước', entry.front) +
    text('Mặt sau', entry.back) + '</section>').join('') || empty('Chưa có thẻ.');
}

function resetQuizModelParts(question, previousModel) {
  for (const choice of question.options) {
    const previousPart = previousModel?.parts.find((part) => part.id === choice.structureId);
    if (previousPart?.labelVi === choice.label) choice.label = '';
    choice.structureId = '';
  }
  question.structureId = '';
}

function validateQuizDraft(draft, data) {
  draft.questions.forEach((question, index) => {
    if (question.kind !== 'model3d') return;
    const label = 'Câu ' + (index + 1) + ': ';
    const organ = data.organs.find((entry) => entry.id === question.organId);
    const organ3d = getQuiz3DModel(data, question);
    check(organ && !organ.archivedAt && organ3d && belongs(organ, draft.systemId), 422,
      label + 'Chọn cơ quan đang hoạt động có mô hình 3D tách bộ phận thuộc hệ cơ quan của bộ.');
    check(question.promptVi?.trim(), 422, label + 'Nhập nội dung câu hỏi.');
    const validIds = new Set(organ3d.parts.map((part) => part.id));
    check(question.options.length === 4 && question.options.every((opt) => validIds.has(opt.structureId)), 422,
      label + 'Chọn cấu trúc 3D hợp lệ cho cả bốn phương án A–D.');
    check(new Set(question.options.map((opt) => opt.structureId)).size === 4, 422,
      label + 'Chọn 4 cấu trúc 3D khác nhau (1 đáp án đúng và 3 phương án nhiễu).');
    check(getQuiz3DModel(data, question, draft), 422,
      label + 'Bộ GLB đã chọn cần có quyền sử dụng cho toàn bộ phạm vi hiển thị của đề.');
    check(question.options.every((opt) => opt.label?.trim()), 422,
      label + 'Nhập nhãn hiển thị cho cả bốn phương án A–D.');
    check(new Set(question.options.map((opt) => opt.label.trim().toLowerCase())).size === 4, 422,
      label + 'Bốn nhãn phương án phải khác nhau.');
    check(question.options.some((opt) => opt.id === question.correctOptionId), 422,
      label + 'Chọn đúng một đáp án đúng (A–D).');
    check(question.explanationVi?.trim(), 422, label + 'Nhập giải thích cho câu hỏi.');
  });
}

function collectionEditor(type, row, index, data, system) {
  const organ = select('Cơ quan', 'rowOrgan', organChoices(data, system, row.organId, type === 'visual' ? 'Chọn cơ quan' : 'Không bắt buộc'));
  if (type === 'visual') return organ + field('Nhãn chú thích', 'labelVi', row.labelVi);
  if (type === 'flash') return organ + textarea('Mặt trước', 'front', row.front, 'rows="2"') + textarea('Mặt sau', 'back', row.back, 'rows="2"');
  const kind = row.kind === 'svg' ? 'svg' : row.kind === 'model3d' ? 'model3d' : 'choice';
  const svg = kind === 'svg';
  const model3d = kind === 'model3d';
  const regions = svg ? data.organs.filter((entry) => svgRegionIds.has(entry.id) && !entry.archivedAt) : [];
  const organs3d = model3d ? listSeparable3DOrgans(data, system) : [];
  const models3d = model3d ? listOrgan3DModels(data, row.organId) : [];
  const selected3d = model3d ? getQuiz3DModel(data, row) : null;
  const parts3d = selected3d?.parts || [];
  const kindSelect = select('Kiểu câu hỏi', 'questionKind',
    option('choice', 'Trắc nghiệm chữ', kind) +
    option('svg', 'Định vị trên sơ đồ SVG', kind) +
    option('model3d', 'Định vị trên mô hình 3D', kind));
  if (model3d) {
    return kindSelect +
      (organs3d.length ? '' : '<p class="notice">Hệ cơ quan này chưa có mô hình 3D tách bộ phận. Hãy chọn hệ khác hoặc đổi kiểu câu hỏi.</p>') +
      select('Cơ quan có mô hình 3D', 'rowOrgan', option('', 'Chọn cơ quan 3D') +
        organs3d.map((item) => option(item.id, item.nameVi, row.organId)).join(''), 'required') +
      (models3d.length ? select('Bộ mô hình 3D', 'rowModel',
        (selected3d ? '' : option('', 'Chọn lại bộ mô hình')) +
        models3d.map((model) => option(model.id,
          model.modelEntry.title + (model.sourceType === 'bundled' ? ' · Mẫu có sẵn' : ' · GLB đã duyệt'),
          selected3d?.id)).join(''), 'required') : '') +
      '<p class="muted">Chọn 1 cấu trúc đáp án đúng và 3 cấu trúc gây nhiễu khác nhau trên mô hình 3D. Nhóm lựa chọn văn bản đồng bộ làm phương án radio dự phòng khi WebGL lỗi.</p>' +
      (selected3d?.modelEntry ? '<div class="actions">' + button('Chọn bộ phận trên mô hình 3D', 'data-inspect-model="' + index + '"') + '</div>' : '') +
      textarea('Câu hỏi', 'promptVi', row.promptVi, 'rows="2"') +
      row.options.map((choice) => '<div class="grid two">' +
        select('Cấu trúc 3D · Phương án ' + choice.id, 'structure' + choice.id,
          option('', parts3d.length ? 'Chọn cấu trúc 3D' : 'Chọn cơ quan 3D trước') +
          parts3d.map((part) => option(part.id, part.labelVi, choice.structureId)).join(''), 'required') +
        field('Phương án ' + choice.id, 'option' + choice.id, choice.label) + '</div>').join('') +
      select('Đáp án đúng', 'correct', option('', 'Chọn đáp án') +
        row.options.map(({ id }) => option(id, id, row.correctOptionId)).join('')) +
      textarea('Giải thích', 'explanationVi', row.explanationVi, 'rows="2"');
  }
  return kindSelect +
    (svg ? '<p>Chọn bốn vùng khác nhau, nhập mô tả vị trí cho từng phương án và chọn đáp án thuộc hệ của bộ.</p>' : organ) +
    textarea('Câu hỏi', 'promptVi', row.promptVi, 'rows="2"') +
    row.options.map((choice) => '<div class="grid two">' +
      (svg ? select('Vùng ' + choice.id, 'region' + choice.id, option('', 'Chọn vùng') +
        options(regions, choice.regionId), 'required') : '') +
      field('Phương án ' + choice.id, 'option' + choice.id, choice.label) + '</div>').join('') +
    select('Đáp án đúng', 'correct', option('', 'Chọn đáp án') + row.options.map(({ id }) => option(id, id, row.correctOptionId)).join('')) +
    textarea('Giải thích', 'explanationVi', row.explanationVi, 'rows="2"');
}

function newRow(type) {
  if (type === 'organ') return { kind: 'image', ...blankScope() };
  if (type === 'visual') return { organId: '', labelVi: '' };
  if (type === 'flash') return { organId: '', front: '', back: '' };
  return { organId: '', promptVi: '', explanationVi: '', correctOptionId: '', options: [...'ABCD'].map((id) => ({ id, label: '' })) };
}

async function editor(root, type, context = {}) {
  const id = context.embedded ? context.id : params.get('edit');
  const data = await teacherContent(type, id);
  const entity = id ? data.entries[0] : null;
  const showPublished = Boolean(id && params.has('published'));
  const base = showPublished ? entity.published : entity?.working || entity?.published;
  check(!showPublished || base, 404, 'Học liệu chưa có phiên bản đã xuất bản.');
  const editable = !showPublished && !entity?.archivedAt && base?.state !== 'pending';
  const listPage = ['quiz', 'flash'].includes(type) ? 'teacher-library' : pages[type];
  const lessonOrgan = data.organs.find((entry) => entry.id === (context.organId || params.get('organ')));
  const draft = {
    title: lessonOrgan?.nameVi || '', systemId: context.systemId || params.get('system') || lessonOrgan?.systemId || data.systems[0].id,
    organId: lessonOrgan?.id || '', proposedName: '', location: '', function: '', anatomy: '', sourceUrl: '',
    resources: [], annotations: [], questions: [], cards: [], ...blankScope(), ...structuredClone(base ?? {}),
    proposalId: params.get('proposal') || '', ...(id ? {} : { createId: newId() })
  };
  const key = { organ: 'resources', visual: 'annotations', quiz: 'questions', flash: 'cards' }[type];
  const rowName = context.embedded ? 'Tài liệu' : { organ: 'Tài nguyên', visual: 'Chú thích', quiz: 'Câu hỏi', flash: 'Thẻ' }[type];
  const action = (name, label, danger) => dialog(label, '<p>' + esc(draft.title) + '</p>', async () => {
    await teacherContentAction(type, id, name, base.updatedAt);
    return () => location.assign(href(name === 'archive' ? listPage : pages[type], name === 'archive' ? {} : { edit: id }));
  }, label, danger);
  let dirty = false;
  let diagramOrganId = draft.annotations[0]?.organId;
  const leave = (event) => {
    if (dirty) event.preventDefault();
  };
  window.addEventListener('beforeunload', leave);

  function renderRows(rows) {
    return rows.map(({ entry, index }, position) => {
      const label = entry.partFiles ? 'Bộ mô hình 3D' : isModelResource(entry) ? 'Mô hình 3D' : rowName + ' ' + (position + 1);
      const move = (offset, title) => {
        const target = rows[position + offset];
        return target ? button(title, 'data-move="' + target.index + '" aria-label="' + title + ' · ' + esc(entry.title || label) + '"') : '';
      };
      return (context.embedded ? '<details class="document-attachment"' + (entry.id ? '' : ' open') + '><summary>' +
        esc(entry.title || entry.upload?.name || label) + '</summary>' : '') +
        '<fieldset class="editor-row" data-row="' + index + '"><legend>' + label + '</legend>' +
        (entry.partFiles ? modelSetEditor(data, entry, editable, draft.organId) : entry.upload ? uploadEditor(data, entry, index, editable) :
          type === 'organ' ? mediaEditor(data, entry, context.embedded) : collectionEditor(type, entry, index, data, draft.systemId)) +
        '<div class="actions">' + move(-1, 'Lên') + move(1, 'Xuống') + button('Xóa', 'data-remove-row') +
        '</div></fieldset>' + (context.embedded ? '</details>' : '');
    }).join('');
  }

  function render() {
    const rows = draft[key].map((entry, index) => ({ entry, index }));
    root.innerHTML = (context.embedded ? '<div class="heading"><div><h2>' + esc(lessonOrgan.nameVi) + '</h2><p>Tài liệu gắn với cơ quan đã chọn trên sơ đồ.</p></div>' +
      (base ? state(entity?.archivedAt ? 'archived' : base.state) : '') + '</div>' :
      link(listPage, listPage === 'teacher-library' ? 'Về kho học liệu' : 'Về Biên soạn Atlas') +
      heading(titles[type], draft.title, base ? state(entity?.archivedAt ? 'archived' : base.state) : '')) +
      (base?.reviewReason ? '<p class="notice bad">' + esc(base.reviewReason) + '</p>' : '') +
      (!editable ? '<p class="notice">' + (showPublished ? 'Đang xem phiên bản đã xuất bản.' :
        entity.archivedAt ? 'Bản lưu trữ chỉ có thể xem.' : 'Bản đang chờ quản trị viên duyệt.') + '</p>' : '') +
      '<form novalidate><div class="editor-grid"><section class="panel"><h2>Nội dung học liệu</h2>' +
      '<fieldset data-content-fields ' + (editable ? '' : 'disabled') + '>' +
      field(context.embedded ? 'Tên cơ quan trong bài' : 'Tiêu đề', 'title', draft.title, 'text', 'required') +
      (context.embedded ? '<input type="hidden" name="system" value="' + esc(draft.systemId) + '"><input type="hidden" name="organ" value="' + esc(draft.organId) + '">' :
        select('Hệ cơ quan', 'system', options(data.systems, draft.systemId))) +
      (type === 'organ' ? (context.embedded ? '' : select('Cơ quan', 'organ', organChoices(data, draft.systemId, draft.organId, 'Đề xuất cơ quan mới'))) +
        (draft.organId ? '' : field('Tên cơ quan đề xuất', 'proposedName', draft.proposedName)) +
        field('Tên khoa học', 'scientificName', draft.scientificName ?? lessonOrgan?.ta2?.latin) +
        textarea('Vị trí giải phẫu', 'location', draft.location, 'rows="2"') +
        textarea('Chức năng', 'function', draft.function, 'rows="3"') +
        textarea('Cấu tạo', 'anatomy', draft.anatomy, 'rows="3"') + field('URL nguồn lý thuyết (HTTPS)', 'sourceUrl', draft.sourceUrl, 'url') : '') +
      (type === 'visual' ? '<p class="muted">Chọn cơ quan trên sơ đồ toàn thân hoặc trong danh sách của mỗi chú thích.</p>' : '') +
      (context.embedded ? '<section class="model-upload-section"><h3>Mô hình cơ quan 3D</h3>' +
        '<p id="glb-help" class="muted">Chọn các tệp GLB có dữ liệu nhúng, tối đa ' + modelUploadLimitMb + ' MB mỗi tệp. ' +
        'Tệp được lưu trong trình duyệt này cùng bản học liệu.</p>' +
        (draft.resources.some((entry) => entry.partFiles) ? '' : button('Thêm bộ mô hình 3D (.glb)', 'data-add-model')) +
        '<div class="editor-rows">' + renderRows(rows.filter(({ entry }) => isModelResource(entry))) + '</div></section>' +
        '<h3>Tài liệu đính kèm</h3>' : '') +
      '<div class="editor-rows">' + renderRows(context.embedded ? rows.filter(({ entry }) => !isModelResource(entry)) : rows) + '</div>' +
      '<div class="actions editor-row-actions">' +
      button('Thêm ' + rowName.toLowerCase(), 'data-add-row') +
      (['quiz', 'flash'].includes(type) ? button('Nhập hàng loạt (CSV / JSON)', 'data-bulk-import') : '') +
      '</div></fieldset></section>' +
      '<aside class="panel editor-aside">' +
      (type === 'visual' ? '<section class="diagram-editor-atlas" data-live-preview>' +
        '<h2 data-diagram-heading tabindex="-1">Xem trước sơ đồ toàn thân</h2>' + bodyAtlasMarkup({ canvasFirst: true }) +
        '<p data-diagram-selection aria-live="polite" hidden></p></section>' : '') +
      '<h2>Phạm vi hiển thị</h2><fieldset data-main-scope ' + (editable ? '' : 'disabled') + '>' + scopeFields(data, draft) +
      '</fieldset><p class="muted">Sinh viên xem phiên bản đã được quản trị viên duyệt.</p>' + formError +
      '<div class="actions">' + button(type === 'visual' ? 'Xem sơ đồ' : 'Xem trước', 'data-preview') +
      (['organ', 'visual'].includes(type) ? button('Chế độ giảng dạy', 'data-teaching') : '') +
      (editable ? '<button type="submit" name="saveAction" value="draft">Lưu bản nháp</button><button class="primary" type="submit" name="saveAction" value="send">Gửi duyệt</button>' : '') +
      (base?.state === 'pending' && !entity.archivedAt ? button('Rút yêu cầu', 'data-withdraw') : '') +
      (id && entity.working && !entity.publishedVersionId && editable ? button('Lưu trữ', 'data-archive', 'danger-outline') : '') +
      '</div></aside></div></form>';

    const form = root.querySelector('form');
    const contentFields = form.querySelector('[data-content-fields]');
    const saveInput = () => {
      Object.assign(draft, { title: textField(form, 'title'), systemId: textField(form, 'system'), ...readScope(form.querySelector('[data-main-scope]')) });
      if (type === 'organ') {
        const selected = data.organs.find((entry) => entry.id === textField(form, 'organ'));
        const organId = belongs(selected, draft.systemId) ? selected.id : '';
        Object.assign(draft, { organId, proposedName: form.elements.namedItem('proposedName')?.value.trim() ?? draft.proposedName,
          function: textField(form, 'function'), anatomy: textField(form, 'anatomy'), sourceUrl: textField(form, 'sourceUrl'),
          location: textField(form, 'location'), scientificName: textField(form, 'scientificName') });
      }
      const containers = [...form.querySelectorAll('[data-row]')].sort((a, b) => Number(a.dataset.row) - Number(b.dataset.row));
      draft[key] = containers.map((container, index) => {
        const row = draft[key][index];
        if (type === 'organ') return readMedia(container, row);
        const read = (name) => container.querySelector('[name=' + name + ']')?.value.trim() || '';
        const organId = read('rowOrgan');
        if (type === 'visual') return { id: row.id, organId, labelVi: read('labelVi') };
        if (type === 'flash') return { id: row.id, organId, front: read('front'), back: read('back') };
        const kind = read('questionKind');
        const rowOptions = [...'ABCD'].map((id) => ({
          id,
          label: read('option' + id),
          ...(kind === 'svg' ? { regionId: read('region' + id) } : {}),
          ...(kind === 'model3d' ? { structureId: read('structure' + id) } : {})
        }));
        const correctOptionId = read('correct');
        const structureId = kind === 'model3d'
          ? (rowOptions.find((opt) => opt.id === correctOptionId)?.structureId || '')
          : '';
        return {
          id: row.id, organId, kind, promptVi: read('promptVi'), explanationVi: read('explanationVi'),
          correctOptionId, ...(kind === 'model3d' ? { structureId, modelId: read('rowModel') } : {}), options: rowOptions
        };
      });
    };
    form.oninput = (event) => {
      dirty = true;
      if (type === 'visual' && event.target.name === 'labelVi') updateDiagramSelection();
    };
    form.onchange = (event) => {
      if (event.target.name === 'modelFile') {
        const file = event.target.files[0];
        if (file) {
          const row = event.target.closest('[data-row]');
          draft.resources[Number(row.dataset.row)].file = file;
          row.querySelector('[data-upload-name]').textContent = file.name;
          row.querySelector('[data-open-glb]').textContent = 'Thay tệp GLB';
          event.target.value = '';
          dirty = true;
        }
      }
      if (event.target.name === 'visibility') {
        event.target.closest('[data-main-scope], [data-scope]').querySelector('[data-class-scope]').hidden = event.target.value !== 'class';
      }
      if (type === 'quiz' && /^structure[ABCD]$/.test(event.target.name)) {
        const letter = event.target.name.slice(-1);
        const rowEl = event.target.closest('[data-row]');
        const organId = rowEl?.querySelector('[name=rowOrgan]')?.value;
        const modelId = rowEl?.querySelector('[name=rowModel]')?.value;
        const organ3d = listOrgan3DModels(data, organId).find((model) => model.id === modelId);
        const optInput = rowEl?.querySelector('[name=option' + letter + ']');
        const chosen = organ3d?.parts.find((part) => part.id === event.target.value);
        if (optInput && organ3d) {
          const currentVal = optInput.value.trim();
          const isKnownPartLabel = organ3d.parts.some((part) => part.labelVi === currentVal);
          if (!currentVal || isKnownPartLabel) optInput.value = chosen?.labelVi || '';
        }
        dirty = true;
      }
      if (['system', 'organ', 'kind', 'questionKind', 'rowModel'].includes(event.target.name) ||
        (type === 'quiz' && event.target.name === 'rowOrgan' &&
          event.target.closest('[data-row]')?.querySelector('[name=questionKind]')?.value === 'model3d')) {
        const rowEl = event.target.closest('[data-row]');
        const rowIdx = rowEl ? Number(rowEl.dataset.row) : undefined;
        const previousQuestion = type === 'quiz' ? draft.questions[rowIdx] : null;
        const previousModel = previousQuestion?.kind === 'model3d' ? getQuiz3DModel(data, previousQuestion) : null;
        saveInput();
        if (event.target.name === 'kind') draft.resources[rowIdx].assetId = '';
        if (type === 'quiz' && event.target.name === 'system') {
          const validOrgans = new Set(listSeparable3DOrgans(data, draft.systemId).map((item) => item.id));
          for (const question of draft.questions) {
            if (question.kind === 'model3d' && question.organId && !validOrgans.has(question.organId)) {
              resetQuizModelParts(question, getQuiz3DModel(data, question));
              question.organId = '';
              question.modelId = '';
            }
          }
        }
        if (type === 'quiz' && event.target.name === 'questionKind' && event.target.value === 'model3d') {
          const organs3d = listSeparable3DOrgans(data, draft.systemId);
          const question = draft.questions[rowIdx];
          if (question && !organs3d.some((item) => item.id === question.organId)) {
            question.organId = organs3d.length === 1 ? organs3d[0].id : '';
            resetQuizModelParts(question);
          }
        }
        const question = type === 'quiz' ? draft.questions[rowIdx] : null;
        if (question?.kind === 'model3d') {
          if (event.target.name === 'rowOrgan' && question.organId !== previousQuestion?.organId) {
            resetQuizModelParts(question, previousModel);
            question.modelId = '';
          }
          if (event.target.name === 'rowModel' && question.modelId !== previousModel?.id) {
            resetQuizModelParts(question, previousModel);
          }
        }
        const changed = event.target.name;
        const row = rowEl?.dataset.row;
        render();
        const container = row === undefined ? root : root.querySelector('[data-row="' + row + '"]');
        container?.querySelector('[name=' + changed + ']')?.focus();
      }
      if (type === 'visual' && event.target.name === 'rowOrgan') {
        diagramOrganId = event.target.value;
        updateDiagramSelection();
      }
    };
    function addRow(row, selector) {
      saveInput();
      const index = draft[key].push(row) - 1;
      dirty = true;
      render();
      root.querySelector('[data-row="' + index + '"] ' + selector)?.focus();
    }
    root.querySelector('[data-add-row]').onclick = () =>
      addRow(context.embedded ? { kind: 'pdf', ...blankScope() } : newRow(type), ':is(input, select)');
    root.querySelector('[data-bulk-import]')?.addEventListener('click', () => {
      saveInput();
      openBulkImportDialog(type, {
        existingCount: draft[key].length,
        organs: data.organs,
        systemId: draft.systemId,
        svgRegionIds,
        onImport: (items) => {
          const startIndex = draft[key].length;
          draft[key].push(...items);
          dirty = true;
          render();
          return () => root.querySelector('[data-row="' + startIndex + '"] :is(input, textarea, select)')?.focus();
        }
      });
    });
    root.querySelector('[data-add-model]')?.addEventListener('click', () =>
      addRow({ kind: 'model', title: lessonOrgan.nameVi, partFiles: [], ...blankScope() }, '[data-pick-parts]'));
    root.querySelectorAll('[data-open-glb]').forEach((control) => {
      control.onclick = () => control.closest('[data-row]').querySelector('[name=modelFile]').click();
    });
    root.querySelectorAll('[data-pick-whole], [data-pick-parts]').forEach((control) => {
      const whole = control.hasAttribute('data-pick-whole');
      const row = control.closest('[data-row]');
      const picker = row.querySelector(whole ? '[name=wholeFile]' : '[name=partFiles]');
      control.onclick = () => picker.click();
      picker.onchange = () => {
        const files = [...picker.files];
        picker.value = '';
        if (!files.length) return;
        run(control, async () => {
          contentFields.disabled = true;
          try {
            const parts = [];
            for (const file of files) {
              const model = await validateModelFile(file);
              const meshes = modelMeshNodes(model).map((mesh) => ({
                ...mesh, name: mesh.sourceName, modelLocation: '', modelFunction: ''
              }));
              parts.push({ id: newId(), file, meshes });
            }
            saveInput();
            const entry = draft.resources[Number(row.dataset.row)];
            if (whole) entry.file = files[0];
            else entry.partFiles.push(...parts);
            dirty = true;
            render();
            const renderedRow = root.querySelector('[data-row="' + row.dataset.row + '"]');
            renderedRow.closest('details')?.setAttribute('open', '');
            const names = renderedRow.querySelectorAll('[name=meshLabel]');
            (whole ? renderedRow.querySelector('[data-pick-whole]') : names[names.length - parts.flatMap((part) => part.meshes).length])?.focus();
          } finally {
            contentFields.disabled = false;
          }
        }, row.querySelector('[data-set-message]'));
      };
    });
    root.querySelectorAll('[data-remove-whole], [data-remove-part-file]').forEach((control) => {
      control.onclick = () => {
        const row = control.closest('[data-row]');
        const part = control.closest('[data-part-file]');
        dialog(part ? 'Gỡ tệp bộ phận' : 'Gỡ GLB nguyên vẹn', '<p>Tệp và nội dung gắn với tệp sẽ được gỡ khỏi bản đang soạn.</p>', async () => () => {
          saveInput();
          const entry = draft.resources[Number(row.dataset.row)];
          if (part) {
            const position = [...row.querySelectorAll('[data-part-file]')].indexOf(part);
            entry.partFiles.splice(position, 1);
          } else {
            delete entry.file;
            delete entry.upload;
          }
          dirty = true;
          render();
          const updated = root.querySelector('[data-row="' + row.dataset.row + '"]');
          updated.closest('details')?.setAttribute('open', '');
          updated.querySelector(part ? '[data-pick-parts]' : '[data-pick-whole]')?.focus();
        }, 'Gỡ tệp', true);
      };
    });
    root.querySelectorAll('[data-remove-row], [data-move]').forEach((control) => {
      control.onclick = () => {
        const index = Number(control.closest('[data-row]').dataset.row);
        const isModel = isModelResource(draft[key][index]);
        const change = () => {
          saveInput();
          if (control.hasAttribute('data-move')) {
            const target = Number(control.dataset.move);
            [draft[key][index], draft[key][target]] = [draft[key][target], draft[key][index]];
          } else draft[key].splice(index, 1);
          dirty = true;
          render();
          (root.querySelector(isModel ? '[data-add-model]' : '[data-add-row]') || root.querySelector('[data-preview]')).focus();
        };
        if (control.hasAttribute('data-move')) change();
        else {
          const name = isModel ? 'mô hình 3D' : rowName.toLowerCase();
          dialog('Xóa ' + name, '<p>Mục này sẽ được gỡ khỏi bản đang soạn.</p>', async () => change, 'Xóa', true);
        }
      };
    });
    function updateDiagramSelection() {
      const preview = form.querySelector('[data-live-preview]');
      const organ = data.organs.find((entry) => entry.id === diagramOrganId);
      const description = preview.querySelector('[data-diagram-selection]');
      for (const link of preview.querySelectorAll('svg a[data-organ-id]')) {
        if (link.dataset.organId === diagramOrganId) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
      const labels = [...form.querySelectorAll('[data-row]')].flatMap((row) =>
        row.querySelector('[name=rowOrgan]').value === diagramOrganId ? [row.querySelector('[name=labelVi]').value.trim()] : []).filter(Boolean);
      description.hidden = !organ;
      description.textContent = labels.join(' · ') || organ?.nameVi || '';
    }
    if (type === 'visual') {
      const atlas = form.querySelector('[data-svg-atlas]');
      mountBodyAtlas(atlas, data, draft.systemId, diagramOrganId, () => '#', {
        storageKey: 'anatomar.teacher.diagrams.layers.v1', revealActiveLayer: true,
        onOrgan: (system, organ) => {
          saveInput();
          diagramOrganId = organ.id;
          updateDiagramSelection();
          if (!editable || system !== draft.systemId) return;
          const index = draft.annotations.findIndex((entry) => entry.organId === organ.id);
          if (index === -1) addRow({ organId: organ.id, labelVi: organ.nameVi }, '[name=labelVi]');
          else form.querySelector('[data-row="' + index + '"] [name=labelVi]')?.focus();
        }
      }).then(() => {
        if (atlas.isConnected) updateDiagramSelection();
      });
    }
    root.querySelectorAll('[data-inspect-model]').forEach((control) => {
      control.onclick = () => {
        saveInput();
        const idx = Number(control.dataset.inspectModel);
        const question = draft.questions[idx];
        const organ3d = getQuiz3DModel(data, question);
        if (!organ3d?.modelEntry) return;
        const rowEl = form.querySelector('[data-row="' + idx + '"]');
        let activeSlot = question.correctOptionId || 'A';
        const slotSummaryMarkup = () => question.options.map((opt) => {
          const partLabel = opt.structureId ? getOrgan3DPartLabel(organ3d, opt.structureId) : 'Chưa chọn';
          const isCorrect = question.correctOptionId === opt.id;
          return '<label class="inspect-slot' + (activeSlot === opt.id ? ' is-active' : '') + '">' +
            '<input type="radio" name="inspectSlot" value="' + esc(opt.id) + '"' + (activeSlot === opt.id ? ' checked' : '') + '>' +
            '<span><strong>Phương án ' + esc(opt.id) + '</strong>' + (isCorrect ? ' · Đáp án đúng' : ' · Gây nhiễu') +
            '<small data-slot-label="' + esc(opt.id) + '">' + esc(partLabel) + '</small></span></label>';
        }).join('');
        const fallbackRadios = '<fieldset class="answer-list" data-inspect-fallback-radios hidden><legend>Chọn cấu trúc dự phòng (khi WebGL lỗi)</legend>' +
          organ3d.parts.map((part) => '<label class="answer"><input type="radio" name="inspectFallbackPart" value="' + esc(part.id) + '">' +
            esc(part.labelVi) + '</label>').join('') + '</fieldset>';
        const modal = dialog('Chọn cấu trúc 3D · ' + organ3d.nameVi,
          '<p class="muted">Chọn ô phương án (A–D) bên dưới, sau đó bấm trực tiếp lên bộ phận 3D để gán. Khi WebGL lỗi, dùng danh sách radio dự phòng.</p>' +
          '<fieldset class="inspect-slot-grid"><legend>Phương án đang gán</legend>' + slotSummaryMarkup() + '</fieldset>' +
          '<div class="actions">' + button('Đặt phương án đang chọn làm đáp án đúng', 'data-mark-slot-correct') +
          button('Hiện danh sách radio dự phòng', 'data-toggle-fallback-radios') + '</div>' +
          '<p class="notice" data-inspect-status role="status" hidden></p>' +
          modelViewer('data-load-inspect-model') +
          '<p class="quiz-3d-fallback notice" data-inspect-3d-fallback hidden role="status"></p>' +
          fallbackRadios);
        const statusEl = modal.querySelector('[data-inspect-status]');
        const fallbackNotice = modal.querySelector('[data-inspect-3d-fallback]');
        const fallbackGroup = modal.querySelector('[data-inspect-fallback-radios]');
        const toggleFallbackBtn = modal.querySelector('[data-toggle-fallback-radios]');
        let viewerApi = null;
        const setInspectStatus = (message) => {
          statusEl.textContent = message;
          statusEl.hidden = !message;
        };
        const syncSlotUi = () => {
          modal.querySelectorAll('.inspect-slot').forEach((labelEl) => {
            const input = labelEl.querySelector('input[name=inspectSlot]');
            const opt = question.options.find((item) => item.id === input?.value);
            const isCorrect = question.correctOptionId === input?.value;
            labelEl.classList.toggle('is-active', input?.value === activeSlot);
            const strong = labelEl.querySelector('strong');
            if (strong && strong.nextSibling) {
              strong.nextSibling.textContent = isCorrect ? ' · Đáp án đúng' : ' · Gây nhiễu';
            }
            const sub = labelEl.querySelector('[data-slot-label]');
            if (sub) sub.textContent = opt?.structureId ? getOrgan3DPartLabel(organ3d, opt.structureId) : 'Chưa chọn';
          });
          const activeOpt = question.options.find((item) => item.id === activeSlot);
          modal.querySelectorAll('input[name=inspectFallbackPart]').forEach((radio) => {
            radio.checked = Boolean(activeOpt?.structureId && radio.value === activeOpt.structureId);
          });
          viewerApi?.setSelected(activeOpt?.structureId || '');
        };
        const assignPartToActiveSlot = (partId) => {
          const part = organ3d.parts.find((item) => item.id === partId);
          if (!part) return;
          const duplicate = question.options.find((item) => item.id !== activeSlot && item.structureId === partId);
          if (duplicate) {
            setInspectStatus('Cấu trúc «' + part.labelVi + '» đã được gán cho phương án ' + duplicate.id + '. Hãy chọn cấu trúc khác để tránh trùng.');
            return;
          }
          const opt = question.options.find((item) => item.id === activeSlot);
          if (!opt) return;
          const prevLabel = opt.structureId ? getOrgan3DPartLabel(organ3d, opt.structureId) : '';
          opt.structureId = part.id;
          if (!opt.label?.trim() || opt.label.trim() === prevLabel || organ3d.parts.some((p) => p.labelVi === opt.label.trim())) {
            opt.label = part.labelVi;
          }
          if (question.correctOptionId === activeSlot) question.structureId = part.id;
          if (rowEl) {
            const structSelect = rowEl.querySelector('[name=structure' + activeSlot + ']');
            const labelInput = rowEl.querySelector('[name=option' + activeSlot + ']');
            if (structSelect) structSelect.value = part.id;
            if (labelInput) labelInput.value = opt.label;
          }
          dirty = true;
          setInspectStatus('Đã gán «' + part.labelVi + '» vào phương án ' + activeSlot + '.');
          syncSlotUi();
        };
        modal.querySelectorAll('input[name=inspectSlot]').forEach((radio) => {
          radio.onchange = () => {
            activeSlot = radio.value;
            syncSlotUi();
          };
        });
        modal.querySelector('[data-mark-slot-correct]').onclick = () => {
          question.correctOptionId = activeSlot;
          question.structureId = question.options.find((item) => item.id === activeSlot)?.structureId || '';
          if (rowEl) {
            const correctSelect = rowEl.querySelector('[name=correct]');
            if (correctSelect) correctSelect.value = activeSlot;
          }
          dirty = true;
          setInspectStatus('Đã đặt phương án ' + activeSlot + ' làm đáp án đúng.');
          syncSlotUi();
        };
        toggleFallbackBtn.onclick = () => {
          fallbackGroup.hidden = !fallbackGroup.hidden;
          toggleFallbackBtn.textContent = fallbackGroup.hidden ? 'Hiện danh sách radio dự phòng' : 'Ẩn danh sách radio dự phòng';
        };
        modal.querySelectorAll('input[name=inspectFallbackPart]').forEach((radio) => {
          radio.onchange = () => assignPartToActiveSlot(radio.value);
        });
        const load = modal.querySelector('[data-load-inspect-model]');
        load.onclick = () => run(load, async () => {
          const { mountOrganModel } = await import('./role-viewer.js');
          const activeOpt = question.options.find((opt) => opt.id === activeSlot);
          await mountOrganModel(load.closest('.viewer'), organ3d.modelEntry, {
            initialSpread: 45,
            selectedPartId: activeOpt?.structureId || undefined,
            onReady: (api) => {
              viewerApi = api;
              fallbackNotice.hidden = true;
              syncSlotUi();
            },
            onPick: (partId) => assignPartToActiveSlot(partId),
            onError: () => {
              fallbackNotice.textContent = 'Không thể hiển thị mô hình 3D (WebGL lỗi hoặc không tải được tệp). Hãy dùng danh sách radio dự phòng bên dưới.';
              fallbackNotice.hidden = false;
              fallbackGroup.hidden = false;
              toggleFallbackBtn.textContent = 'Ẩn danh sách radio dự phòng';
            }
          });
        });
        syncSlotUi();
        load.click();
      };
    });
    root.querySelector('[data-preview]').onclick = () => {
      if (type === 'visual') {
        form.querySelector('[data-diagram-heading]').focus();
        return;
      }
      saveInput();
      const resource = params.get('resource');
      const visible = resource && type === 'organ' ? { ...draft, resources: draft.resources.filter((entry) => entry.id === resource) } : draft;
      const preview = dialog(draft.title || 'Xem trước học liệu', editorPreview(type, visible, data));
      preview.querySelectorAll('[data-preview-model]').forEach((control) => {
        control.onclick = () => run(control, async () => {
          const entry = visible.resources[Number(control.dataset.previewModel)];
          const asset = data.assets.find((asset) => asset.id === entry.assetId);
          const { mountOrganModel } = await import('./role-viewer.js');
          await mountOrganModel(control.closest('.viewer'), {
            ...entry, url: safeUrl(asset?.path || entry.url, Boolean(asset)), meshName: entry.meshName || asset?.meshName
          });
        });
      });
      preview.querySelectorAll('[data-preview-quiz-model]').forEach((control) => {
        control.onclick = () => run(control, async () => {
          const qIndex = Number(control.dataset.previewQuizModel);
          const question = visible.questions[qIndex];
          const organ3d = getQuiz3DModel(data, question, visible);
          if (!organ3d?.modelEntry) return;
          const fallbackEl = preview.querySelector('[data-preview-3d-fallback="' + qIndex + '"]');
          const correctPartId = question.structureId ||
            question.options.find((opt) => opt.id === question.correctOptionId)?.structureId || '';
          const allowedPartIds = question.options.map((opt) => opt.structureId).filter(Boolean);
          const { mountOrganModel } = await import('./role-viewer.js');
          await mountOrganModel(control.closest('.viewer'), organ3d.modelEntry, {
            reviewMode: true,
            correctPartId: correctPartId || undefined,
            allowedPartIds,
            initialSpread: 55,
            onReady: () => { if (fallbackEl) fallbackEl.hidden = true; },
            onError: () => {
              if (!fallbackEl) return;
              fallbackEl.textContent = 'Không thể tải mô hình 3D xem trước (WebGL không khả dụng hoặc lỗi tệp). Danh sách phương án và đáp án văn bản vẫn giữ nguyên.';
              fallbackEl.hidden = false;
            }
          });
        });
      });
    };
    root.querySelector('[data-withdraw]')?.addEventListener('click', () => action('withdraw', 'Rút yêu cầu duyệt', false));
    root.querySelector('[data-teaching]')?.addEventListener('click', () => {
      saveInput();
      teachingPreview(draft, data, { structureLink: true });
    });
    root.querySelector('[data-archive]')?.addEventListener('click', () => action('archive', 'Lưu trữ bản nháp', true));
    form.onsubmit = (event) => {
      event.preventDefault();
      saveInput();
      run(event.submitter, async () => {
        if (type === 'quiz') validateQuizDraft(draft, data);
        const sending = event.submitter?.value === 'send';
        const fields = form.querySelectorAll('[data-content-fields], [data-main-scope]');
        fields.forEach((fieldset) => { fieldset.disabled = true; });
        try {
          const result = await saveContent(type, id, structuredClone(draft), base?.updatedAt, sending);
          dirty = false;
          const destination = href(pages[type], { edit: result.id, organ: context.embedded ? draft.organId : '', saved: '1' });
          location.assign(destination);
        } finally {
          fields.forEach((fieldset) => { fieldset.disabled = false; });
        }
      }, form.querySelector('.editor-aside .form-message'));
    };
  }
  render();
  if (params.has('preview')) root.querySelector('[data-preview]')?.click();
  if (params.has('teach')) root.querySelector('[data-teaching]')?.click();
}

async function svgWorkspace(root) {
  if (params.has('new') && !params.has('edit')) return editor(root, 'organ');
  const data = await teacherContent('organ');
  const editId = params.get('edit');
  if (params.has('diagrams')) return listing(root, 'visual');
  if (params.has('diagram')) return editor(root, 'visual');
  let entity = editId ? data.entries.find((entry) => entry.id === editId) : null;
  if (editId && !entity) {
    const visuals = await teacherContent('visual');
    if (visuals.entries.some((entry) => entry.id === editId)) return editor(root, 'visual');
    check(false, 404, 'Không tìm thấy học liệu bạn phụ trách.');
  }
  if (entity && !entity.organId) {
    await editor(root, 'organ');
    if (params.has('saved')) feedback(entity.working?.state === 'pending' ? 'Đã gửi duyệt tài liệu.' : 'Đã lưu tài liệu.');
    return;
  }
  const selectedId = entity?.organId || params.get('organ');
  const selected = data.organs.find((entry) => entry.id === selectedId);
  check(!selectedId || selected, 404, 'Không tìm thấy cơ quan.');
  entity ||= data.entries.find((entry) => !entry.archivedAt && entry.organId === selectedId);
  const system = (entity?.working || entity?.published)?.systemId || params.get('system') ||
    selected?.memberships.find((entry) => entry.role === 'primary')?.systemId || 'circulatory';
  check(data.systems.some((entry) => entry.id === system) && (!selected || belongs(selected, system)),
    404, 'Cơ quan không thuộc hệ đã chọn.');
  const organHref = (system, organ) => href(pages.organ, { system, organ });
  root.innerHTML = heading('Biên soạn Atlas', 'Chọn cơ quan trên sơ đồ toàn thân để soạn nội dung, thêm mô hình 3D và đính kèm tài liệu.',
    '<div class="actions">' + link(pages.organ, 'Tài nguyên trên Cloud', { source: 'cloud', system, organ: selectedId }) +
    link(pages.organ, 'Đề xuất cơ quan mới', { new: '1', system }) +
    (selected ? '' : button('Chế độ giảng dạy', 'data-open-atlas-teaching', 'primary')) + '</div>') +
    '<div class="svg-workspace"><section class="panel svg-workspace-atlas"><h2>Sơ đồ toàn thân</h2>' +
    '<p class="muted">Bật hệ cần xem rồi bấm vào cơ quan. Có thể chọn bằng danh mục bên dưới.</p>' +
    bodyAtlasMarkup() +
    '<div class="svg-organ-choices">' + select('Hệ cơ quan', 'workspaceSystem', options(data.systems, system)) +
    field('Tìm cơ quan trong hệ', 'workspaceSearch', '', 'search') +
    select('Chọn cơ quan', 'workspaceOrgan', organChoices(data, system, selectedId)) + '</div>' +
    '<small>Nguồn SVG toàn thân do nhóm cung cấp; tác giả và giấy phép đang chờ xác nhận.</small>' +
    '</section><section class="svg-workspace-document" data-organ-editor aria-label="Tài liệu cơ quan">' +
    (selected ? '<p role="status">Đang mở tài liệu…</p>' : '<div class="panel"><h2>Tài liệu cơ quan</h2>' +
      empty('Chọn một cơ quan trên hình hoặc trong danh mục để bắt đầu.') + '</div>') + '</section></div>' +
    '<div class="actions svg-workspace-legacy">' + link(pages.visual, 'Sơ đồ chú thích đã soạn', { diagrams: '1' }) + '</div>';
  root.querySelector('[name=workspaceSystem]').onchange = (event) => location.assign(href(pages.organ, { system: event.target.value }));
  const organPicker = root.querySelector('[name=workspaceOrgan]');
  organPicker.onchange = (event) => location.assign(organHref(system, event.target.value));
  root.querySelector('[name=workspaceSearch]').oninput = (event) => {
    const needle = filterText(event.target.value);
    organPicker.innerHTML = organChoices({ organs: data.organs.filter((organ) =>
      filterText(organ.nameVi + ' ' + (organ.ta2?.latin || '')).includes(needle)) }, system, selectedId,
    needle ? 'Chọn từ kết quả tìm kiếm' : 'Chọn cơ quan');
  };
  const documentRoot = root.querySelector('[data-organ-editor]');
  root.querySelector('[data-open-atlas-teaching]')?.addEventListener('click', () =>
    teachingPreview({ title: 'Atlas giảng dạy', systemId: system }, data, { structureLink: true }));
  if (selected) {
    if (data.unavailableOrganIds.includes(selected.id)) {
      documentRoot.innerHTML = '<div class="panel"><h2>' + esc(selected.nameVi) + '</h2>' +
        '<p class="notice">Tài liệu cơ quan này do giảng viên khác phụ trách. Liên hệ quản trị viên để bàn giao trước khi biên tập.</p></div>';
    } else {
      await editor(documentRoot, 'organ', { embedded: true, id: entity?.id, organId: selected.id, systemId: system });
      if (params.has('saved')) feedback((entity?.working?.state === 'pending' ? 'Đã gửi duyệt tài liệu: ' : 'Đã lưu tài liệu: ') + selected.nameVi + '.');
    }
  }
  await mountBodyAtlas(root.querySelector('[data-svg-atlas]'), data, system, selectedId, organHref,
    { storageKey: 'anatomar.teacher.svg-atlas.layers.v1', revealActiveLayer: true });
}

export const teacherPages = {
  'teacher-library': library,
  'teacher-assignments': assignments,
  'teacher-proposals': proposals,
  'teacher-dashboard': dashboard,
  'teacher-class-management': classes,
  'teacher-student-progress': report,
  'teacher-visual-builder': svgWorkspace,
  'teacher-quiz-builder': (root) => params.has('edit') || params.has('new') ? editor(root, 'quiz') :
    location.replace(href('teacher-library', { kind: 'quiz' })),
  'teacher-flashcard-builder': (root) => params.has('edit') || params.has('new') ? editor(root, 'flash') :
    location.replace(href('teacher-library', { kind: 'flash' }))
};
