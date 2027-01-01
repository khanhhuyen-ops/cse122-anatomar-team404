import { request, restGet } from '../services/http-client.js';
import { badge, button, dialog, empty, esc, feedback, field, link, option, options, run, select, statusColor, textarea, value } from './role-ui.js';

const kinds = { theory: 'Lý thuyết', svg: 'Sơ đồ SVG', model: 'Mô hình 3D', image: 'Minh họa 2D',
  pdf: 'Tài liệu PDF', video: 'Video', animation: 'Hoạt ảnh' };
const states = { pending: 'Đang chờ', accepted: 'Đã tiếp nhận', rejected: 'Đã từ chối', fulfilled: 'Đã hoàn thành' };

export function studentSuggestionDialog(data, { systemId, organId, kind = 'theory' } = {}, refresh) {
  let id = crypto.randomUUID();
  const system = data.systems.find(({ id }) => id === systemId);
  const initialOrgan = data.organs.find(({ id }) => id === organId);
  const modal = dialog('Gửi đề xuất học liệu',
    select('Hệ cơ quan', 'system', options(data.systems, system?.id || initialOrgan?.systemId), 'required') +
    select('Cơ quan', 'organ', '') +
    select('Loại học liệu', 'kind', Object.entries(kinds).map(([id, label]) => option(id, label, kind)).join('')) +
    field('Tên hoặc chủ đề', 'topicName', initialOrgan?.nameVi || '', 'text', 'required minlength="2" maxlength="120"') +
    textarea('Lý do đề xuất', 'note', '', 'required minlength="10" maxlength="1200" rows="4"'), async (form) => {
      const result = await request('/rest/v1/rpc/cloud_submit_student_suggestion', { method: 'POST', body: {
        p_id: id, p_system: value(form, 'system'), p_organ: value(form, 'organ') || null,
        p_kind: value(form, 'kind'), p_name: value(form, 'topicName'), p_note: value(form, 'note'),
      } });
      return () => {
        feedback(result.duplicate ? 'Đề xuất này đang được xử lý.' : 'Đã gửi đề xuất học liệu.');
        return refresh?.();
      };
    }, 'Gửi đề xuất');
  const form = modal.querySelector('form');
  function refreshOrgans(selected = '') {
    const system = form.elements.system.value;
    form.elements.organ.innerHTML = option('', 'Đề xuất sơ đồ cho hệ') +
      options(data.organs.filter(({ systemId, systemIds }) => systemId === system || systemIds?.includes(system)), selected);
  }
  function refreshKinds() {
    const hasOrgan = Boolean(form.elements.organ.value);
    for (const option of form.elements.kind.options) option.disabled = !hasOrgan && option.value !== 'svg';
    if (!hasOrgan) form.elements.kind.value = 'svg';
  }
  form.elements.system.onchange = () => {
    refreshOrgans();
    refreshKinds();
  };
  form.elements.organ.onchange = refreshKinds;
  form.oninput = () => { id = crypto.randomUUID(); };
  refreshOrgans(initialOrgan?.id);
  refreshKinds();
}

export async function mountStudentSuggestions(root, userId, catalog, selection = {}) {
  if (!root || !userId) return;
  root.innerHTML = '<p role="status">Đang tải đề xuất…</p>';
  const refresh = () => mountStudentSuggestions(root, userId, catalog, selection);
  try {
    const [data, rows] = await Promise.all([
      typeof catalog === 'function' ? catalog() : catalog,
      restGet('topic_suggestions', {
        select: 'requested_name,status,note,response_vi,system_id,organ_id,kind,target_content_id',
        eq: { requester_id: userId, organ_id: selection.organId }, order: 'created_at.desc',
      }, { useCache: false }),
    ]);
    if (!root.isConnected) return;
    root.innerHTML = '<div class="section-heading"><h2>Yêu cầu của tôi</h2>' +
      button('Gửi đề xuất', 'data-student-suggest') + '</div>' +
      (rows.length ? rows.map((row) => '<article class="record"><div><strong>' + esc(row.requested_name) +
        '</strong><p>' + esc(row.note) + '</p>' +
        (row.response_vi ? '<p>' + esc(row.response_vi) + '</p>' : '') +
        '</div>' + badge(states[row.status] || row.status, statusColor(row.status)) +
        (row.status !== 'fulfilled' || !row.target_content_id ? '' : row.organ_id ?
          link('student-organ-model', 'Mở học liệu', { organ: row.organ_id, system: row.system_id,
            lesson: row.target_content_id, tab: row.kind === 'animation' ? 'video' : row.kind === 'svg' ? 'image' : row.kind })
          : link('student-system-view', 'Mở học liệu', { view: 'svg', system: row.system_id, diagram: row.target_content_id })) +
        '</article>').join('') : empty('Bạn chưa gửi đề xuất.'));
    root.querySelector('[data-student-suggest]').onclick = () => studentSuggestionDialog(data, selection, refresh);
  } catch {
    if (!root.isConnected) return;
    root.innerHTML = '<p role="status">Chưa tải được yêu cầu học liệu.</p>' + button('Thử lại', 'data-suggestions-retry');
    root.querySelector('[data-suggestions-retry]').onclick = (event) => run(event.currentTarget, refresh);
  }
}
