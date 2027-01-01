import { ApiError } from "../services/http-client.js";
import { actOnCloudAssignment, confirmCloudAssignmentItem, cloudTeacherAssignments, saveCloudAssignment }
  from "../services/cloud-assignment-service.js";
import * as ui from './role-ui.js';
import { textbook } from './textbook.js';

const { esc, heading, link, href, field, textarea, select, option, options, params, button, badge, empty, date, value,
  run, formError, dialog, filterText } = ui;
const page = 'teacher-assignments';
const studentPage = 'student-dashboard';

const assignmentLabels = { draft: "Bản nháp", assigned: "Đã giao", active: "Đang hoạt động",
  closed: "Đã đóng", cancelled: "Đã hủy" };
const assignmentKinds = { theory: "Đọc tài liệu", model: "Khám phá 3D", flash: "Ôn thẻ",
  quiz: "Làm trắc nghiệm", visual: "Đọc sơ đồ", resource: "Đọc tài nguyên", reading: "Đọc bài" };
const itemKey = ({ type, contentId, resourceId }) => [type, contentId, resourceId || ""].join("|");

function check(condition, status, message) {
  if (!condition) throw new ApiError(message, { status });
}

function deadlineValue(input) {
  const deadline = new Date(input);
  check(input && Number.isFinite(deadline.valueOf()), 422, "Nhập thời điểm hợp lệ.");
  return deadline.toISOString();
}


const progressLabels = { new: 'Chưa bắt đầu', started: 'Đang thực hiện', complete: 'Đã hoàn thành' };
const dateTime = (time) => time ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(time)) : '—';
const localTime = (time) => {
  if (!time) return '';
  const local = new Date(time);
  return new Date(local.valueOf() - local.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function table(headers, rows, className = '') {
  return '<div class="teaching-table' + (className ? ' ' + className : '') + '" tabindex="0" role="region" aria-label="Bảng dữ liệu"><table><thead><tr>' +
    headers.map((label) => '<th scope="col">' + esc(label) + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(([title, ...cells]) => '<tr><th scope="row">' + title + '</th>' +
      cells.map((cell) => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}

function readingProgress(entry, student) {
  const reading = entry.items.filter((item) => item.kind === 'reading');
  if (!reading.length) return '—';
  const rows = reading.flatMap((item) => student.rows.find((row) => row.itemId === item.id) || []);
  const confirmed = rows.filter((row) => row.completedAt).length;
  return confirmed + '/' + reading.length + ' xác nhận đọc' + (rows.length > confirmed ? ' · Đã mở bài đọc' : '');
}

export function teacherAssignmentRows(entries, groups = []) {
  return entries.length ? table(['Nhiệm vụ', 'Lớp', 'Hạn', 'Trạng thái', 'Hoàn thành', ''], entries.map((entry) => [
    esc(entry.title), esc(groups.find((group) => group.id === entry.classId)?.name || ''), esc(dateTime(entry.dueAt)),
    badge(assignmentLabels[entry.state], entry.state === 'active' ? 'good' : ''), entry.result ?
      entry.result.completed + '/' + entry.result.total + (entry.items.some((item) => item.kind === 'reading') ?
        '<br><small>' + esc(readingProgress(entry, entry.result)) + '</small>' : '') : entry.students.length ?
      entry.students.filter((student) => student.status === 'complete').length + '/' + entry.students.length : '—',
    link(page, 'Mở nhiệm vụ', { assignment: entry.id })
  ])) : empty('Chưa có nhiệm vụ.');
}

export async function assignments(root, _user, paint) {
  const data = await cloudTeacherAssignments();
  const id = params.get('assignment');
  const copyId = params.get('copy');
  const selectedClass = params.get('class');
  const entry = data.entries.find((row) => row.id === id);
  const source = copyId && data.entries.find((row) => row.id === copyId);
  check(!id || entry, 404, 'Không tìm thấy nhiệm vụ của lớp bạn phụ trách.');
  check(!params.has('copy') || !id && source, 404, 'Không tìm thấy nhiệm vụ có thể sao chép.');
  check(!selectedClass || data.groups.some((group) => group.id === selectedClass), 404, 'Không tìm thấy lớp bạn phụ trách.');
  const group = data.groups.find((group) => group.id === entry?.classId);
  const classes = data.groups.filter((group) => group.status === 'open');
  if (source || params.has('new') || entry?.status === 'draft' && group.status === 'open') {
    editAssignment(root, data, classes, entry, selectedClass, source);
    return;
  }
  if (entry) {
    const editable = group.status === 'open' && entry.status === 'assigned';
    const hasReading = entry.items.some((item) => item.kind === 'reading');
    root.innerHTML = link(page, 'Tất cả nhiệm vụ', { class: entry.classId }) +
      heading(entry.title, group.name + ' · Hạn ' + dateTime(entry.dueAt), badge(assignmentLabels[entry.state])) +
      '<section class="panel"><h2>Mục tiêu và học liệu</h2><p class="body-copy">' + esc(entry.description) + '</p><ul>' +
      entry.items.map((item) => {
        const shuffleTags = [
          item.shuffleQuestions ? badge('Đảo thứ tự câu hỏi', 'info') : '',
          item.shuffleOptions ? badge('Đảo thứ tự đáp án', 'info') : ''
        ].filter(Boolean).join(' ');
        return '<li>' + esc(assignmentKinds[item.kind] + ' · ' + item.title) +
          (item.pages ? ' · ' + esc(item.pages) : '') +
          (item.versionNumber ? ' · Bản ' + esc(item.versionNumber) : '') +
          (item.minimumScore != null ? ' · Yêu cầu ' + item.minimumScore + '%' : '') +
          (shuffleTags ? ' ' + shuffleTags : '') + '</li>';
      }).join('') + '</ul>' +
      '<div class="actions">' +
      link('teacher-student-progress', 'Báo cáo lớp', { class: entry.classId, assignment: entry.id }) +
      (classes.length ? link(page, 'Sao chép nhiệm vụ', { copy: entry.id }) : '') +
      (editable ? button('Điều chỉnh hạn', 'data-action="deadline"') + button('Nhắc sinh viên', 'data-action="remind"') +
        button('Đóng nhiệm vụ', 'data-action="close"') + button('Hủy nhiệm vụ', 'data-action="cancel"', 'danger-outline') : '') +
      '</div></section><section class="panel"><h2>Tiến độ từng sinh viên</h2>' +
      (entry.students.length ? table(['Sinh viên', 'Tiến độ', ...(hasReading ? ['Bài đọc giáo trình'] : []), 'Trạng thái', ''], entry.students.map((student) => [
        esc(student.displayName), student.completed + '/' + student.total,
        ...(hasReading ? [esc(readingProgress(entry, student))] : []),
        badge(progressLabels[student.status]) + (student.late ? badge('Quá hạn', 'warn') : ''),
        link('teacher-student-progress', 'Xem tiến độ', { class: entry.classId, student: student.id, assignment: entry.id })
      ])) : empty('Lớp chưa có thành viên.')) + '</section>';
    root.querySelectorAll('[data-action]').forEach((control) => {
      control.onclick = () => dialog(control.textContent, control.dataset.action === 'deadline' ?
        field('Hạn hoàn thành mới', 'deadline', localTime(entry.dueAt), 'datetime-local', 'required') :
        '<p>' + esc(entry.title) + '</p>', async (form) => {
        const action = control.dataset.action;
        await actOnCloudAssignment(entry.id, action, action === "deadline" ? deadlineValue(value(form, 'deadline')) : null);
        return async () => { await paint(); ui.feedback('Đã cập nhật nhiệm vụ.'); };
      }, 'Xác nhận', control.dataset.action === 'cancel');
    });
    return;
  }
  const openClass = classes.some((group) => group.id === selectedClass) ? selectedClass : '';
  root.innerHTML = heading('Nhiệm vụ học tập', '', classes.length ? '<div class="actions">' +
    link(page, 'Giao nhiệm vụ', { new: '1', class: openClass }, 'primary') +
    link('teacher-library', 'Mở kho học liệu') + '</div>' : '') +
    '<form class="filters"><label>Lớp<select name="class">' + option('', 'Tất cả lớp') + options(data.groups, selectedClass, 'name') +
    '</select></label><label>Trạng thái<select name="status">' + option('', 'Tất cả trạng thái') + Object.entries(assignmentLabels)
      .map(([key, label]) => option(key, label, params.get('status'))).join('') + '</select></label><button>Áp dụng</button></form>' +
    '<section class="panel">' + teacherAssignmentRows(data.entries.filter((row) =>
      (!selectedClass || row.classId === selectedClass) && (!params.get('status') || row.state === params.get('status'))), data.groups) + '</section>';
}

function editAssignment(root, data, classes, entry, selectedClass, source) {
  if (!classes.length) {
    root.innerHTML = heading(source ? 'Sao chép nhiệm vụ' : 'Giao nhiệm vụ', '') + '<section class="panel">' +
      empty('Tạo một lớp đang mở để giao nhiệm vụ.') + link('teacher-class-management', 'Quản lý lớp', { new: '1' }) + '</section>';
    return;
  }
  const preferredFor = (groupId) => data.choices[groupId]?.find((row) => row.contentId === params.get('material') && row.type === params.get('type') &&
    (row.resourceId || '') === (params.get('resource') || ''));
  const classId = entry?.classId || classes.find((group) => group.id === (selectedClass || source?.classId))?.id ||
    classes.find((group) => preferredFor(group.id))?.id || classes[0].id;
  const preferred = preferredFor(classId);
  const initialChoices = (groupId) => {
    if (source) {
      const available = new Map(data.choices[groupId].map((row) => [itemKey(row), row]));
      return source.items.flatMap((item) => {
        const choice = available.get(itemKey(item));
        return choice ? [{
          ...choice,
          minimumScore: item.minimumScore,
          ...(choice.kind === 'quiz' ? {
            shuffleQuestions: Boolean(item.shuffleQuestions),
            shuffleOptions: Boolean(item.shuffleOptions)
          } : {})
        }] : [];
      });
    }
    const requested = preferredFor(groupId);
    return requested ? [requested] : [];
  };
  const selected = new Map((entry?.items || initialChoices(classId)).map((row) => [itemKey(row), row]));
  const id = entry?.id || crypto.randomUUID();
  const editKey = crypto.randomUUID();
  const defaultTitle = source?.title || (preferred && params.has('followup') ? 'Ôn củng cố · ' + preferred.title : '');
  root.innerHTML = link(page, 'Về nhiệm vụ', source ? { assignment: source.id } : {}) +
    heading(source ? 'Sao chép nhiệm vụ' : entry ? 'Sửa bản nháp nhiệm vụ' : 'Giao nhiệm vụ',
      source ? 'Chọn lớp nhận, xem lại học liệu và đặt hạn mới.' : '',
      entry ? link(page, 'Sao chép nhiệm vụ', { copy: entry.id }) : '') +
    '<form class="panel"><div class="grid two">' + field('Tên nhiệm vụ', 'title', entry?.title || defaultTitle, 'text', 'required maxlength="150"') +
    select('Lớp nhận nhiệm vụ', 'class', options(classes, classId, 'name'), 'required') + '</div>' +
    textarea('Mô tả và mục tiêu', 'description', entry?.description ?? source?.description, 'rows="3"') + '<div class="grid two">' +
    field('Bắt đầu (tùy chọn)', 'startsAt', localTime(entry?.startsAt), 'datetime-local') +
    field('Hạn hoàn thành', 'dueAt', localTime(entry?.dueAt), 'datetime-local', 'required') + '</div>' +
    '<fieldset><legend>Học liệu và bài đọc</legend>' + (source ? '<p class="notice" role="status" data-copy-status hidden></p>' : '') +
    '<div data-assignment-choices></div></fieldset>' + formError +
    '<div class="actions"><button type="submit" value="draft">Lưu bản nháp</button><button class="primary" type="submit" value="send">Giao nhiệm vụ</button>' +
    (entry ? button('Hủy bản nháp', 'data-cancel-draft', 'danger-outline') : '') + '</div></form>';
  const form = root.querySelector('form');
  const list = form.querySelector('[data-assignment-choices]');
  let dirty = false;
  const leave = (event) => { if (dirty) event.preventDefault(); };
  window.addEventListener('beforeunload', leave);
  function render() {
    const available = data.choices[value(form, 'class')] || [];
    if (source) {
      const byKey = new Map(available.map((row) => [itemKey(row), row]));
      const unavailable = source.items.filter((item) => !byKey.has(itemKey(item)));
      const updated = source.items.filter((item) => byKey.has(itemKey(item)) && byKey.get(itemKey(item)).versionId !== item.versionId);
      const status = form.querySelector('[data-copy-status]');
      status.textContent = [
        unavailable.length ? 'Học liệu không khả dụng cho lớp đã chọn: ' + unavailable.map((item) => item.title).join(', ') + '.' : '',
        updated.length ? 'Đã chọn phiên bản xuất bản hiện tại của ' + updated.map((item) => item.title).join(', ') + '.' : ''
      ].filter(Boolean).join(' ');
      status.hidden = !status.textContent;
    }
    const reading = available.filter((row) => row.kind === 'reading');
    const materials = available.filter((row) => row.kind !== 'reading');
    const choice = (row, index) => {
      const key = itemKey(row);
      const chosen = selected.get(key);
      return '<div><label class="check"><input type="checkbox" data-item-key="' + esc(key) + '"' + (chosen ? ' checked' : '') +
        '> <span>' + esc(assignmentKinds[row.kind] + ' · ' + row.title) + '</span></label>' +
        (row.pages ? '<small>' + esc(row.pages) + '</small>' : '') +
        (chosen && chosen.versionId !== row.versionId ? '<small>Bỏ chọn rồi chọn lại để dùng phiên bản mới.</small>' : '') +
        (row.kind === 'quiz' ? '<div data-score="' + esc(key) + '"' + (chosen ? '' : ' hidden') + '>' +
          field('Điểm tối thiểu (%) · tùy chọn', 'score' + index, chosen?.minimumScore, 'number', 'min="0" max="100" step="1"') +
          '<label class="check"><input type="checkbox" data-shuffle-questions="' + esc(key) + '"' +
            (chosen?.shuffleQuestions ? ' checked' : '') + '> <span>Đảo thứ tự câu hỏi</span></label>' +
          '<label class="check"><input type="checkbox" data-shuffle-options="' + esc(key) + '"' +
            (chosen?.shuffleOptions ? ' checked' : '') + '> <span>Đảo thứ tự đáp án</span></label>' +
          '</div>' : '') + '</div>';
    };
    list.innerHTML = (reading.length ? '<details class="panel"' + (reading.some((row) => selected.has(itemKey(row))) ? ' open' : '') +
      '><summary>Bài đọc theo hệ cơ quan</summary>' +
      field('Tìm bài đọc', 'readingQuery', '', 'search', 'data-reading-query placeholder="Ví dụ: Hệ tuần hoàn"') +
      '<p data-no-reading hidden>Không có bài đọc phù hợp.</p><div class="assignment-choices" data-reading-list>' +
      reading.map(choice).join('') + '</div></details>' : '') +
      (materials.length ? '<div class="assignment-choices">' + materials.map(choice).join('') + '</div>' :
        empty('Lớp này chưa có học liệu do bạn xuất bản.'));
    const query = list.querySelector('[data-reading-query]');
    if (query) {
      query.oninput = () => {
        const needle = filterText(query.value.trim());
        const entries = [...list.querySelector('[data-reading-list]').children];
        entries.forEach((entry) => {
          entry.hidden = !filterText(entry.textContent).includes(needle) && !entry.querySelector('input').checked;
        });
        list.querySelector('[data-no-reading]').hidden = entries.some((entry) => !entry.hidden);
      };
    }
    list.onchange = (event) => {
      if (event.target.hasAttribute('data-item-key')) {
        const key = event.target.dataset.itemKey;
        const container = event.target.closest('.assignment-choices > div');
        if (event.target.checked) {
          const base = available.find((row) => itemKey(row) === key);
          const shuffleQuestions = Boolean(container?.querySelector('[data-shuffle-questions]')?.checked);
          const shuffleOptions = Boolean(container?.querySelector('[data-shuffle-options]')?.checked);
          selected.set(key, base?.kind === 'quiz' ? { ...base, shuffleQuestions, shuffleOptions } : base);
        } else selected.delete(key);
        const score = [...list.querySelectorAll('[data-score]')].find((element) => element.dataset.score === key);
        if (score) score.hidden = !event.target.checked;
      } else if (event.target.hasAttribute('data-shuffle-questions')) {
        const key = event.target.dataset.shuffleQuestions;
        const current = selected.get(key);
        if (current) selected.set(key, { ...current, shuffleQuestions: event.target.checked });
      } else if (event.target.hasAttribute('data-shuffle-options')) {
        const key = event.target.dataset.shuffleOptions;
        const current = selected.get(key);
        if (current) selected.set(key, { ...current, shuffleOptions: event.target.checked });
      }
    };
  }
  const takeItems = () => [...list.querySelectorAll('[data-item-key]:checked')].map((input) => {
    const key = input.dataset.itemKey;
    const row = selected.get(key);
    const container = input.closest('.assignment-choices > div');
    return {
      key,
      versionId: row.versionId,
      minimumScore: container.querySelector('input[type=number]')?.value ?? '',
      shuffleQuestions: Boolean(container.querySelector('[data-shuffle-questions]')?.checked),
      shuffleOptions: Boolean(container.querySelector('[data-shuffle-options]')?.checked)
    };
  });
  render();
  form.oninput = (event) => { if (!event.target.hasAttribute('data-reading-query')) dirty = true; };
  form.querySelector('[name=class]').onchange = () => {
    selected.clear();
    if (!entry) initialChoices(value(form, 'class')).forEach((row) => selected.set(itemKey(row), row));
    render();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const control = event.submitter;
    const send = control.value === 'send';
    const input = { classId: value(form, 'class'), title: value(form, 'title'), description: value(form, 'description'),
      startsAt: value(form, 'startsAt'), dueAt: value(form, 'dueAt'), items: takeItems(), editKey };
    const submit = async () => {
      const saved = await saveCloudAssignment(id, {
        ...input, startsAt: input.startsAt ? deadlineValue(input.startsAt) : null, dueAt: deadlineValue(input.dueAt),
      }, entry?.updatedAt, send);
      dirty = false;
      return () => location.assign(href(page, { assignment: saved.id }));
    };
    if (send) dialog('Giao nhiệm vụ', '<p>Sinh viên của lớp sẽ nhận thông báo trong ứng dụng.</p>', submit, 'Giao nhiệm vụ');
    else run(control, async () => (await submit())(), form.querySelector('.form-message'));
  };
  form.querySelector('[data-cancel-draft]')?.addEventListener('click', () => dialog('Hủy bản nháp', '<p>' + esc(entry.title) + '</p>',
    async () => {
      await actOnCloudAssignment(entry.id, 'cancel', null);
      dirty = false;
      return () => location.assign(href(page, { assignment: entry.id }));
    }, 'Hủy nhiệm vụ', true));
}

export function assignmentReference() {
  const assignmentId = params.get('assignment');
  return assignmentId ? { assignmentId, itemId: params.get('item') } : null;
}

export function studentAssignmentLink(assignmentId) {
  return link(studentPage, 'Về nhiệm vụ', { assignment: assignmentId });
}

export function assignedHref(entry, assignment) {
  const common = { assignment, item: entry.id, system: entry.systemId };
  if (entry.type === 'quiz') return href('student-memory-quiz', { ...common, quiz: entry.contentId });
  if (entry.type === 'flash') return href('student-flashcards', { ...common, group: entry.contentId });
  if (entry.type === 'reading' && entry.contentId === textbook.id) {
    return href('student-system-view', { ...common, view: 'textbook', section: entry.resourceId });
  }
  if (entry.type === 'visual') return href('student-system-view', { ...common, view: 'svg' });
  if (entry.type === 'reading') return href('student-system-view', { ...common, view: 'svg', system: entry.systemId || entry.resourceId });
  return href('student-organ-model', { ...common, organ: entry.organId, resource: entry.resourceId });
}

export function studentAssignmentRows(entries) {
  return entries.length ? table(['Nhiệm vụ', 'Lớp', 'Hạn', 'Tiến độ', ''], entries.map((entry) => [
    esc(entry.title), esc(entry.className), esc(dateTime(entry.dueAt)), badge(progressLabels[entry.status]) +
    (entry.late ? badge('Quá hạn', 'warn') : ''), link(studentPage, 'Xem nhiệm vụ', { assignment: entry.id })
  ]), 'student-assignment-table') : empty('Bạn chưa có nhiệm vụ được giao.');
}

export function studentAssignmentDetail(root, entry) {
  const readable = !entry.readOnly && entry.state !== 'cancelled' &&
    (!entry.startsAt || Date.parse(entry.startsAt) <= Date.now());
  root.innerHTML = link(studentPage, 'Về tổng quan') + heading(entry.title,
    entry.className + ' · Hạn ' + dateTime(entry.dueAt), '<div class="actions">' +
      badge(assignmentLabels[entry.state]) + badge(progressLabels[entry.status]) + '</div>') +
    '<section class="panel"><h2>Yêu cầu hoàn thành</h2><p class="body-copy">' + esc(entry.description) + '</p>' +
    '<p>' + entry.completed + '/' + entry.total + ' mục đã hoàn thành</p>' +
    (!readable ? '<p class="notice">' + (entry.readOnly ? 'Lớp đã lưu trữ.' :
      entry.state === 'cancelled' ? 'Nhiệm vụ đã hủy.' : 'Bắt đầu ' + esc(dateTime(entry.startsAt))) + '</p>' : '') +
    table(['Học liệu', 'Yêu cầu', 'Trạng thái', 'Thao tác'], entry.items.map((item) => {
      const row = entry.rows.find((row) => row.itemId === item.id);
      const outcome = row?.attemptId ? link('student-quiz-result', 'Kết quả ' + row.score + '/' + row.total, { attempt: row.attemptId }) : '';
      const state = row?.completedAt ? 'complete' : row ? 'started' : 'new';
      const status = item.kind === 'reading' ? {
        complete: 'Đã xác nhận đọc', started: 'Đã mở bài đọc', new: 'Chưa mở bài đọc'
      }[state] : progressLabels[state];
      return [esc(item.title) + (item.pages ? '<br><small>' + esc(item.pages) + '</small>' : ''),
        esc(assignmentKinds[item.kind]) + (item.minimumScore != null ? ' · Tối thiểu ' + item.minimumScore + '%' : '') +
          (item.shuffleQuestions ? ' · Đảo câu hỏi' : '') + (item.shuffleOptions ? ' · Đảo đáp án' : ''),
        badge(status),
        '<div class="actions">' + (readable ? '<a class="button secondary" href="' + esc(assignedHref(item, entry.id)) + '">' +
          (row && !row.completedAt ? 'Tiếp tục' : 'Mở học liệu') + '</a>' : '') + outcome + '</div>'];
    })) + '</section>';
}

export function assignmentBanner(data) {
  const { assigned, assignment, progress } = data;
  const completed = progress.rows.some((row) => row.itemId === assigned.id && row.completedAt);
  const manual = !['quiz', 'flash'].includes(assigned.kind);
  const active = assignment.status === 'assigned' && (!assignment.startsAt || Date.parse(assignment.startsAt) <= Date.now()) &&
    (!assignment.dueAt || Date.parse(assignment.dueAt) > Date.now());
  return '<section class="panel assignment-banner"><h2>Nhiệm vụ · ' + esc(assignment.title) + '</h2>' +
    '<p>Hạn ' + esc(dateTime(assignment.dueAt)) + (completed ?
      (assigned.kind === 'reading' ? ' · Đã xác nhận đọc' : ' · Đã hoàn thành') : '') + '</p>' +
    '<div class="actions">' + studentAssignmentLink(assignment.id) + (manual && active && !completed ?
      button(assigned.kind === 'model' ? 'Xác nhận đã khám phá' : 'Xác nhận đã đọc', 'data-confirm-assignment', 'primary') : '') +
    '</div></section>';
}

export function bindAssignmentConfirmation(root, reference, paint) {
  root.querySelector('[data-confirm-assignment]')?.addEventListener('click', (event) => run(event.currentTarget, async () => {
    await confirmCloudAssignmentItem(reference, true);
    await paint();
    ui.feedback('Đã ghi nhận hoàn thành học liệu.');
  }));
}
