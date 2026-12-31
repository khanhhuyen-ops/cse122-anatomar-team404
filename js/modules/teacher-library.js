import { newId } from '../api.js';
import { belongs, contentLabels, contentPages, duplicateContent, saveContent, stateLabels, teacherContentAction,
  teacherMaterials } from './role-content.js';
import { isModelResource } from './organ-model-media.js';
import * as ui from './role-ui.js';

const { badge, button, date, dialog, empty, esc, field, filterText, heading, href, link, option, options, params,
  select, statusColor, value } = ui;
const labels = { ...contentLabels, model: 'Mô hình 3D', resource: 'Tài nguyên bổ trợ' };

export async function library(root, _user, paint) {
  const data = await teacherMaterials();
  const records = data.entries.flatMap((entry) => {
    const version = entry.working || entry.published;
    if (!version) return [];
    const status = entry.archivedAt ? 'archived' : version.state;
    const parent = { entry, version, status, title: version.title, kind: entry.type, scope: version.visibility };
    return [parent, ...(version.resources || []).map((resource) => ({
      ...parent, resource, title: resource.title, kind: isModelResource(resource) ? 'model' : 'resource',
      scope: version.visibility === 'class' || resource.visibility === 'class' ? 'class' : version.visibility
    }))];
  });
  const create = link(contentPages.organ, 'Biên soạn Atlas') +
    link('teacher-library', 'Tài nguyên trên Cloud', { source: 'cloud' }) +
    link(contentPages.visual, 'Tạo sơ đồ', { diagram: '1' }) +
    link(contentPages.quiz, 'Tạo trắc nghiệm', { new: '1' }) +
    link(contentPages.flash, 'Tạo nhóm thẻ', { new: '1' });
  root.innerHTML = heading('Kho học liệu', '', '<div class="actions" id="create-material">' + create + '</div>') +
    '<form class="filters" data-library-filters>' +
    field('Tên học liệu', 'q', params.get('q') || '', 'search') +
    select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems)) +
    select('Cơ quan', 'organ', option('', 'Tất cả cơ quan') + options(data.organs)) +
    select('Loại học liệu', 'kind', option('', 'Tất cả loại') + Object.entries(labels).map(([key, label]) => option(key, label, params.get('kind'))).join('')) +
    select('Trạng thái', 'status', option('', 'Tất cả trạng thái') + ['draft', 'pending', 'published', 'rejected', 'archived']
      .map((key) => option(key, stateLabels[key], params.get('status'))).join('')) +
    select('Phạm vi', 'scope', option('', 'Mọi phạm vi') + option('students', 'Dùng chung cho sinh viên') + option('class', 'Theo lớp')) +
    field('Cập nhật từ ngày', 'since', '', 'date') + '</form>' +
    '<section class="panel" data-library-results aria-label="Danh sách học liệu"></section>';
  const filters = root.querySelector('[data-library-filters]');
  const result = root.querySelector('[data-library-results]');
  function render() {
    const rows = records.map((row, index) => ({ ...row, index })).filter((row) => {
      const organIds = [row.entry.organId, ...['annotations', 'cards', 'questions'].flatMap((key) =>
        (row.version[key] || []).map((entry) => entry.organId))];
      return (row.entry.id === value(filters, 'q') || filterText(row.title).includes(filterText(value(filters, 'q')))) &&
        (!value(filters, 'system') || row.version.systemId === value(filters, 'system')) &&
        (!value(filters, 'organ') || organIds.includes(value(filters, 'organ'))) &&
        (!value(filters, 'kind') || row.kind === value(filters, 'kind')) &&
        (!value(filters, 'status') || row.status === value(filters, 'status')) &&
        (!value(filters, 'scope') || (row.scope === 'class' ? 'class' : 'students') === value(filters, 'scope')) &&
        (!value(filters, 'since') || (row.version.updatedAt || '').slice(0, 10) >= value(filters, 'since'));
    }).sort((a, b) => (b.version.updatedAt || '').localeCompare(a.version.updatedAt || ''));
    result.innerHTML = rows.length ? '<div class="teaching-table"><table><thead><tr>' +
      ['Học liệu', 'Loại', 'Trạng thái', 'Phạm vi', 'Cập nhật', 'Thao tác'].map((text) => '<th scope="col">' + text + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(({ entry, kind, title, status, version, scope, index, resource }) =>
        '<tr><th scope="row">' + esc(title) + (resource ? '<small>' + esc(version.title) + '</small>' : '') +
        (entry.working && entry.published ? '<small>Có phiên bản đang xuất bản</small>' : '') + '</th>' +
        '<td>' + esc(labels[kind]) + '</td><td>' + badge(stateLabels[status], statusColor(status)) + '</td><td>' +
        (scope === 'class' ? 'Theo lớp' : 'Dùng chung') + '</td><td>' + esc(date(version.updatedAt)) + '</td><td><div class="actions">' +
        link(contentPages[entry.type], 'Xem trước', { edit: entry.id, preview: '1', resource: resource?.id }) +
        (kind === 'model' || ['visual', 'organ'].includes(kind) ? link(contentPages[entry.type], 'Trình chiếu',
          { edit: entry.id, teach: '1' }, 'secondary', 'maximize') : '') +
        (resource && entry.published?.resources?.some((item) => item.id === resource.id) && !entry.archivedAt ?
          link('teacher-assignments', 'Giao cho lớp', { new: '1', material: entry.id, type: entry.type, resource: resource.id }) : '') +
        (!resource ? button('Thao tác', 'data-material="' + index + '"') : '') + '</div></td></tr>').join('') +
      '</tbody></table></div>' : empty('Chưa có học liệu khớp bộ lọc.');
  }
  const reload = () => async () => { await paint(); ui.feedback('Đã cập nhật học liệu.'); };
  result.onclick = (event) => {
    const control = event.target.closest('[data-material]');
    if (!control) return;
    const { entry, version, status } = records[Number(control.dataset.material)];
    const editor = contentPages[entry.type];
    const allowed = {
      duplicate: status !== 'archived', send: status === 'draft' || status === 'rejected',
      withdraw: status === 'pending', archive: !entry.published && ['draft', 'rejected'].includes(status)
    };
    const actions = Object.entries({ duplicate: 'Nhân bản', send: 'Gửi duyệt', withdraw: 'Hủy gửi duyệt', archive: 'Lưu trữ bản nháp' })
      .filter(([key]) => allowed[key]);
    const availableOrgans = data.organs.filter((organ) => belongs(organ, version.systemId) && !data.occupiedOrgans.includes(organ.id));
    const copyId = newId();
    const modal = dialog(version.title, '<p>' + esc(stateLabels[status]) + ' · Bản ' + version.versionNumber + '</p>' +
      (version.reviewReason ? '<p>' + esc(version.reviewReason) + '</p>' : '') + '<div class="actions">' +
      (!['pending', 'archived'].includes(status) ? link(editor, entry.working ? 'Chỉnh sửa' : 'Tạo phiên bản chỉnh sửa', { edit: entry.id }) : '') +
      (entry.published && !entry.archivedAt ? link('teacher-assignments', 'Giao học liệu cho lớp', {
        new: '1', material: entry.id, type: entry.type
      }) : '') + '</div>' +
      (actions.length ? select('Thao tác', 'action', actions.map(([key, label]) => option(key, label)).join('')) : '') +
      (allowed.duplicate && entry.type === 'organ' ? '<div data-copy-organ>' +
        select('Cơ quan cho bản sao', 'organ', option('', 'Chọn cơ quan cùng hệ chưa có bài') + options(availableOrgans)) + '</div>' : ''),
    actions.length ? async (form) => {
      const action = value(form, 'action');
      if (action === 'duplicate') {
        const copy = await duplicateContent(entry.type, entry.id, value(form, 'organ'), copyId);
        return () => location.assign(href(editor, { edit: copy.id }));
      }
      if (action === 'send') await saveContent(entry.type, entry.id, version, version.updatedAt, true);
      else await teacherContentAction(entry.type, entry.id, action, version.updatedAt);
      return reload();
    } : null, 'Xác nhận');
    const picker = modal.querySelector('[data-copy-organ]');
    if (picker) modal.querySelector('[name=action]').onchange = (event) => { picker.hidden = event.target.value !== 'duplicate'; };
  };
  filters.oninput = render;
  filters.onsubmit = (event) => { event.preventDefault(); render(); };
  render();
}
