import { contentLabels } from './role-content.js';
import { isModelResource } from './organ-model-media.js';
import { table } from './assignment-pages.js';
import { badge, button, date, dialog, empty, esc, link, option, options, params, select } from './role-ui.js';

const rightsFields = ['path', 'sourceUrl', 'author', 'license', 'altText'];
export const needsRightsReview = (asset) => asset.rightsStatus !== 'confirmed' || rightsFields.some((key) => !asset[key]);

export function publishedVersions(data) {
  const versionIds = new Set(data.publishedContent.map((entry) => entry.publishedVersionId));
  return data.contentVersions.filter((entry) => entry.state === 'published' && versionIds.has(entry.id));
}

export function coverageTable(data) {
  const published = publishedVersions(data);
  const categories = [...Object.entries(contentLabels), ['model', 'Mô hình 3D']];
  const systems = data.systems.filter((entry) => !entry.archivedAt);
  return systems.length ? table(['Hệ', ...categories.map(([, label]) => label)], systems.map((system) => [
    esc(system.nameVi), ...categories.map(([type]) => {
      const items = published.filter((entry) => entry.systemId === system.id &&
        (type === 'model' ? entry.resources?.some(isModelResource) : entry.contentType === type));
      const label = items.length ? items.length + ' học liệu' : 'Chưa có';
      return link('admin-review-queue', label, { system: system.id, type });
    })
  ])) : empty('Chưa có hệ cơ quan đang hoạt động.');
}

function versionFields(version, data) {
  const scope = (entry) => entry.visibility === 'class' ? entry.classIds.map((id) =>
    data.classes.find((group) => group.id === id)?.name || id).join(', ') :
    entry.visibility === 'public' ? 'Phạm vi công khai theo cấu hình' : 'Dùng chung cho sinh viên';
  const organName = (id) => data.organs.find((organ) => organ.id === id)?.nameVi || id || '';
  const text = (values) => values.filter(Boolean).join(' · ');
  return new Map([
    ['Tiêu đề', version.title], ['Cơ quan', organName(version.organId)], ['Tên khoa học', version.scientificName],
    ['Hệ cơ quan', data.systems.find((entry) => entry.id === version.systemId)?.nameVi],
    ['Phạm vi', scope(version)], ['Vị trí', version.location], ['Chức năng', version.function],
    ['Cấu tạo', version.anatomy], ['Tóm tắt', version.summary], ['Nguồn lý thuyết', version.sourceUrl],
    ['Chú thích', version.annotations?.map((entry) => text([organName(entry.organId), entry.labelVi])).join('\n')],
    ['Trắc nghiệm', version.questions?.map((question) => [
      text([question.promptVi, organName(question.organId), question.kind === 'svg' && 'Định vị SVG']),
      ...question.options.map((choice) => text([choice.id, choice.label, organName(choice.regionId)])),
      'Đáp án đúng ' + question.correctOptionId, question.explanationVi
    ].join('\n')).join('\n\n')],
    ['Thẻ ghi nhớ', version.cards?.map((card) => text([organName(card.organId), card.front, card.back])).join('\n')],
    ['Tài nguyên', version.resources?.map((entry) => [
      text([entry.title, entry.kind, entry.url || entry.upload?.name, entry.author, entry.sourceUrl, entry.license, scope(entry)]),
      text([entry.altText, entry.modelLocation, entry.modelFunction]),
      ...(entry.partFiles || []).flatMap((part) => [part.upload?.name, ...part.meshes.map((mesh) =>
        text([mesh.name, mesh.modelLocation, mesh.modelFunction, organName(mesh.structureId)]))])
    ].filter(Boolean).join('\n')).join('\n\n')]
  ]);
}

function comparison(request, data) {
  const next = data.contentVersions.find((entry) => entry.id === request.versionId);
  if (!next) return empty('Không tìm thấy phiên bản yêu cầu.');
  const previous = Object.hasOwn(request, 'comparedVersionId') ?
    data.contentVersions.find((entry) => entry.id === request.comparedVersionId) :
    request.status === 'pending' ? publishedVersions(data).find((entry) => entry.contentId === next.contentId) : null;
  const before = previous ? versionFields(previous, data) : new Map();
  const after = versionFields(next, data);
  const diff = [...after].filter(([key, value]) => (before.get(key) || '') !== (value || ''));
  const pinned = previous ? data.assignments.filter((entry) => entry.status === 'assigned' &&
    data.classes.some((group) => group.id === entry.classId && group.status === 'open') &&
    entry.items.some((item) => item.versionId === previous.id)) : [];
  return (previous ? '<p>Bản ' + esc(previous.versionNumber) + ' → bản ' + esc(next.versionNumber) + '</p>' :
    '<p>Nội dung bản ' + esc(next.versionNumber) + ' · Chưa có phiên bản đối chiếu trong hồ sơ.</p>') +
    (previous ? '<p>' + pinned.length + ' nhiệm vụ đang dùng bản trước.</p>' +
      (pinned.length ? '<ul>' + pinned.map((entry) => '<li>' + esc(entry.title) + ' · ' +
        esc(data.classes.find((group) => group.id === entry.classId)?.name) + '</li>').join('') + '</ul>' : '') : '') +
    (diff.length ? table(['Hạng mục', 'Bản trước', 'Bản đang xem'], diff.map(([key, value]) => [
      esc(key), '<div class="body-copy">' + esc(before.get(key) || '—') + '</div>',
      '<div class="body-copy">' + esc(value || '—') + '</div>'
    ])) : empty('Các trường đang theo dõi giống nhau.'));
}

const statuses = { published: 'Đã xuất bản', rejected: 'Bị từ chối', withdrawn: 'Đã rút' };

export function moderationHistory(data) {
  const status = params.get('history');
  const system = params.get('system');
  const type = params.get('type');
  const matches = (entry) => (!system || entry.systemId === system) && (!type || (type === 'model' ?
    entry.resources?.some(isModelResource) : entry.contentType === type));
  const versions = new Map(data.contentVersions.map((entry) => [entry.id, entry]));
  const entries = data.moderationRequests.filter((entry) => entry.status !== 'pending' && (!status || entry.status === status) &&
    versions.has(entry.versionId) && matches(versions.get(entry.versionId)))
    .sort((a, b) => (b.decidedAt || b.updatedAt).localeCompare(a.decidedAt || a.updatedAt));
  const history = '<section class="panel"><h2>Lịch sử duyệt học liệu</h2><form class="filters">' +
    select('Hệ cơ quan', 'system', option('', 'Tất cả hệ') + options(data.systems, system)) +
    select('Học liệu', 'type', option('', 'Tất cả loại') +
      [...Object.entries(contentLabels), ['model', 'Mô hình 3D']].map(([id, label]) => option(id, label, type)).join('')) +
    select('Quyết định', 'history', option('', 'Tất cả quyết định') +
      Object.entries(statuses).map(([id, label]) => option(id, label, status)).join('')) +
    '<button>Áp dụng</button></form>' + (entries.length ?
      table(['Học liệu', 'Quyết định', 'Người xử lý', 'Ngày', 'Lý do', ''], entries.map((entry) => [
        esc(versions.get(entry.versionId).title) + ' · Bản ' + esc(versions.get(entry.versionId).versionNumber),
        badge(statuses[entry.status] || entry.status),
        esc(data.users.find((user) => user.id === (entry.reviewedBy || entry.submittedBy))?.displayName || '—'),
        esc(date(entry.decidedAt || entry.updatedAt)), esc(entry.reviewReason || '—'),
        button('Xem phiên bản', 'data-compare="' + esc(entry.id) + '"')
      ])) : empty('Chưa có quyết định phù hợp.')) + '</section>';
  if (!system && !type) return history;
  const published = publishedVersions(data).filter(matches);
  return '<section class="panel"><h2>Học liệu đang xuất bản theo bộ lọc</h2>' + (published.length ?
    table(['Học liệu', 'Loại', 'Bản', ''], published.map((entry) => [
      esc(entry.title), esc(contentLabels[entry.contentType]), esc(entry.versionNumber),
      button('Xem nội dung', 'data-published-version="' + esc(entry.id) + '"')
    ])) : empty('Chưa có học liệu đã duyệt trong mục này.')) + '</section>' + history;
}

export function bindModerationComparisons(root, data) {
  root.querySelectorAll('[data-compare]').forEach((control) => {
    control.onclick = () => {
      const request = data.moderationRequests.find((entry) => entry.id === control.dataset.compare);
      dialog('Đối chiếu phiên bản', comparison(request, data));
    };
  });
  root.querySelectorAll('[data-published-version]').forEach((control) => {
    control.onclick = () => dialog('Học liệu đang xuất bản', comparison({
      versionId: control.dataset.publishedVersion, comparedVersionId: null
    }, data));
  });
}
