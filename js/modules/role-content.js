
import { check, getSession, newId, now, record, withRole } from '../api.js';
import { svgRegionIds } from './atlas-regions.js';
import { getModelFile, removeModelFiles, storeModelFiles } from './model-uploads.js';
import { bundledModelsByOrgan } from './organ-parts-data.js';

const collections = { organ: 'organLessons', visual: 'visualLessons', quiz: 'quizzes', flash: 'flashcardGroups' };
export const mediaTypes = { image: 'Minh họa 2D', model: 'Mô hình 3D', pdf: 'PDF', video: 'Video', animation: 'Hoạt ảnh', svg: 'Sơ đồ SVG', theory: 'Lý thuyết' };
export const stateLabels = { draft: 'Bản nháp', pending: 'Chờ duyệt', rejected: 'Bị từ chối', published: 'Đã xuất bản', archived: 'Đã lưu trữ', accepted: 'Đã tiếp nhận', fulfilled: 'Đã hoàn tất' };
export const contentPages = { organ: 'teacher-visual-builder', visual: 'teacher-visual-builder', quiz: 'teacher-quiz-builder', flash: 'teacher-flashcard-builder' };
export const contentLabels = { organ: 'Tài liệu cơ quan', visual: 'Sơ đồ chú thích', quiz: 'Trắc nghiệm', flash: 'Thẻ ghi nhớ' };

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
function working(db, entity) {
  const published = version(db, entity?.publishedVersionId);
  const versions = Array.isArray(db?.contentVersions) ? db.contentVersions : [];
  return versions.findLast((entry) => entry?.contentId === entity?.id &&
    ['draft', 'pending', 'rejected'].includes(entry?.state) &&
    (!published || entry.versionNumber > published.versionNumber));
}
const current = (db, entity) => !entity?.archivedAt && version(db, entity?.publishedVersionId);

export function ownedClass(db, user, id) {
  const entry = (Array.isArray(db?.classes) ? db.classes : [])
    .find((group) => group?.id === id && group.teacherId === user.id);
  check(entry, 404, 'Không tìm thấy lớp bạn phụ trách.');
  return entry;
}

export function hasScope(db, studentId, scope) {
  if (!scope) return false;
  if (scope.visibility !== 'class') return true;
  const classIds = Array.isArray(scope.classIds) ? scope.classIds : [];
  return (Array.isArray(db?.classes) ? db.classes : []).some((entry) => entry?.status === 'open' &&
    classIds.includes(entry.id) && Array.isArray(entry.studentIds) && entry.studentIds.includes(studentId));
}

function visualResourceScope(visual) {
  const scope = visual?.atlasScope || visual?.svg;
  return scope?.visibility === 'class' ? { visibility: 'class', classIds: scope.classIds } : null;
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
      if (type === 'quiz') {
        data.count3d = entries.filter((entry) => entry?.kind === 'model3d').length;
        data.countSvg = entries.filter((entry) => entry?.kind === 'svg').length;
      }
      delete data[key];
    }

    if (type === 'organ') data.resources = (Array.isArray(data.resources) ? data.resources : [])
      .filter((media) => hasScope(db, studentId, media));
    if (type === 'visual') {
      if (data.svg && !hasScope(db, studentId, data.svg)) return [];
      data.atlasScope = visualResourceScope(publication);
      if (data.atlasScope && !hasScope(db, studentId, data.atlasScope)) return [];
    }

    return [{ ...data, id: entity.id, versionId: publication.id, organId: entity.organId || publication.organId }];
  });
}

export function catalog(db, publicOnly = false) {
  const systems = (Array.isArray(db?.bodySystems) ? db.bodySystems : []).filter((system) =>
    system && !system.archivedAt && (!publicOnly || system.isPublic !== false));
  const organs = (Array.isArray(db?.organs) ? db.organs : []).filter((organ) => organ && !organ.archivedAt &&
    systems.some((system) => belongs(organ, system.id)));
  return { systems, organs, layers: Array.isArray(db?.visualLayers) ? db.visualLayers : [] };
}

export function publicOrganVideos(assets, organId) {
  if (!organId) return [];
  return (Array.isArray(assets) ? assets : []).flatMap((asset) => {
    if (asset?.kind !== 'video' || asset.organId !== organId || asset.status !== 'ready' || !asset.publicUseAllowed) return [];
    const url = safeUrl(asset.path, true);
    if (!url) return [];
    return [{ ...asset, assetId: asset.id, url, poster: safeUrl(asset.poster, true) }];
  });
}

export function studentCatalog() {
  return withRole('student', (db, user) => {
    const catalogData = catalog(db, true);
    const publishedLessons = available(db, 'organ', user.id);
    const publishedOrganIds = new Set(publishedLessons.map((lesson) => lesson.organId));
    const fallbackLessons = catalogData.organs
      .filter((organ) => !publishedOrganIds.has(organ.id))
      .map((organ) => {
        const systemId = catalogData.systems.find((system) => belongs(organ, system.id))?.id;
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
            (asset.kind !== 'video' || (!asset.organId && asset.publicUseAllowed)) &&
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
    const lessons = [...publishedLessons, ...fallbackLessons].map((lesson) => {
      const linked = new Set(lesson.resources.map((entry) => entry.assetId || entry.id));
      const videos = publicOrganVideos(db.organModels, lesson.organId).filter((entry) => !linked.has(entry.id));
      return videos.length ? { ...lesson, resources: [...lesson.resources, ...videos] } : lesson;
    });
    return {
      ...catalogData,
      lessons,
      visuals: available(db, 'visual', user.id),
      quizzes: available(db, 'quiz', user.id),
      groups: available(db, 'flash', user.id),
      suggestions: (Array.isArray(db.topicSuggestions) ? db.topicSuggestions : [])
        .filter((entry) => entry?.requesterId === user.id)
        .map((entry) => ({ ...entry, stage: proposalStage(db, entry) }))
    };
  });
}

function approvedOrganLessons(data) {
  const entities = data.organLessons || data.publishedContent || [];
  return entities.flatMap((entity) => {
    const lesson = current(data, entity);
    const organId = entity?.organId || lesson?.organId;
    return organId && lesson?.state === 'published' ? [{ ...lesson, organId }] : [];
  });
}

function coversQuizScope(material, quiz) {
  if (!quiz || material.visibility !== 'class') return true;
  return quiz.visibility === 'class' && Array.isArray(quiz.classIds) && quiz.classIds.length > 0 &&
    Array.isArray(material.classIds) && quiz.classIds.every((classId) => material.classIds.includes(classId));
}

export function listOrgan3DModels(data, organId, scope) {
  if (!organId) return [];
  const organ = (data.organs || []).find((entry) => entry.id === organId);
  const lessons = Array.isArray(data.lessons) ? data.lessons : approvedOrganLessons(data);
  const models = lessons.filter((lesson) => lesson.organId === organId && coversQuizScope(lesson, scope))
    .flatMap((lesson) => (lesson.resources || [])
      .filter((resource) => resource?.partFiles?.length && coversQuizScope(resource, scope))
      .flatMap((resource) => {
        const parts = resource.partFiles.flatMap((file) => (file.meshes || []).map((mesh) => ({
          id: `${file.id}:${mesh.nodeIndex}`,
          labelVi: mesh.name || mesh.sourceName || `Cấu trúc ${mesh.nodeIndex}`
        })));
        if (new Set(parts.map((part) => part.id)).size < 4) return [];
        return [{
          id: 'glb:' + (resource.id || resource.partFiles[0].id),
          nameVi: organ?.nameVi || resource.title || 'Cơ quan',
          sourceType: 'approved-glb',
          modelEntry: { ...resource, title: resource.title || organ?.nameVi || 'Cơ quan' },
          parts
        }];
      }));
  const bundled = bundledModelsByOrgan.get(organId);
  if (bundled?.parts.length >= 4) {
    models.push({
      id: 'bundled',
      nameVi: organ?.nameVi || bundled.name,
      sourceType: 'bundled',
      modelEntry: { kind: 'model', url: bundled.url, title: bundled.name, sourceUrl: bundled.source },
      parts: bundled.parts.map(([id, labelVi]) => ({ id, labelVi }))
    });
  }
  return models;
}

export function listSeparable3DOrgans(data, systemId = '') {
  return (data.organs || []).filter((organ) =>
    !organ.archivedAt && (!systemId || belongs(organ, systemId)) && listOrgan3DModels(data, organ.id).length);
}

export function getQuiz3DModel(data, question, scope) {
  if (!question?.organId) return null;
  const assignedParts = (question.options || []).map((option) => option.structureId).filter(Boolean);
  return listOrgan3DModels(data, question.organId, scope).find((model) =>
    (!question.modelId || model.id === question.modelId) &&
    assignedParts.every((id) => model.parts.some((part) => part.id === id))) || null;
}

export function getOrgan3DPartLabel(model, structureId) {
  return model?.parts.find((part) => part.id === structureId)?.labelVi || structureId || '';
}

function owned(db, type, id, user) {
  const entity = item(db, type, id);
  check(entity.ownerId === user.id, 404, 'Không tìm thấy học liệu bạn phụ trách.');
  return entity;
}

export function teacherContent(type, id) {
  return withRole('teacher', (db, user) => {
    const entities = id ? [owned(db, type, id, user)] : db[collections[type]].filter((entry) => entry.ownerId === user.id);
    const classes = db.classes.filter((entry) => entry.teacherId === user.id);
    const scopes = [{ visibility: 'students' }, ...classes.filter((entry) => entry.status === 'open')
      .map((entry) => ({ visibility: 'class', classIds: [entry.id] }))];
    const lessons = type === 'quiz' ? approvedOrganLessons(db).flatMap((lesson) => {
      const { organId, visibility, classIds } = lesson;
      const resources = (lesson.resources || []).filter((resource) => resource?.partFiles?.length &&
        scopes.some((scope) => coversQuizScope(lesson, scope) && coversQuizScope(resource, scope)));
      return resources.length ? [{ organId, visibility, classIds, resources: structuredClone(resources) }] : [];
    }) : [];
    return {
      ...catalog(db),
      lessons,
      classes,
      assets: db.organModels.filter((entry) => entry.status === 'ready'),
      unavailableOrganIds: type === 'organ' ? db.organLessons.filter((entry) =>
        !entry.archivedAt && entry.ownerId !== user.id).map((entry) => entry.organId) : [],
      entries: entities.map((entity) => ({
        ...entity, working: working(db, entity), published: version(db, entity.publishedVersionId)
      }))
    };
  });
}

export function teacherMaterialIndex(db, teacherId) {
  return Object.entries(collections).flatMap(([type, key]) => db[key].filter((entry) => entry.ownerId === teacherId).map((entry) => ({
    ...entry, type, working: working(db, entry), published: version(db, entry.publishedVersionId)
  })));
}

export function teacherMaterials() {
  return withRole('teacher', (db, user) => ({
    ...catalog(db), entries: teacherMaterialIndex(db, user.id),
    occupiedOrgans: db.organLessons.filter((entry) => !entry.archivedAt).map((entry) => entry.organId)
  }));
}

export function duplicateContent(type, id, targetOrganId, copyId) {
  return withRole('teacher', (db, user) => {
    const original = owned(db, type, id, user);
    const previousCopy = db[collections[type]].find((entry) => entry.id === copyId && entry.ownerId === user.id && entry.copyOf === id);
    if (previousCopy) return previousCopy;
    check(typeof copyId === 'string' && copyId && !db[collections[type]].some((entry) => entry.id === copyId),
      409, 'Mã bản sao không còn khả dụng.');
    const source = working(db, original) || version(db, original.publishedVersionId);
    check(source && !original.archivedAt, 409, 'Học liệu không còn khả dụng để nhân bản.');
    const content = structuredClone(source);
    if (type === 'organ') {
      check(belongs(db.organs.find((organ) => organ.id === targetOrganId), content.systemId) &&
        !db.organLessons.some((entry) => !entry.archivedAt && entry.organId === targetOrganId),
      422, 'Chọn cơ quan cùng hệ chưa có bài học.');
      content.organId = targetOrganId;
      for (const resource of content.resources) {
        for (const file of resource.partFiles || []) file.meshes.forEach((mesh) => { mesh.structureId = ''; });
      }
    }
    const entity = record({ id: copyId, ownerId: user.id, copyOf: id, publishedVersionId: null, archivedAt: null,
      ...(type === 'organ' ? { organId: targetOrganId } : {}) });
    db[collections[type]].push(entity);
    db.contentVersions.push({ ...content, ...record({
      contentId: entity.id, versionNumber: 1, state: 'draft', reviewReason: '', title: source.title + ' (bản sao)'
    }) });
    return entity;
  }, true);
}

function required(value, label) {
  const normalized = String(value ?? '').trim();
  check(normalized, 422, 'Bổ sung ' + label + '.');
  return normalized;
}

function visibility(db, user, input) {
  check(['public', 'students', 'class'].includes(input.visibility), 422, 'Chọn phạm vi hiển thị.');
  const classIds = input.visibility === 'class' ? [...new Set(input.classIds)] : [];
  if (input.visibility === 'class') {
    check(classIds.length && classIds.every((id) => db.classes.some((entry) =>
      entry.id === id && entry.teacherId === user.id && entry.status === 'open')), 422, 'Chọn ít nhất một lớp đang mở do bạn phụ trách.');
  }
  return { visibility: input.visibility === 'public' ? 'students' : input.visibility, classIds };
}

function material(db, user, input) {
  const asset = input.assetId && db.organModels.find((entry) => entry.id === input.assetId && entry.status === 'ready' && entry.kind === input.kind);
  check(!input.assetId || asset, 422, 'Tài nguyên thư viện chưa sẵn sàng hoặc sai loại.');
  check(Object.hasOwn(mediaTypes, input.kind) && input.kind !== 'theory', 422, 'Loại tài nguyên không hợp lệ.');
  const scope = visibility(db, user, input);
  const url = safeUrl(asset?.path || input.url, Boolean(asset));
  const source = safeUrl(asset?.sourceUrl || input.sourceUrl);
  check(url && source, 422, 'Tài nguyên cần đường dẫn hợp lệ và URL nguồn HTTPS.');
  check(scope.visibility === 'class' || !asset || asset.publicUseAllowed, 422, 'Tài nguyên này chỉ được dùng trong lớp.');
  return {
    id: input.id || newId(), kind: input.kind, assetId: asset?.id || '', url, sourceUrl: source,
    title: required(input.title || asset?.title, 'tên tài nguyên'),
    author: required(asset?.author || input.author, 'tác giả tài nguyên'),
    license: required(asset?.license || input.license, 'giấy phép tài nguyên'),
    altText: required(input.altText || asset?.altText || input.title, 'mô tả tài nguyên'),
    meshName: (input.meshName || asset?.meshName || '').trim(), ...scope
  };
}

function modelMetadata(db, user, input, sending, defaultTitle) {
  const sourceUrl = safeUrl(input.sourceUrl);
  check(!input.sourceUrl || sourceUrl, 422, 'URL nguồn mô hình phải dùng HTTPS.');
  const title = (input.title || '').trim() || defaultTitle;
  const author = (input.author || '').trim();
  const license = (input.license || '').trim();
  if (sending) check(author && license, 422, 'Bổ sung tác giả và giấy phép cho mô hình «' + title + '».');
  return {
    id: input.id || newId(), kind: 'model', title, author, license, sourceUrl,
    altText: (input.altText || '').trim() || title, ...visibility(db, user, input)
  };
}

const uploadReference = ({ id, name }) => ({ id, name });

function uploadedModel(db, user, input, sending, upload) {
  check(upload, 422, 'Chọn tệp .glb cho mô hình 3D.');
  const metadata = modelMetadata(db, user, input, sending, upload.name);
  const modelLocation = (input.modelLocation || '').trim();
  const modelFunction = (input.modelFunction || '').trim();
  if (sending) check(modelLocation && modelFunction, 422, 'Bổ sung vị trí và chức năng cho mô hình «' + metadata.title + '».');
  return { ...metadata, upload: uploadReference(upload), modelLocation, modelFunction };
}

function uploadedModelSet(db, user, input, sending, previous, uploads, organId) {
  const metadata = modelMetadata(db, user, input, sending, 'Mô hình cơ quan 3D');
  const whole = input.file ? uploads.get(input.file) : input.upload && previous?.upload;
  const ids = new Set();
  const partFiles = input.partFiles.map((entry) => {
    const prior = previous?.partFiles?.find((part) => part.id === entry.id);
    const saved = uploads.get(entry.file);
    const upload = saved || prior?.upload;
    const nodes = saved?.nodes || prior?.meshes;
    check(upload && nodes?.length && entry.id && !ids.has(entry.id), 422, 'Chọn lại tệp GLB của bộ phận.');
    ids.add(entry.id);
    const meshes = nodes.map(({ nodeIndex, sourceName }) => {
      const description = entry.meshes.find((mesh) => mesh.nodeIndex === nodeIndex);
      const name = description?.name?.trim() || sourceName;
      const modelLocation = description?.modelLocation?.trim() || '';
      const modelFunction = description?.modelFunction?.trim() || '';
      const structureId = description?.structureId || '';
      check(!structureId || db.organs.some((organ) => organ.id === structureId &&
        (organ.id === organId || organ.parentId === organId)), 422, 'Chọn cấu trúc thuộc cơ quan đang biên tập.');
      if (sending) check(modelLocation && modelFunction, 422, 'Bổ sung vị trí và chức năng cho «' + name + '».');
      return { nodeIndex, sourceName, name, modelLocation, modelFunction, structureId };
    });
    return { id: entry.id, upload: uploadReference(upload), meshes };
  });
  if (sending) check(partFiles.length, 422, 'Thêm ít nhất một tệp GLB chứa mesh bộ phận.');
  return { ...metadata, ...(whole ? { upload: uploadReference(whole) } : {}), partFiles };
}

function payload(db, user, type, input, sending, base, uploads) {
  const systemId = input.systemId;
  check(db.bodySystems.some((system) => system.id === systemId), 422, 'Chọn hệ cơ quan.');
  const data = { systemId, title: required(input.title, 'tiêu đề'), ...visibility(db, user, input) };

  if (type === 'organ') {
    const organId = input.organId || '';
    const proposedName = organId ? '' : input.proposedName.trim();
    check(organId ? belongs(db.organs.find((organ) => organ.id === organId), systemId) : proposedName,
      422, 'Chọn cơ quan thuộc hệ hoặc nhập tên cơ quan đề xuất.');
    const text = { location: (input.location || '').trim(), function: input.function.trim(), anatomy: input.anatomy.trim(),
      scientificName: (input.scientificName || '').trim() };
    const sourceUrl = safeUrl(input.sourceUrl);
    if (sending) check(text.function && text.anatomy && sourceUrl, 422, 'Bổ sung chức năng, cấu tạo và URL nguồn HTTPS.');
    const resources = input.resources.map((entry) => {
      if (!entry.partFiles && !entry.upload) return material(db, user, entry);
      const previous = base?.resources.find((resource) => resource.id === entry.id);
      if (entry.partFiles) return uploadedModelSet(db, user, entry, sending, previous, uploads, organId);
      const upload = entry.file ? uploads.get(entry.file) : previous?.upload;
      return uploadedModel(db, user, entry, sending, upload);
    });
    return { ...data, organId, proposedName, ...text, sourceUrl, resources };
  }

  if (type === 'visual') {
    const annotations = input.annotations.map((entry) => {
      check(belongs(db.organs.find((organ) => organ.id === entry.organId), systemId), 422, 'Chú thích cần cơ quan thuộc hệ đã chọn.');
      return { id: entry.id || newId(), organId: entry.organId, labelVi: required(entry.labelVi, 'nhãn chú thích') };
    });
    if (sending) check(annotations.length, 422, 'Thêm ít nhất một chú thích cho cơ quan.');
    return { ...data, svg: null, atlasScope: visualResourceScope(base), annotations };
  }

  const entries = type === 'quiz' ? input.questions : input.cards;
  if (sending) check(entries.length, 422, type === 'quiz' ? 'Thêm ít nhất một câu hỏi.' : 'Thêm ít nhất một thẻ.');
  const rows = entries.map((entry) => {
    const organId = entry.organId || '';
    check(!organId || belongs(db.organs.find((organ) => organ.id === organId), systemId), 422, 'Cơ quan phải thuộc hệ của bộ.');
    const common = { id: entry.id || newId(), organId };
    if (type === 'flash') return { ...common, front: required(entry.front, 'mặt trước'), back: required(entry.back, 'mặt sau') };
    const svg = entry.kind === 'svg';
    const model3d = entry.kind === 'model3d';
    const options = entry.options.map(({ id, label, regionId, structureId }) => ({
      id,
      label: required(label, 'phương án ' + id),
      ...(svg ? { regionId } : {}),
      ...(model3d ? { structureId: String(structureId ?? '').trim() } : {})
    }));
    check(options.length === 4 && new Set(options.map((option) => option.id)).size === 4 &&
      new Set(options.map((option) => option.label.toLowerCase())).size === 4 &&
      options.some((option) => option.id === entry.correctOptionId), 422, 'Cần bốn phương án khác nhau và một đáp án đúng.');
    if (svg) {
      const regions = new Set(options.map((option) => option.regionId));
      check(regions.size === options.length && [...regions].every((id) => svgRegionIds.has(id) &&
        db.organs.some((organ) => organ.id === id && !organ.archivedAt)), 422, 'Chọn bốn vùng SVG khác nhau.');
      common.organId = options.find((option) => option.id === entry.correctOptionId).regionId;
      check(belongs(db.organs.find((organ) => organ.id === common.organId), systemId), 422, 'Vùng đúng phải thuộc hệ của bộ câu hỏi.');
    }
    if (model3d) {
      check(db.organs.some((organ) => organ.id === organId && !organ.archivedAt),
        422, 'Chọn cơ quan đang sử dụng có mô hình 3D phân tách.');
      const structureIds = new Set(options.map((option) => option.structureId));
      check(structureIds.size === options.length && !structureIds.has(''),
        422, 'Chọn bốn cấu trúc 3D khác nhau thuộc mô hình của cơ quan.');
      const model = getQuiz3DModel(db, { ...entry, options }, data);
      check(model, 422, 'Chọn bốn cấu trúc thuộc cùng một bộ mô hình 3D có sẵn trong phạm vi hiển thị.');
      common.modelId = model.id;
      common.structureId = options.find((option) => option.id === entry.correctOptionId).structureId;
    }
    return {
      ...common,
      ...(svg ? { kind: 'svg' } : model3d ? { kind: 'model3d' } : {}),
      promptVi: required(entry.promptVi, 'nội dung câu hỏi'),
      options,
      correctOptionId: entry.correctOptionId,
      explanationVi: required(entry.explanationVi, 'giải thích')
    };
  });
  return { ...data, [type === 'quiz' ? 'questions' : 'cards']: rows };
}

const modelUploads = (resources = []) => resources.flatMap((entry) =>
  [entry, ...(entry.partFiles || [])].flatMap((file) => file.upload ? [file.upload.id] : []));

export async function saveContent(type, id, input, revision, send = false) {
  const files = type === 'organ' ? input.resources.flatMap((entry) =>
    [entry, ...(entry.partFiles || [])].flatMap((file) => file.file ? [file.file] : [])) : [];
  if (files.length) await getSession('teacher');
  const uploads = await storeModelFiles(files);
  let obsoleteUploads = [];
  let reused = false;
  let result;
  try {
    result = await withRole('teacher', (db, user) => {
      const existing = !id && input.createId && db[collections[type]].find((entry) => entry.id === input.createId);
      if (existing) {
        const entity = owned(db, type, existing.id, user);
        reused = true;
        return { id: entity.id, version: working(db, entity) || version(db, entity.publishedVersionId) };
      }
      const entity = id ? owned(db, type, id, user) : record({ ownerId: user.id, publishedVersionId: null, archivedAt: null,
        ...(input.createId ? { id: input.createId } : {}) });
      const draft = working(db, entity);
      const base = draft || current(db, entity);
      check(!entity.archivedAt && draft?.state !== 'pending' &&
        base?.updatedAt === revision, 409, 'Học liệu đã thay đổi. Tải lại trước khi lưu.');
      const data = payload(db, user, type, input, send, base, uploads);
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
      const oldUploads = modelUploads(next.resources);
      Object.assign(next, data, { updatedAt: now(), state: send ? 'pending' : 'draft' });
      if (oldUploads.length) {
        const referenced = new Set(db.contentVersions.flatMap((entry) => modelUploads(entry.resources)));
        obsoleteUploads = oldUploads.filter((uploadId) => !referenced.has(uploadId));
      }
      if (send) db.moderationRequests.push(record({
        contentId: entity.id, contentType: type, versionId: next.id, submittedBy: user.id, status: 'pending'
      }));
      if (input.proposalId) {
        const proposal = assignedProposal(db, user, input.proposalId);
        check(proposal.status === 'accepted' && proposalMatches(proposal, type, next, entity) &&
          (!proposal.targetContentId || proposal.targetContentId === entity.id), 422, 'Đề xuất không khớp học liệu đang soạn.');
        proposal.targetContentId = entity.id;
      }
      db.topicSuggestions.filter((entry) => entry.status === 'accepted' && entry.targetContentId === entity.id)
        .forEach((entry) => syncProposal(db, entry));
      return { id: entity.id, version: next };
    }, true);
  } catch (error) {
    await removeModelFiles([...uploads.values()].map((entry) => entry.id));
    throw error;
  }
  if (reused) obsoleteUploads = [...uploads.values()].map((entry) => entry.id);
  await removeModelFiles(obsoleteUploads);
  return result;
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
    db.topicSuggestions.filter((entry) => entry.status === 'accepted' && entry.targetContentId === entity.id)
      .forEach((entry) => syncProposal(db, entry));
  }, true);
}

function notify(db, recipientId, event, entityId, target = {}) {
  if (recipientId) db.notifications.push(record({ recipientId, event, entityId, readAt: null, ...target }));
}

function proposalMatches(suggestion, type, data, entity) {
  if (suggestion.topicType === 'system') return type === 'visual' && data.systemId === suggestion.systemId;
  return type === 'organ' && entity.organId === suggestion.organId && data.systemId === suggestion.systemId;
}

function matching(suggestion, type, data, entity) {
  if (!proposalMatches(suggestion, type, data, entity)) return false;
  if (suggestion.topicType === 'system') return true;
  return !suggestion.kind || suggestion.kind === 'theory' || data.resources.some((resource) => resource.kind === suggestion.kind);
}

function suggestionVisible(db, suggestion, data) {
  if (!suggestion.requesterId || !hasScope(db, suggestion.requesterId, data)) return !suggestion.requesterId;
  if (suggestion.topicType === 'system') {
    const scope = visualResourceScope(data);
    return !scope || hasScope(db, suggestion.requesterId, scope);
  }
  return !suggestion.kind || suggestion.kind === 'theory' ||
    data.resources?.some((resource) => resource.kind === suggestion.kind && hasScope(db, suggestion.requesterId, resource));
}

function completeSuggestion(db, suggestion, data) {
  Object.assign(suggestion, { status: 'fulfilled', fulfilledAt: now(), updatedAt: now(), fulfilledVersionId: data.id });
  notify(db, suggestion.requesterId, 'suggestion-fulfilled', suggestion.id, {
    contentId: data.contentId, systemId: suggestion.systemId, organId: suggestion.organId
  });
}

export const proposalLabels = { pending: 'Đang chờ tiếp nhận', accepted: 'Đã tiếp nhận', drafting: 'Đang biên soạn',
  review: 'Chờ duyệt học liệu', fulfilled: 'Đã hoàn thành', rejected: 'Đã từ chối', transferred: 'Đã chuyển quản trị viên' };

function assignedProposal(db, user, id) {
  const proposal = db.topicSuggestions.find((entry) => entry.id === id && entry.assigneeId === user.id && entry.source !== 'visitor');
  check(proposal, 404, 'Đề xuất không còn được giao cho bạn.');
  return proposal;
}

function proposalStage(db, entry) {
  if (entry.status === 'pending' && entry.transferredAt) return 'transferred';
  if (entry.status !== 'accepted' || !entry.targetContentId) return entry.status;
  const key = entry.topicType === 'system' ? 'visualLessons' : 'organLessons';
  const target = db[key].find((item) => item.id === entry.targetContentId && !item.archivedAt);
  if (!target) return 'accepted';
  return working(db, target)?.state === 'pending' ? 'review' : 'drafting';
}

function syncProposal(db, entry) {
  const stage = proposalStage(db, entry);
  if (stage === entry.stage) return;
  entry.stage = stage;
  entry.updatedAt = now();
  if (['drafting', 'review', 'transferred'].includes(stage)) notify(db, entry.requesterId, 'suggestion-' +
    (stage === 'transferred' ? 'transfer' : stage), entry.id);
}

export function teacherProposals() {
  return withRole('teacher', (db, user) => ({
    ...catalog(db), entries: db.topicSuggestions.filter((entry) => entry.assigneeId === user.id || entry.transferredBy === user.id)
      .filter((entry) => entry.source !== 'visitor').map((entry) => ({
        ...entry, stage: proposalStage(db, entry),
        sender: db.users.find((user) => user.id === entry.requesterId)?.displayName,
        classes: db.classes.filter((group) => group.teacherId === user.id && group.studentIds.includes(entry.requesterId)).map((group) => group.name)
      })),
    materials: teacherMaterialIndex(db, user.id).filter((entry) => !entry.archivedAt)
  }));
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
    const owner = db.organLessons.find((entry) => entry.organId === organ?.id && !entry.archivedAt)?.ownerId;
    const teacher = [owner, system.teacherId].find((id) => db.users.some((account) =>
      account.id === id && account.role === 'teacher' && account.status === 'active'));
    const suggestion = record({
      source: 'student', topicType: isSystem ? 'system' : 'organ', requesterId: user.id, status: 'pending',
      assigneeId: teacher || null,
      systemId: system.id, organId: input.organId, kind: input.kind, requestedName: isSystem ? system.nameVi : organ.nameVi,
      note: required(input.note, 'chi tiết đề xuất')
    });
    db.topicSuggestions.push(suggestion);
    notify(db, teacher, 'proposal-new', suggestion.id);
    return suggestion;
  }, true);
}

export function handleSuggestion(id, action, input) {
  return withRole('teacher', (db, user) => {
    const suggestion = assignedProposal(db, user, id);
    if (action === 'link') {
      check(suggestion.status === 'accepted', 409, 'Tiếp nhận đề xuất trước khi liên kết học liệu.');
      const type = suggestion.topicType === 'system' ? 'visual' : 'organ';
      const entity = owned(db, type, input.targetContentId, user);
      const data = working(db, entity) || current(db, entity);
      check(data && !entity.archivedAt && proposalMatches(suggestion, type, data, entity), 422, 'Học liệu phải khớp cơ quan và hệ.');
      suggestion.targetContentId = entity.id;
      const published = current(db, entity);
      if (published && matching(suggestion, type, published, entity) && suggestionVisible(db, suggestion, published)) {
        suggestion.responseVi = (input.responseVi || '').trim();
        completeSuggestion(db, suggestion, published);
        return;
      }
      syncProposal(db, suggestion);
    } else if (action === 'transfer') {
      check(['pending', 'accepted'].includes(suggestion.status), 409, 'Đề xuất đã được xử lý.');
      Object.assign(suggestion, { assigneeId: null, status: 'pending', transferredAt: now(), transferredBy: user.id, targetContentId: null });
      syncProposal(db, suggestion);
    } else {
      check(suggestion.status === 'pending' && ['accept', 'reject'].includes(action), 409, 'Đề xuất đã được xử lý.');
      suggestion.status = action === 'accept' ? 'accepted' : 'rejected';
    }
    suggestion.responseVi = action === 'reject' ? required(input.responseVi, 'lý do từ chối') : (input.responseVi || '').trim();
    suggestion.updatedAt = now();
    if (['accept', 'reject'].includes(action)) notify(db, suggestion.requesterId, 'suggestion-' + action, suggestion.id);
  }, true);
}

// A05 integration. The role pages only submit and withdraw their own drafts.
export function moderationQueue() {
  return withRole('admin', (db) => db.moderationRequests.filter((entry) => entry.status === 'pending')
    .map((entry) => ({ ...entry, version: version(db, entry.versionId) })));
}

export async function decideContent(requestId, approve, reason = '', confirmedOrganId = '') {
  if (approve) {
    const pending = await withRole('admin', (db) => {
      const request = db.moderationRequests.find((entry) => entry.id === requestId && entry.status === 'pending');
      check(request, 409, 'Yêu cầu đã được xử lý.');
      return modelUploads(version(db, request.versionId)?.resources);
    });
    const files = await Promise.all(pending.map(getModelFile));
    check(files.every(Boolean), 409, 'Tệp GLB đã mất khỏi bộ nhớ trình duyệt. Yêu cầu giảng viên tải lại trước khi duyệt.');
  }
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
      if (request.contentType === 'quiz') {
        check((data.questions || []).every((question) =>
          question.kind !== 'model3d' || getQuiz3DModel(db, question, data)), 409,
          'Bộ mô hình của một câu định vị 3D đã thay đổi hoặc không còn dùng được trong phạm vi này. Yêu cầu giảng viên chọn lại.');
      }
      const atlasScope = request.contentType === 'visual' && visualResourceScope(data);
      if (atlasScope) visibility(db, owner, atlasScope);
      const resources = data.resources || [];
      resources.forEach((resource) => {
        visibility(db, owner, resource);
        if (resource.assetId) check(db.organModels.some((asset) => asset.id === resource.assetId && asset.status === 'ready' &&
          asset.kind === resource.kind && (resource.visibility === 'class' || asset.publicUseAllowed)),
        409, 'Tài nguyên thư viện không còn sẵn sàng hoặc đã đổi quyền.');
      });
    }
    if (approve && request.contentType === 'organ' && !entity.organId) {
      const existing = db.organs.find((entry) => entry.id === confirmedOrganId);
      const normalizedName = data.proposedName.toLocaleLowerCase('vi');
      const duplicate = db.organs.find((entry) => entry.nameVi.toLocaleLowerCase('vi') === normalizedName);
      check(existing || !duplicate, 409, 'Chọn định danh đã có cho cơ quan trùng tên.');
      check(!confirmedOrganId || belongs(existing, data.systemId), 422, 'Định danh xác nhận phải thuộc hệ của bài.');
      entity.organId = existing?.id || 'organ.' + newId();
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
    Object.assign(request, { status: state, comparedVersionId: entity.publishedVersionId || null,
      reviewedBy: user.id, decidedAt: now(), updatedAt: now(), reviewReason });
    notify(db, entity.ownerId, 'moderation-' + state, request.id, { contentId: entity.id });
    if (!approve) {
      db.topicSuggestions.filter((entry) => entry.status === 'accepted' && entry.targetContentId === entity.id)
        .forEach((entry) => syncProposal(db, entry));
      return;
    }
    entity.publishedVersionId = data.id;
    if (data.visibility === 'class') {
      const recipients = new Set(db.classes.filter((entry) => data.classIds.includes(entry.id) && entry.status === 'open')
        .flatMap((entry) => entry.studentIds));
      recipients.forEach((id) => notify(db, id, 'material-published', request.id, {
        contentId: entity.id, contentType: request.contentType, systemId: data.systemId, organId: entity.organId
      }));
    }
    db.topicSuggestions.filter((entry) => entry.status === 'accepted' && entry.targetContentId === entity.id)
      .forEach((entry) => {
        if (matching(entry, request.contentType, data, entity) && suggestionVisible(db, entry, data)) completeSuggestion(db, entry, data);
        else syncProposal(db, entry);
      });
  }, true);
}

export function archivePublished(type, id) {
  return withRole('admin', (db) => {
    const entity = item(db, type, id);
    check(current(db, entity) && working(db, entity)?.state !== 'pending', 409, 'Học liệu không còn hiện hành hoặc đang chờ duyệt bản sửa.');
    check(!db.assignments.some((assignment) => assignment.status === 'assigned' &&
      db.classes.some((group) => group.id === assignment.classId && group.status === 'open') &&
      assignment.items.some((entry) => entry.type === type && entry.contentId === id)), 409,
    'Đóng nhiệm vụ đang dùng học liệu này trước khi lưu trữ.');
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
