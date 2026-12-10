
import { check, now, record, withRole } from '../api.js';

const collections = { organ: 'organLessons', visual: 'visualLessons', quiz: 'quizzes', flash: 'flashcardGroups' };
export const mediaTypes = { image: 'Minh họa 2D', model: 'Mô hình 3D', pdf: 'PDF', video: 'Video', animation: 'Hoạt ảnh', svg: 'Sơ đồ SVG', theory: 'Lý thuyết' };
export const stateLabels = { draft: 'Bản nháp', pending: 'Chờ duyệt', rejected: 'Bị từ chối', published: 'Đã xuất bản', archived: 'Đã lưu trữ', accepted: 'Đã tiếp nhận', fulfilled: 'Đã hoàn tất' };

export const belongs = (organ, system) => {
  if (!organ) return false;
  const memberships = Array.isArray(organ.memberships) ? organ.memberships : [];
  if (memberships.some((entry) =>
    entry?.systemId === system && ['primary', 'functional'].includes(entry?.role))) return true;
  const systemIds = Array.isArray(organ.systemIds)
    ? organ.systemIds
    : (organ.systemId ? [organ.systemId] : []);
  return systemIds.includes(system);
};

export function safeUrl(value, local = false) {
  const url = String(value ?? '').trim();
  if (local && /^assets\/(?:[\w-]+\/)*[\w.-]+$/i.test(url) && !url.split('/').includes('..')) return '../' + url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : '';
  } catch {
    return '';
  }
}

export function item(db, type, id) {
  const entity = (Array.isArray(db?.[collections[type]]) ? db[collections[type]] : [])
    .find((entry) => entry?.id === id);
  check(entity, 404, 'Không tìm thấy học liệu.');
  return entity;
}

const version = (db, id) => (Array.isArray(db?.contentVersions) ? db.contentVersions : [])
  .find((entry) => entry?.id === id);
const working = (db, entity) => (Array.isArray(db?.contentVersions) ? db.contentVersions : [])
  .filter((entry) => entry?.contentId === entity?.id && ['draft', 'pending', 'rejected'].includes(entry?.state))
  .at(-1);
const current = (db, entity) => !entity.archivedAt && version(db, entity.publishedVersionId);

export function hasScope(db, studentId, scope) {
  if (!scope) return false;
  if (scope.visibility !== 'class') return true;
  const classIds = Array.isArray(scope.classIds) ? scope.classIds : [];
  return (Array.isArray(db?.classes) ? db.classes : []).some((entry) => entry?.status === 'open' &&
    classIds.includes(entry.id) && Array.isArray(entry.studentIds) && entry.studentIds.includes(studentId));
}

export function available(db, type, studentId) {
  return (Array.isArray(db?.[collections[type]]) ? db[collections[type]] : []).flatMap((entity) => {
    if (!entity || typeof entity !== 'object') return [];
    const publication = current(db, entity);
    if (!publication || !hasScope(db, studentId, publication)) return [];
    const data = structuredClone(publication);
    if (type === 'quiz' || type === 'flash') {
      const key = type === 'quiz' ? 'questions' : 'cards';
      const entries = Array.isArray(data[key]) ? data[key] : [];
      data.relatedOrganIds = [...new Set(entries.map((entry) => entry?.organId).filter(Boolean))];
      data.count = entries.length;
      delete data[key];
    }
    if (type === 'organ') data.resources = (Array.isArray(data.resources) ? data.resources : [])
      .filter((media) => hasScope(db, studentId, media));
    if (type === 'visual' && (!data.svg || !hasScope(db, studentId, data.svg))) return [];
    return [{ ...data, id: entity.id, versionId: publication.id, organId: entity.organId || publication.organId }];
  });
}

export function catalog(db, publicOnly = false) {
  const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : []).filter((system) =>
    system && !system.archivedAt && (!publicOnly || system.isPublic !== false));
  const systemIds = new Set(systems.map((system) => system.id));
  const organs = (Array.isArray(db?.organs) ? db.organs : []).filter((organ) => organ && !organ.archivedAt &&
    (Array.isArray(organ.systemIds) ? organ.systemIds : (organ.systemId ? [organ.systemId] : []))
      .some((systemId) => systemIds.has(systemId)));
  return { systems, organs, layers: Array.isArray(db?.visualLayers) ? db.visualLayers : [] };
}

export function studentCatalog() {
  return withRole('student', (db, user) => {
    const catalogData = catalog(db, true);
    const publishedLessons = available(db, 'organ', user.id);
    const publishedOrganIds = new Set(publishedLessons.map((lesson) => lesson.organId));
    const fallbackLessons = catalogData.organs
      .filter((organ) => !publishedOrganIds.has(organ.id))
      .map((organ) => {
        const systemId = (organ.systemIds || (organ.systemId ? [organ.systemId] : []))
          .find((id) => catalogData.systems.some((system) => system.id === id));
        const system = catalogData.systems.find((entry) => entry.id === systemId);
        const description = String(organ.descriptionVi || organ.description || '').trim();
        const fallbackDescription = description ||
          `${organ.nameVi || 'Cơ quan'} thuộc ${system?.nameVi || 'hệ cơ quan'} và đang được bổ sung kiến thức chi tiết.`;
        const firstSourceId = (system?.sourceIds || organ.sourceIds || []).find((id) => db.anatomySources?.[id]?.url);
        const sourceUrl = firstSourceId ? db.anatomySources[firstSourceId].url :
          'https://ifaa.net/committees/anatomical-terminology-fipat/fipat-ifaa-terminologies/';
        const organKey = organ.id.split('.').at(-1);
        const resources = (Array.isArray(db.organModels) ? db.organModels : [])
          .filter((asset) => asset?.status === 'ready' &&
            (asset.organId === organ.id ||
              asset.meshName === organKey ||
              asset.meshName === organ.nameEn?.toLowerCase()))
          .map((asset) => ({
            id: `fallback.${organ.id}.${asset.id}`,
            assetId: asset.id,
            kind: asset.kind,
            title: asset.title,
            url: /^assets\//i.test(asset.path || '') ? `../${asset.path}` : asset.path,
            sourceUrl: asset.sourceUrl,
            author: asset.author,
            license: asset.license,
            altText: asset.altText || `${organ.nameVi} - ${asset.title}`,
            meshName: asset.meshName,
            visibility: 'public',
            classIds: [],
          }));
        return {
          id: `fallback.lesson.${organ.id}`,
          versionId: `fallback.version.${organ.id}`,
          organId: organ.id,
          systemId,
          title: organ.nameVi,
          nameEn: organ.nameEn || '',
          location: organ.locationVi || fallbackDescription,
          function: organ.functionVi || fallbackDescription,
          anatomy: organ.anatomyVi || fallbackDescription,
          descriptionVi: fallbackDescription,
          sourceUrl,
          resources,
          visibility: 'public',
          classIds: [],
        };
      });
    return {
      ...catalogData,
      lessons: [...publishedLessons, ...fallbackLessons],
      visuals: available(db, 'visual', user.id),
      quizzes: available(db, 'quiz', user.id),
      groups: available(db, 'flash', user.id),
      suggestions: (Array.isArray(db.topicSuggestions) ? db.topicSuggestions : [])
        .filter((entry) => entry?.requesterId === user.id)
    };
  });
}

function owned(db, type, id, user) {
  const entity = item(db, type, id);
  check(entity.ownerId === user.id, 404, 'Không tìm thấy học liệu bạn phụ trách.');
  return entity;
}

export function teacherContent(type, id) {
  return withRole('teacher', (db, user) => {
    const entities = id ? [owned(db, type, id, user)] : db[collections[type]].filter((entry) => entry.ownerId === user.id);
    return {
      ...catalog(db),
      classes: db.classes.filter((entry) => entry.teacherId === user.id),
      assets: db.organModels.filter((entry) => entry.status === 'ready'),
      entries: entities.map((entity) => ({
        ...entity, working: working(db, entity), published: version(db, entity.publishedVersionId)
      }))
    };
  });
}

function required(value, label) {
  const normalized = String(value ?? '').trim();
  check(normalized, 422, 'Bổ sung ' + label + '.');
  return normalized;
}

function visibility(db, user, input) {
  check(['public', 'class'].includes(input.visibility), 422, 'Chọn phạm vi hiển thị.');
  const classIds = input.visibility === 'class' ? [...new Set(input.classIds)] : [];
  if (input.visibility === 'class') {
    check(classIds.length && classIds.every((id) => db.classes.some((entry) =>
      entry.id === id && entry.teacherId === user.id && entry.status === 'open')), 422, 'Chọn ít nhất một lớp đang mở do bạn phụ trách.');
  }
  return { visibility: input.visibility, classIds };
}

function material(db, user, input, assetOnly = false) {
  const asset = input.assetId && db.organModels.find((entry) => entry.id === input.assetId && entry.status === 'ready' && entry.kind === input.kind);
  check(!input.assetId || asset, 422, 'Tài nguyên thư viện chưa sẵn sàng hoặc sai loại.');
  check(!assetOnly || asset || safeUrl(input.url), 422, 'Chọn sơ đồ SVG hoặc nhập URL HTTPS.');
  check(Object.hasOwn(mediaTypes, input.kind) && input.kind !== 'theory', 422, 'Loại tài nguyên không hợp lệ.');
  const scope = visibility(db, user, input);
  const url = safeUrl(asset?.path || input.url, Boolean(asset));
  const source = safeUrl(asset?.sourceUrl || input.sourceUrl);
  check(url && source, 422, 'Tài nguyên cần đường dẫn hợp lệ và URL nguồn HTTPS.');
  check(scope.visibility !== 'public' || !asset || asset.publicUseAllowed, 422, 'Tài nguyên này chỉ được dùng trong lớp.');
  return {
    id: input.id || crypto.randomUUID(), kind: input.kind, assetId: asset?.id || '', url, sourceUrl: source,
    title: required(input.title || asset?.title, 'tên tài nguyên'),
    author: required(asset?.author || input.author, 'tác giả tài nguyên'),
    license: required(asset?.license || input.license, 'giấy phép tài nguyên'),
    altText: required(input.altText || asset?.altText || input.title, 'mô tả tài nguyên'),
    meshName: (input.meshName || asset?.meshName || '').trim(), ...scope
  };
}

function payload(db, user, type, input, sending) {
  const systemId = input.systemId;
  check(db.bodySystems.some((system) => system.id === systemId), 422, 'Chọn hệ cơ quan.');
  const data = { systemId, title: required(input.title, 'tiêu đề'), ...visibility(db, user, input) };

  if (type === 'organ') {
    const organId = input.organId || '';
    const proposedName = input.proposedName.trim();
    check(organId ? belongs(db.organs.find((organ) => organ.id === organId), systemId) : proposedName,
      422, 'Chọn cơ quan thuộc hệ hoặc nhập tên cơ quan đề xuất.');
    const text = { location: input.location.trim(), function: input.function.trim(), anatomy: input.anatomy.trim() };
    const sourceUrl = safeUrl(input.sourceUrl);
    if (sending) check(Object.values(text).every(Boolean) && sourceUrl, 422, 'Bổ sung vị trí, chức năng, cấu tạo và URL nguồn HTTPS.');
    return { ...data, organId, proposedName, ...text, sourceUrl,
      resources: input.resources.map((entry) => material(db, user, entry)) };
  }

  if (type === 'visual') {
    const svg = input.svg.assetId || input.svg.url ? material(db, user, input.svg, true) : null;
    const annotations = input.annotations.map((entry) => {
      check(belongs(db.organs.find((organ) => organ.id === entry.organId), systemId), 422, 'Chú thích cần cơ quan thuộc hệ đã chọn.');
      check(String(entry.x).trim() !== '' && String(entry.y).trim() !== '' &&
        [entry.x, entry.y].map(Number).every((value) => value >= 0 && value <= 1), 422, 'Tọa độ chú thích phải từ 0 đến 1.');
      return { id: entry.id || crypto.randomUUID(), organId: entry.organId, labelVi: required(entry.labelVi, 'nhãn chú thích'),
        x: Number(entry.x), y: Number(entry.y) };
    });
    if (sending) check(svg && annotations.length, 422, 'Sơ đồ cần ảnh SVG và ít nhất một chú thích.');
    return { ...data, svg, annotations };
  }

  const entries = type === 'quiz' ? input.questions : input.cards;
  if (sending) check(entries.length, 422, type === 'quiz' ? 'Thêm ít nhất một câu hỏi.' : 'Thêm ít nhất một thẻ.');
  const rows = entries.map((entry) => {
    const organId = entry.organId || '';
    check(!organId || belongs(db.organs.find((organ) => organ.id === organId), systemId), 422, 'Cơ quan phải thuộc hệ của bộ.');
    const common = { id: entry.id || crypto.randomUUID(), organId };
    if (type === 'flash') return { ...common, front: required(entry.front, 'mặt trước'), back: required(entry.back, 'mặt sau') };
    const options = entry.options.map(({ id, label }) => ({ id, label: required(label, 'phương án ' + id) }));
    check(options.length === 4 && new Set(options.map((option) => option.label.toLowerCase())).size === 4 &&
      options.some((option) => option.id === entry.correctOptionId), 422, 'Cần bốn phương án khác nhau và một đáp án đúng.');
    return { ...common, promptVi: required(entry.promptVi, 'nội dung câu hỏi'), options,
      correctOptionId: entry.correctOptionId, explanationVi: required(entry.explanationVi, 'giải thích') };
  });
  return { ...data, [type === 'quiz' ? 'questions' : 'cards']: rows };
}

export function saveContent(type, id, input, revision, send = false) {
  return withRole('teacher', (db, user) => {
    const data = payload(db, user, type, input, send);
    const entity = id ? owned(db, type, id, user) : record({ ownerId: user.id, publishedVersionId: null, archivedAt: null });
    const draft = working(db, entity);
    check(!entity.archivedAt && draft?.state !== 'pending' &&
      (draft || current(db, entity))?.updatedAt === revision, 409, 'Học liệu đã thay đổi. Tải lại trước khi lưu.');
    if (type === 'organ' && data.organId) {
      check(!entity.organId || entity.organId === data.organId, 422, 'Bài hiện có phải giữ nguyên cơ quan.');
      check(!db.organLessons.some((entry) => !entry.archivedAt && entry.id !== id && entry.organId === data.organId),
        409, 'Cơ quan đã có bài học. Liên hệ quản trị viên nếu cần bàn giao.');
    }
    if (!id) db[collections[type]].push(entity);
    if (type === 'organ') entity.organId = data.organId;
    const next = draft?.state === 'draft' ? draft : record({
      contentId: entity.id, contentType: type,
      versionNumber: db.contentVersions.filter((entry) => entry.contentId === entity.id).length + 1
    });
    if (next !== draft) db.contentVersions.push(next);
    Object.assign(next, data, { updatedAt: now(), state: send ? 'pending' : 'draft' });
    if (send) db.moderationRequests.push(record({
      contentId: entity.id, contentType: type, versionId: next.id, submittedBy: user.id, status: 'pending'
    }));
    return { id: entity.id, version: next };
  }, true);
}

export function teacherContentAction(type, id, action, revision) {
  return withRole('teacher', (db, user) => {
    const entity = owned(db, type, id, user);
    const draft = working(db, entity);
    check(!entity.archivedAt && draft && draft.updatedAt === revision, 409, 'Trạng thái đã thay đổi. Tải lại dữ liệu.');
    if (action === 'withdraw') {
      const request = db.moderationRequests.find((entry) => entry.versionId === draft.id && entry.status === 'pending');
      check(draft.state === 'pending' && request, 409, 'Yêu cầu đã được xử lý.');
      Object.assign(request, { status: 'withdrawn', updatedAt: now() });
      Object.assign(draft, { state: 'draft', updatedAt: now() });
    } else {
      check(action === 'archive' && !entity.publishedVersionId && draft.state !== 'pending', 409, 'Cần rút yêu cầu hoặc liên hệ quản trị viên để lưu trữ.');
      entity.archivedAt = now();
    }
  }, true);
}

function notify(db, recipientId, event, entityId, target = {}) {
  if (recipientId) db.notifications.push(record({ recipientId, event, entityId, readAt: null, ...target }));
}

function matching(suggestion, type, data, entity) {
  if (suggestion.topicType === 'system') return type === 'visual' && data.systemId === suggestion.systemId;
  if (type !== 'organ' || entity.organId !== suggestion.organId) return false;
  return !suggestion.kind || suggestion.kind === 'theory' || data.resources.some((resource) => resource.kind === suggestion.kind);
}

function suggestionVisible(db, suggestion, data) {
  if (!suggestion.requesterId || !hasScope(db, suggestion.requesterId, data)) return !suggestion.requesterId;
  if (suggestion.topicType === 'system') return Boolean(data.svg && hasScope(db, suggestion.requesterId, data.svg));
  return !suggestion.kind || suggestion.kind === 'theory' ||
    data.resources?.some((resource) => resource.kind === suggestion.kind && hasScope(db, suggestion.requesterId, resource));
}

function completeSuggestion(db, suggestion, data) {
  Object.assign(suggestion, { status: 'fulfilled', fulfilledAt: now(), updatedAt: now(), fulfilledVersionId: data.id });
  notify(db, suggestion.requesterId, 'suggestion-fulfilled', suggestion.id, { contentId: data.contentId });
}

export function submitSuggestion(input) {
  return withRole('student', (db, user) => {
    const organ = db.organs.find((entry) => entry.id === input.organId);
    const system = db.bodySystems.find((entry) => entry.id === input.systemId);
    const isSystem = input.kind === 'svg' && !input.organId;
    check(system && (isSystem || belongs(organ, system.id)) && Object.hasOwn(mediaTypes, input.kind), 422, 'Chọn cơ quan hoặc hệ và loại học liệu.');
    const previous = db.topicSuggestions.find((entry) => entry.requesterId === user.id && entry.organId === input.organId &&
      entry.systemId === system.id && entry.kind === input.kind && ['pending', 'accepted'].includes(entry.status));
    if (previous) return { ...previous, duplicate: true };
    const suggestion = record({
      source: 'student', topicType: isSystem ? 'system' : 'organ', requesterId: user.id, status: 'pending',
      assigneeId: db.users.find((entry) => entry.id === system.teacherId && entry.role === 'teacher' && entry.status === 'active')?.id || null,
      systemId: system.id, organId: input.organId, kind: input.kind, requestedName: isSystem ? system.nameVi : organ.nameVi,
      note: required(input.note, 'chi tiết đề xuất')
    });
    db.topicSuggestions.push(suggestion);
    return suggestion;
  }, true);
}

export function handleSuggestion(id, action, input) {
  return withRole('teacher', (db, user) => {
    const suggestion = db.topicSuggestions.find((entry) => entry.id === id && entry.assigneeId === user.id);
    check(suggestion, 404, 'Đề xuất không còn được giao cho bạn.');
    if (action === 'link') {
      check(suggestion.status === 'accepted', 409, 'Tiếp nhận đề xuất trước khi liên kết học liệu.');
      const type = suggestion.topicType === 'system' ? 'visual' : 'organ';
      const entity = owned(db, type, input.targetContentId, user);
      const data = working(db, entity) || current(db, entity);
      check(data && !entity.archivedAt && matching(suggestion, type, data, entity), 422, 'Học liệu phải khớp cơ quan, hệ và loại được yêu cầu.');
      suggestion.targetContentId = entity.id;
    } else {
      check(suggestion.status === 'pending' && ['accept', 'reject'].includes(action), 409, 'Đề xuất đã được xử lý.');
      suggestion.status = action === 'accept' ? 'accepted' : 'rejected';
    }
    suggestion.responseVi = action === 'reject' ? required(input.responseVi, 'lý do từ chối') : input.responseVi.trim();
    suggestion.updatedAt = now();
    notify(db, suggestion.requesterId, 'suggestion-' + action, suggestion.id);
  }, true);
}

// A05 integration. The role pages only submit and withdraw their own drafts.
export function moderationQueue() {
  return withRole('admin', (db) => db.moderationRequests.filter((entry) => entry.status === 'pending')
    .map((entry) => ({ ...entry, version: version(db, entry.versionId) })));
}

export function decideContent(requestId, approve, reason = '', confirmedOrganId = '') {
  return withRole('admin', (db, user) => {
    const request = db.moderationRequests.find((entry) => entry.id === requestId);
    check(request?.status === 'pending', 409, 'Yêu cầu đã được xử lý.');
    const entity = item(db, request.contentType, request.contentId);
    const data = version(db, request.versionId);
    check(data?.state === 'pending' && !entity.archivedAt, 409, 'Phiên bản đã thay đổi.');
    if (approve) {
      const owner = db.users.find((entry) => entry.id === entity.ownerId && entry.role === 'teacher' && entry.status === 'active');
      check(owner, 409, 'Cần bàn giao học liệu cho giảng viên đang hoạt động trước khi duyệt.');
      visibility(db, owner, data);
      const resources = data.resources || (data.svg ? [data.svg] : []);
      resources.forEach((resource) => {
        visibility(db, owner, resource);
        if (resource.assetId) check(db.organModels.some((asset) => asset.id === resource.assetId && asset.status === 'ready' &&
          asset.kind === resource.kind && (resource.visibility !== 'public' || asset.publicUseAllowed)),
        409, 'Tài nguyên thư viện không còn sẵn sàng hoặc đã đổi quyền.');
      });
    }
    if (approve && request.contentType === 'organ' && !entity.organId) {
      const existing = db.organs.find((entry) => entry.id === confirmedOrganId);
      const normalizedName = data.proposedName.toLocaleLowerCase('vi');
      const duplicate = db.organs.find((entry) => entry.nameVi.toLocaleLowerCase('vi') === normalizedName);
      check(existing || !duplicate, 409, 'Chọn định danh đã có cho cơ quan trùng tên.');
      check(!confirmedOrganId || belongs(existing, data.systemId), 422, 'Định danh xác nhận phải thuộc hệ của bài.');
      entity.organId = existing?.id || 'organ.' + crypto.randomUUID();
      check(!db.organLessons.some((entry) => entry.id !== entity.id && !entry.archivedAt && entry.organId === entity.organId),
        409, 'Cơ quan đã có bài học hiện hành.');
      data.organId = entity.organId;
      if (!existing) db.organs.push({
        id: entity.organId, nameVi: data.proposedName, kind: 'organ', systemId: data.systemId,
        systemIds: [data.systemId], memberships: [{ systemId: data.systemId, role: 'primary' }], sourceUrl: data.sourceUrl
      });
    }
    if (approve && request.contentType === 'visual') {
      check(!db.visualLessons.some((entry) => entry.id !== entity.id && current(db, entry)?.systemId === data.systemId),
        409, 'Hệ đã có sơ đồ xuất bản. Xử lý sơ đồ hiện hành trước.');
    }
    const state = approve ? 'published' : 'rejected';
    const reviewReason = approve ? '' : required(reason, 'lý do từ chối');
    Object.assign(data, { state, reviewReason, updatedAt: now() });
    Object.assign(request, { status: state, reviewedBy: user.id, decidedAt: now(), updatedAt: now(), reviewReason });
    notify(db, entity.ownerId, 'moderation-' + state, request.id, { contentId: entity.id });
    if (!approve) return;
    entity.publishedVersionId = data.id;
    db.topicSuggestions.filter((entry) => entry.status === 'accepted' && entry.targetContentId === entity.id &&
      matching(entry, request.contentType, data, entity) && suggestionVisible(db, entry, data))
      .forEach((entry) => completeSuggestion(db, entry, data));
  }, true);
}

export function archivePublished(type, id) {
  return withRole('admin', (db) => {
    const entity = item(db, type, id);
    check(current(db, entity) && working(db, entity)?.state !== 'pending', 409, 'Học liệu không còn hiện hành hoặc đang chờ duyệt bản sửa.');
    entity.archivedAt = now();
  }, true);
}

export function confirmPublishedSuggestion(id) {
  return withRole('admin', (db) => {
    const suggestion = db.topicSuggestions.find((entry) => entry.id === id);
    check(suggestion?.status === 'accepted', 409, 'Đề xuất chưa được tiếp nhận hoặc đã hoàn tất.');
    const type = suggestion.topicType === 'system' ? 'visual' : 'organ';
    const entity = item(db, type, suggestion.targetContentId);
    const data = current(db, entity);
    check(data && matching(suggestion, type, data, entity) && suggestionVisible(db, suggestion, data),
      422, 'Học liệu hiện hành chưa đáp ứng đúng yêu cầu hoặc quyền truy cập.');
    completeSuggestion(db, suggestion, data);
  }, true);
}
