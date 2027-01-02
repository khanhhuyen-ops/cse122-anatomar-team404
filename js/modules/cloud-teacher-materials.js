import { button, badge, date, dialog, empty, esc, feedback, field, filterText, formError, heading, href, link, option, options, select,
  statusColor, textarea, value, run } from './role-ui.js';
import { belongs, contentLabels, stateLabels } from './role-content.js';
import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { getSession } from '../services/auth-service.js';
import { ApiError } from '../services/http-client.js';
import { teachingPreview } from './teaching-preview.js';
import { listResources } from '../services/resource-service.js';
import { isExternalAtlasAttachment, lessonMediaUrl, lessonResources, openLessonMedia } from './lesson-media.js';
import { bindReviewMedia, reviewVersion } from './admin-review-content.js';
import { isModelResource } from './organ-model-media.js';
import { isPublicSample } from '../services/visitor-cloud-service.js';
import { bindBundleEditor, bundleEditorMarkup } from './model-bundle-editor.js';
import { atlasAttachmentEditorMarkup, bindAtlasAttachmentEditor } from './atlas-attachment-editor.js';
import { loadAtlasCatalog, loadAtlasModelUrl, publicAnatomy } from '../services/cloud-atlas-service.js';
import { changeMaterial, copyOrganLesson, organCopyTargets, publishedAtlasLessons, saveAtlasLesson, teacherMaterials, teachingViewPreset,
  saveTeachingView } from '../services/cloud-material-service.js';

const atlasPage = 'teacher-visual-builder';
const libraryPage = 'teacher-library';
const otherEditors = { quiz: 'teacher-quiz-builder', flash: 'teacher-flashcard-builder' };
const visibility = { public: 'Công khai', students: 'Người dùng đã đăng nhập', class: 'Theo lớp' };
const libraryKinds = { ...contentLabels, model: 'Mô hình 3D', resource: 'Tài nguyên bổ trợ' };
const mediaKinds = { glb: 'model', svg: 'image', image: 'image', video: 'video', pdf: 'pdf' };

function labels(dictionary, chosen) {
  return Object.entries(dictionary).map(([key, label]) => option(key, label, chosen)).join('');
}

async function previewResources(entries) {
  const settled = await Promise.allSettled(entries.map(async (asset) => ({
    id: asset.id, kind: mediaKinds[asset.resource_type] || 'resource', title: asset.title, assetId: asset.legacy_model_id,
    sourceUrl: asset.source_url, altText: asset.alt, author: asset.author, license: asset.license,
    meshName: asset.meshName || asset.mesh_name, partFiles: asset.partFiles, loadUrl: asset.loadUrl,
    url: asset.partFiles?.length ? null : await lessonMediaUrl(asset),
  })));
  return settled.flatMap((entry) => entry.status === 'fulfilled' ? [entry.value] : []);
}

function editLesson(entry, kind, anatomy, classes, resources, query, refresh, workspace) {
  const isOrgan = kind === 'organ';
  const base = entry?.version || {};
  const existingBundle = (base.resources || []).find(({ partFiles }) => partFiles?.length);
  const id = entry?.id || 'lesson.' + crypto.randomUUID();
  const requestedOrgan = anatomy.organs.find((organ) => organ.id === query.get('organ'));
  const initialSystem = base.system_id ?? query.get('system') ?? requestedOrgan?.systemId ?? anatomy.systems[0]?.id;
  const selectedResources = new Set((base.resources || []).map(({ id, assetId }) =>
    resources.find((entry) => assetId && entry.legacy_model_id === assetId)?.id || id));
  const existingReferences = (base.resources || []).filter((reference) => {
    const { id, assetId, partFiles } = reference;
    if (partFiles?.length || isExternalAtlasAttachment(reference)) return false;
    const record = resources.find((row) => row.id === id || (assetId && row.legacy_model_id === assetId));
    if (!record) return Boolean(assetId);
    return isOrgan && Boolean(base.metadata?.copyOfVersion) && Boolean(record.organ_id) && record.organ_id !== base.organ_id;
  });
  let bundle;
  let attachments;
  function readDraft(form) {
    const fields = new FormData(form);
    const scope = value(form, 'visibility');
    return {
      title: value(form, 'title'), systemId: value(form, 'system'), organId: form.elements.organ?.value || '',
      sourceUrl: value(form, 'source'), visibility: scope, classIds: scope === 'class' ? fields.getAll('classId') : [],
      location: value(form, 'location'), function: value(form, 'function'), anatomy: value(form, 'anatomy'),
      resourceIds: fields.getAll('resourceId'), existingResourceIds: fields.getAll('existingResourceId'),
      annotations: [...form.querySelectorAll('[data-annotation]')].map((row) => ({
        organId: row.querySelector('[name=annotationOrgan]').value,
        labelVi: row.querySelector('[name=annotationLabel]').value.trim(),
      })),
    };
  }
  const title = entry ? 'Sửa ' + contentLabels[kind].toLowerCase() : 'Soạn ' + contentLabels[kind].toLowerCase();
  const fieldSystem = workspace ? '<input type="hidden" name="system" value="' + esc(initialSystem) + '">' :
    select('Hệ cơ quan', 'system', options(anatomy.systems, initialSystem), 'required');
  const fieldOrgan = workspace ? '<input type="hidden" name="organ" value="' + esc(requestedOrgan.id) + '">' :
    select('Cơ quan', 'organ', '', 'required' + (base.organ_id ? ' disabled' : ''));
  const body = '<div class="stack">' +
    (entry?.reviewReason ? '<p class="notice bad">' + esc(entry.reviewReason) + '</p>' : '') +
    field('Tên học liệu', 'title', base.title || (workspace ? requestedOrgan.nameVi : ''), 'text', 'required minlength="2" maxlength="160"') +
    (workspace ? fieldSystem : '<div class="grid two">' + fieldSystem) +
    select('Phạm vi', 'visibility', labels(visibility, base.visibility || 'students')) + (workspace ? '' : '</div>') +
    '<fieldset data-material-classes><legend>Lớp được xem</legend>' + (classes.map((group) =>
      '<label class="check"><input type="checkbox" name="classId" value="' + esc(group.id) + '"' +
      (base.class_ids?.includes(group.id) ? ' checked' : '') + '> ' + esc(group.name) + '</label>').join('') ||
      empty('Bạn chưa có lớp đang mở.')) + '</fieldset>' +
    (isOrgan ? fieldOrgan +
      textarea('Vị trí', 'location', base.location, 'rows="2" maxlength="3000"') +
      textarea('Chức năng', 'function', base.function_text, 'rows="2" maxlength="3000"') +
      textarea('Nội dung giải phẫu', 'anatomy', base.anatomy, 'rows="6" maxlength="12000"') :
      '<fieldset class="stack"><legend>Chú thích trên sơ đồ</legend><div data-annotation-list class="stack"></div>' +
      button('Thêm chú thích', 'data-add-annotation') + '</fieldset>') +
    field('URL nguồn tham khảo', 'source', base.source_url, 'url', 'maxlength="500"') +
    '<fieldset class="stack"><legend>Tài nguyên đã xuất bản</legend><div data-linked-resources></div>' +
    existingReferences.map((entry) => '<label class="check"><input type="checkbox" name="existingResourceId" checked value="' +
      esc(entry.id) + '"> ' + esc(entry.title) + '</label>').join('') + '</fieldset>' +
    (isOrgan ? bundleEditorMarkup(classes, existingBundle) + atlasAttachmentEditorMarkup() : '') +
    '<div class="actions">' + button('Xem trước', 'data-preview-lesson') + '</div>' +
    select('Trạng thái lưu', 'state', option('draft', 'Lưu nháp') + option('pending', 'Gửi duyệt')) + '</div>';
  async function save(form) {
    const draft = readDraft(form);
    const send = value(form, 'state') === 'pending';
    if (send && isOrgan && draft.anatomy.length < 2) {
      form.elements.anatomy.focus();
      throw new ApiError('Nhập nội dung giải phẫu trước khi gửi duyệt.', { status: 422 });
    }
    if (draft.visibility === 'class' && !draft.classIds.length) {
      (form.querySelector('[name=classId]') || form.elements.visibility).focus();
      throw new ApiError('Chọn các lớp đang mở do bạn phụ trách.', { status: 422 });
    }
    const externalAttachments = attachments?.read(draft, true);
    const modelBundle = await bundle?.save(draft, send);
    await saveAtlasLesson(kind, id, base.updated_at, { ...draft, modelBundle, externalAttachments }, send);
    return refresh;
  }
  const container = workspace || dialog(title, body, save, 'Lưu học liệu');
  if (workspace) {
    workspace.innerHTML = '<form class="panel stack"><div><h2 tabindex="-1" data-workspace-editor-heading>' +
      esc(requestedOrgan.nameVi) + '</h2><p>Tài liệu cơ quan</p></div>' + body + formError +
      '<div class="actions"><button type="submit" class="primary">Lưu học liệu</button></div></form>';
  }
  const form = container.querySelector('form');
  if (workspace) {
    const navigation = new AbortController();
    let dirty = false;
    const markDirty = () => { dirty = true; };
    form.addEventListener('input', markDirty);
    form.addEventListener('change', markDirty);
    form.addEventListener('click', ({ target }) => {
      if (target.closest('[data-add-atlas-attachment], [data-remove-atlas-attachment], [data-remove-part], [data-remove-whole]')) {
        markDirty();
      }
    });
    window.addEventListener('beforeunload', (event) => {
      if (dirty && form.isConnected) {
        event.preventDefault();
        event.returnValue = '';
      }
    }, { signal: navigation.signal });
    form.onsubmit = (event) => {
      event.preventDefault();
      void run(event.submitter || form.querySelector('[type=submit]'), async () => {
        await save(form);
        navigation.abort();
        feedback('Đã lưu thay đổi.');
        await refresh();
        document.querySelector('[data-workspace-editor-heading]')?.focus();
      }, form.querySelector('.form-message'));
    };
  }
  bundle = bindBundleEditor(form, existingBundle, base.title);
  if (isOrgan) attachments = bindAtlasAttachmentEditor(form, classes, base.resources || []);
  const previewControl = form.querySelector('[data-preview-lesson]');
  previewControl.onclick = () => run(previewControl, async () => {
    const draft = readDraft(form);
    const model = bundle?.preview(base.id, draft);
    const links = resources.filter((asset) => draft.resourceIds.includes(asset.id)).map(({ id, title }) => ({ id, title }))
      .concat(existingReferences.filter(({ id }) => draft.existingResourceIds.includes(id)), attachments?.read(draft, false) || []);
    const attached = await lessonResources(draft.organId, links, true, { linkedOnly: true });
    const media = await previewResources(attached);
    if (!form.isConnected || (!workspace && !container.open)) return;
    const preview = teachingPreview({
      ...draft, title: draft.title || 'Xem trước học liệu', resources: model ? [...media, model] : media,
      annotations: draft.annotations.filter(({ organId, labelVi }) => organId && labelVi),
    }, anatomy, { presentation: false, atlasOptions: { loadCatalog: loadAtlasCatalog, loadModelUrl: loadAtlasModelUrl } });
    preview.addEventListener('close', () => previewControl.focus(), { once: true });
  });
  const classGroup = form.querySelector('[data-material-classes]');
  const resourceGroup = form.querySelector('[data-linked-resources]');
  const annotationList = form.querySelector('[data-annotation-list]');
  const addAnnotation = form.querySelector('[data-add-annotation]');
  const organOptions = (selected) => option('', 'Chọn cơ quan') +
    options(anatomy.organs.filter((organ) => belongs(organ, form.elements.system.value)), selected);
  function reflectResources() {
    const system = form.elements.system.value;
    const organId = form.elements.organ?.value;
    bundle?.setStructures(anatomy.organs.filter(({ id, parentId }) => id === organId || parentId === organId));
    const visible = resources.filter((entry) => (!entry.system_id || entry.system_id === system) &&
      (!isOrgan || !entry.organ_id || entry.organ_id === organId));
    resourceGroup.innerHTML = visible.map((entry) => '<label class="check"><input type="checkbox" name="resourceId" value="' +
      esc(entry.id) + '"' + (selectedResources.has(entry.id) ? ' checked' : '') + '> ' + esc(entry.title) + '</label>').join('') ||
      empty('Chưa có tài nguyên phù hợp.');
  }
  function reflectSystem(preferredOrgan) {
    if (form.elements.organ?.tagName === 'SELECT') form.elements.organ.innerHTML = organOptions(preferredOrgan);
    for (const control of form.querySelectorAll('[name=annotationOrgan]')) control.innerHTML = organOptions(control.value);
    reflectResources();
  }
  resourceGroup.onchange = ({ target }) => {
    if (target.checked) selectedResources.add(target.value);
    else selectedResources.delete(target.value);
  };
  form.elements.system.onchange = () => reflectSystem(form.elements.organ?.value);
  if (form.elements.organ) form.elements.organ.onchange = reflectResources;
  form.elements.visibility.onchange = () => { classGroup.hidden = form.elements.visibility.value !== 'class'; };
  form.elements.visibility.onchange();
  reflectSystem(base.organ_id || requestedOrgan?.id || '');

  function appendAnnotation(annotation = {}) {
    const row = document.createElement('div');
    row.className = 'grid two';
    row.dataset.annotation = '';
    row.innerHTML = select('Cơ quan', 'annotationOrgan', organOptions(annotation.organId), 'required') +
      field('Nhãn chú thích', 'annotationLabel', annotation.labelVi, 'text', 'required maxlength="180"') +
      button('Gỡ chú thích', 'data-remove-annotation');
    row.querySelector('[data-remove-annotation]').onclick = () => {
      row.remove();
      addAnnotation.disabled = false;
      addAnnotation.focus();
    };
    annotationList.append(row);
    addAnnotation.disabled = annotationList.children.length >= 80;
    return row;
  }
  if (addAnnotation) {
    (base.annotations || []).forEach(appendAnnotation);
    addAnnotation.onclick = () => appendAnnotation().querySelector('select').focus();
  }
  return container;
}

function openOrganCopy(entry, targets) {
  const title = '<p>' + esc(entry.version.title) + '</p>';
  if (!targets.length) {
    dialog('Nhân bản', title + '<p>Không có cơ quan khác cùng hệ chưa có bài học.</p>');
    return;
  }
  const copies = new Map();
  dialog('Nhân bản', title + select('Cơ quan cho bản sao', 'organ',
    option('', 'Chọn cơ quan cùng hệ chưa có bài') + options(targets), 'required'), async (form) => {
    const target = value(form, 'organ');
    if (!copies.has(target)) copies.set(target, 'material.' + crypto.randomUUID());
    const id = await copyOrganLesson(entry, target, copies.get(target));
    return () => location.assign(href(atlasPage, { edit: id }));
  }, 'Nhân bản');
}

export async function mountCloudTeacherMaterials(page) {
  const root = document.querySelector('#role-main');
  const query = new URLSearchParams(location.search);
  const library = page === libraryPage;
  const atlasOnly = (entry) => entry.kind === 'organ' || entry.kind === 'visual';
  let initialEditor = query.get('edit');
  let newType = query.has('diagram') ? 'visual' : query.has('new') ? 'organ' : '';
  root.classList.add('cloud-resource-page');

  async function previewAttachment(entry, resourceId, control) {
    const version = entry.version;
    const attachment = version.resources?.find(({ id }) => id === resourceId);
    if (!attachment) throw new ApiError('Không tìm thấy tài nguyên trong phiên bản này.', { status: 404 });
    const [media] = await lessonResources(version.organ_id, [attachment], true, { linkedOnly: true, versionId: version.id });
    if (!media) throw new ApiError('Tài nguyên này chưa có bản xem trước.', { status: 404 });
    openLessonMedia(media, control);
  }

  async function present(entry, anatomy, assets, presentation = true) {
    const version = entry?.version || {};
    const key = entry?.id || 'atlas.default';
    const teacher = presentation ? await getSession('teacher') : null;
    const [initialPreset, published] = await Promise.all([
      teacher ? teachingViewPreset(teacher.id, key) : undefined,
      presentation ? publishedAtlasLessons('organ', null) : null,
    ]);
    const presentationData = published ? { ...anatomy, entries: published.lessons.map((lesson) => ({
      organId: lesson.organId, published: lesson,
    })) } : anatomy;
    const linked = entry ? await lessonResources(version.organ_id, version.resources || [], true,
      { linkedOnly: true, versionId: version.id }) : [];
    const assetsForPresentation = (entry ? linked : assets.filter((asset) => isPublicSample(asset.legacy_model_id)))
      .filter(({ resource_type }) => !presentation || resource_type === 'glb');
    const media = await previewResources(assetsForPresentation);
    teachingPreview({
      id: key, title: version.title || "Atlas giảng dạy", systemId: version.system_id || query.get("system") || anatomy.systems[0]?.id,
      organId: version.organ_id, location: version.location, function: version.function_text,
      anatomy: version.anatomy, annotations: version.annotations, sourceUrl: version.source_url,
      resources: media,
    }, presentationData, {
      presentation, structureLink: presentation, initialPreset,
      atlasOptions: { loadCatalog: loadAtlasCatalog, loadModelUrl: loadAtlasModelUrl },
      savePreset: teacher ? (preset) => saveTeachingView(teacher.id, key, preset) : undefined,
    });
  }

  async function refresh() {
    root.innerHTML = '<p role="status">Đang tải học liệu…</p>';
    const [material, anatomy, resources] = await Promise.all([teacherMaterials(), publicAnatomy(), listResources({ published: true })]);
    const entries = library ? material.entries : material.entries.filter(atlasOnly);
    const title = library ? 'Kho học liệu' : 'Biên soạn Atlas';
    const showWorkspace = !library && !query.has('diagrams') && anatomy.systems.length > 0;
    const showSavedContent = query.get('preview') === '1' || query.get('teach') === '1';
    const linkedEntry = showWorkspace && !showSavedContent && query.has('edit') ?
      entries.find((item) => item.kind === 'organ' && item.id === query.get('edit')) : null;
    const queryOrgan = anatomy.organs.find((organ) => organ.id === (linkedEntry?.version.organ_id || query.get('organ')));
    const system = linkedEntry?.version.system_id || anatomy.systems.find((item) => item.id === query.get('system'))?.id ||
      queryOrgan?.systemId || anatomy.systems.find((item) => item.id === 'circulatory')?.id || anatomy.systems[0]?.id;
    const includesWorkspaceEditor = showWorkspace && (linkedEntry || !['edit', 'new', 'diagram'].some((parameter) => query.has(parameter)));
    const selected = includesWorkspaceEditor && queryOrgan && belongs(queryOrgan, system) ? queryOrgan : null;
    const chooseOrgan = (systemId, organId) => href(atlasPage, { system: systemId, organ: organId }) +
      (organId ? '#atlas-organ-document' : '');
    const organsInSystem = anatomy.organs.filter((organ) => belongs(organ, system));
    const organChoices = (items, selectedId, prompt = 'Chọn cơ quan') => option('', prompt) + options(items, selectedId);
    const hideDuringEdit = selected ? ' hidden' : '';
    root.innerHTML = heading(title, '', '<div class="actions">' + button('Soạn bài cơ quan', 'data-create-organ' + hideDuringEdit, 'primary') +
      button('Soạn sơ đồ chú thích', 'data-create-visual' + hideDuringEdit) + button('Mở trình chiếu', 'data-present-atlas') +
      (library ? link(otherEditors.quiz, 'Soạn trắc nghiệm') + link(otherEditors.flash, 'Soạn thẻ ghi nhớ') :
        link(libraryPage, 'Về kho học liệu')) + link(atlasPage, 'Thư viện tài nguyên', {
      media: 1, organ: selected?.id || query.get('organ'), system: selected ? system : query.get('system'),
    }) + '</div>') +
    (showWorkspace ? '<div class="svg-workspace"><section class="panel svg-workspace-atlas">' +
      '<h2>Sơ đồ toàn thân</h2>' +
      '<p class="muted">Bật hệ cần xem rồi bấm vào cơ quan. Có thể chọn bằng danh mục bên dưới.</p>' +
      '<a class="skip-link button" href="#atlas-organ-choices">Bỏ qua sơ đồ để chọn cơ quan</a>' +
      bodyAtlasMarkup() + '<div class="svg-organ-choices" id="atlas-organ-choices" tabindex="-1">' +
      select('Hệ cơ quan trên sơ đồ', 'workspaceSystem', options(anatomy.systems, system)) +
      field('Tìm cơ quan trong hệ', 'workspaceSearch', '', 'search') +
      select('Chọn cơ quan', 'workspaceOrgan', organChoices(organsInSystem, selected?.id)) +
      '<p role="status" data-workspace-search-status hidden></p></div></section><section class="svg-workspace-document" id="atlas-organ-document" data-organ-editor' +
      ' data-workspace-organ="' + esc(selected?.id || '') + '" aria-label="Tài liệu cơ quan">' +
      '<div class="panel"><h2 tabindex="-1" data-workspace-editor-heading>Tài liệu cơ quan</h2>' +
      empty(includesWorkspaceEditor && query.has('organ') && !selected ? 'Không tìm thấy cơ quan trong hệ đã chọn.' :
        'Chọn một cơ quan trên hình hoặc trong danh mục để bắt đầu.') + '</div></section></div>' +
      (selected ? '<div class="actions svg-workspace-legacy">' + link(atlasPage, 'Sơ đồ chú thích đã soạn', { diagrams: '1' }) + '</div>' : '') : '') +
    '<section data-material-browser' + hideDuringEdit + '><div class="filters">' + field('Tìm học liệu', 'search', '', 'search') +
    select('Loại học liệu', 'kind', option('', 'Tất cả các loại') + labels(library ? libraryKinds : {
      organ: contentLabels.organ, visual: contentLabels.visual,
    }, query.has('diagrams') ? 'visual' : '')) +
    select('Hệ cơ quan', 'systemFilter', option('', 'Tất cả các hệ') + options(anatomy.systems, query.get('system'))) +
    select('Cơ quan', 'organFilter', option('', 'Tất cả cơ quan') + options(anatomy.organs, query.get('organ'))) +
    select('Trạng thái', 'stateFilter', option('', 'Tất cả trạng thái') + labels({ draft: stateLabels.draft,
      pending: stateLabels.pending, published: stateLabels.published, rejected: stateLabels.rejected, archived: stateLabels.archived }, query.get('status'))) +
    select('Phạm vi', 'scopeFilter', option('', 'Tất cả phạm vi') + labels(visibility)) +
    field('Cập nhật từ ngày', 'updated', '', 'date') + '</div><div class="stack" data-material-list></div></section>';
    const filters = root.querySelector('.filters');
    const list = root.querySelector('[data-material-list]');
    const open = (entry, kind, scope = query, workspace) =>
      editLesson(entry, kind, anatomy, material.classes, resources, scope, start, workspace);
    const entryState = (entry) => entry.archivedAt ? 'archived' : entry.version.state;
    const systemName = new Map(anatomy.systems.map((system) => [system.id, system.nameVi]));
    const records = entries.flatMap((entry) => {
      const { version } = entry;
      const rows = [{ entry, kind: entry.kind, title: version.title, scope: version.visibility }];
      if (!library) return rows;
      return rows.concat((version.resources || []).filter(({ id, title }) => id && title).map((resource) => ({
        entry, resource, title: resource.title,
        kind: isModelResource(resource) ? 'model' : 'resource',
        scope: version.visibility === 'class' || resource.visibility === 'class' ? 'class' : (resource.visibility || version.visibility),
      })));
    });
    function renderList() {
      const active = Object.fromEntries([...filters.querySelectorAll('[name]')].map(({ name, value: selected }) => [name, selected]));
      const shown = records.filter(({ entry, kind, title, scope }) => {
        const v = entry.version;
        const organIds = [v.organ_id, ...['annotations', 'cards', 'questions'].flatMap((key) =>
          (v[key] || []).map(({ organId }) => organId))];
        return (
        (!active.kind || active.kind === kind) && (!active.systemFilter || active.systemFilter === v.system_id) &&
        (!active.organFilter || organIds.includes(active.organFilter)) &&
        (!active.stateFilter || active.stateFilter === entryState(entry)) &&
        (!active.scopeFilter || active.scopeFilter === scope) && (!active.updated || v.updated_at.slice(0, 10) >= active.updated) &&
        (entry.id === active.search || filterText(title).includes(filterText(active.search))));
      });
      list.innerHTML = shown.map(({ entry, resource, kind, title, scope }) => {
        const v = entry.version;
        const state = entryState(entry);
        const attr = ' data-material="' + esc(entry.id) + '" data-kind="' + entry.kind + '"';
        const edit = atlasOnly(entry) ? button('Sửa', attr + ' data-action="edit"') :
          link(otherEditors[entry.kind], 'Sửa', { edit: entry.id });
        const preview = button('Xem trước', attr + ' data-action="preview"' +
          (resource ? ' data-resource="' + esc(resource.id) + '"' : ''));
        const resourceControls = resource ? preview + (kind === 'model' && atlasOnly(entry) ?
          button('Trình chiếu', attr + ' data-action="present"') : '') +
          (!entry.archivedAt && entry.assignableResources?.includes(resource.id) ?
            link('teacher-assignments', 'Giao cho lớp', { new: 1, material: entry.id, type: entry.kind, resource: resource.id }) : '') : '';
        const lessonControls = state === 'archived' ? preview : preview +
          (state === 'pending' ? button('Hủy gửi duyệt', attr + ' data-action="withdraw"') :
            edit + button('Lưu trữ', attr + ' data-action="archive"')) +
          button('Nhân bản', attr + ' data-action="copy"') +
          (atlasOnly(entry) ? button('Trình chiếu', attr + ' data-action="present"') : '') +
          (entry.publishedVersionId ? link('teacher-assignments', 'Giao nhiệm vụ', { new: 1, material: entry.id, type: entry.kind }) : '');
        return '<article class="panel cloud-resource-card"><h2>' + esc(title) + '</h2>' +
          (resource ? '<p>' + esc(v.title) + '</p>' : '') + '<p>' +
          badge(stateLabels[state] || state, statusColor(state)) + ' ' + badge(libraryKinds[kind]) + ' · ' +
          esc([systemName.get(v.system_id), visibility[scope], 'Bản ' + v.version_number, date(v.updated_at)]
            .filter(Boolean).join(' · ')) + '</p>' + (entry.reviewReason ? '<p>' + esc(entry.reviewReason) + '</p>' : '') +
          '<div class="actions">' + (resource ? resourceControls : lessonControls) + '</div></article>';
      }).join('') || empty('Không có học liệu phù hợp.');
    }
    filters.oninput = renderList;
    async function materialAction(event) {
      const control = event.target.closest('[data-material]');
      if (!control) return;
      const entry = entries.find(({ id, kind }) => id === control.dataset.material && kind === control.dataset.kind);
      const action = control.dataset.action;
      if (action === 'preview') {
        if (control.dataset.resource) {
          void run(control, () => previewAttachment(entry, control.dataset.resource, control));
        } else if (atlasOnly(entry)) {
          void run(control, () => present(entry, anatomy, resources, false));
        } else {
          const version = entry.version;
          const modal = dialog('Xem trước học liệu', reviewVersion(version));
          bindReviewMedia(modal, new Map([[version.id, version]]));
        }
        return;
      }
      if (action === 'present') { void run(control, () => present(entry, anatomy, resources)); return; }
      if (action === 'edit') {
        if (!library && entry.kind === 'organ') location.assign(chooseOrgan(entry.version.system_id, entry.version.organ_id));
        else open(entry, entry.kind);
        return;
      }
      if (action === 'copy' && entry.kind === 'organ') {
        const targets = await run(control, () => organCopyTargets(entry));
        if (targets && control.isConnected) {
          control.focus();
          openOrganCopy(entry, targets);
        }
        return;
      }
      const title = { withdraw: 'Hủy gửi duyệt', archive: 'Lưu trữ', copy: 'Nhân bản' }[action];
      const copy = action === 'copy' ? 'material.' + crypto.randomUUID() : null;
      dialog(title, '<p>' + esc(entry.version.title) + '</p>', async () => {
        await changeMaterial(entry, action, copy);
        return start;
      }, title, action === 'archive');
    }
    list.onclick = materialAction;
    root.querySelector('[data-create-organ]').onclick = () => open(null, 'organ');
    root.querySelector('[data-create-visual]').onclick = () => open(null, 'visual');
    root.querySelector('[data-present-atlas]').onclick = (event) => run(event.currentTarget, () => present(null, anatomy, resources));
    renderList();
    if (initialEditor) {
      const entry = entries.find((item) => item.id === initialEditor);
      initialEditor = '';
      if (entry && atlasOnly(entry)) {
        if (query.get('preview') === '1' && query.get('resource')) {
          await run(null, () => previewAttachment(entry, query.get('resource')));
        } else if (query.get('preview') === '1') await present(entry, anatomy, resources, false);
        else if (query.get('teach') === '1') await present(entry, anatomy, resources);
        else if (!linkedEntry && !entry.archivedAt && entry.version.state !== 'pending') open(entry, entry.kind);
      } else if (!entry && showWorkspace) {
        feedback('Không tìm thấy học liệu bạn phụ trách.', true);
      }
    } else if (newType) {
      const kind = newType;
      newType = '';
      open(null, kind);
    }
    if (showWorkspace) {
      const atlas = root.querySelector('[data-svg-atlas]');
      const organPicker = root.querySelector('[name=workspaceOrgan]');
      const systemPicker = root.querySelector('[name=workspaceSystem]');
      systemPicker.onchange = () => {
        const next = systemPicker.value;
        systemPicker.value = system;
        location.assign(chooseOrgan(next));
      };
      organPicker.onchange = () => {
        const next = organPicker.value;
        organPicker.value = selected?.id || '';
        location.assign(chooseOrgan(system, next));
      };
      root.querySelector('[name=workspaceSearch]').oninput = ({ target }) => {
        const search = filterText(target.value.trim());
        const filtered = organsInSystem.filter((organ) =>
          filterText(organ.nameVi + ' ' + (organ.ta2?.latin || organ.nameEn || '')).includes(search));
        organPicker.innerHTML = organChoices(filtered, selected?.id, search ? 'Chọn từ kết quả tìm kiếm' : 'Chọn cơ quan');
        const status = root.querySelector('[data-workspace-search-status]');
        status.textContent = filtered.length ? filtered.length + ' cơ quan phù hợp' : 'Không tìm thấy cơ quan trong hệ.';
        status.hidden = !search;
      };
      if (selected) {
        const workspace = root.querySelector('[data-organ-editor]');
        const selection = new URLSearchParams({ system, organ: selected.id });
        const entry = linkedEntry || entries.find((item) => item.kind === 'organ' &&
          item.version.organ_id === selected.id && !item.archivedAt);
        const state = entry && entryState(entry);
        const occupied = !entry && material.unavailableOrganIds?.includes(selected.id);
        const readOnly = ['pending', 'archived'].includes(state) || occupied;
        if (entry) {
          const attr = 'data-material="' + esc(entry.id) + '" data-kind="organ"';
          const actions = (state === 'archived' ? '' : button('Trình chiếu', attr + ' data-action="present"')) +
            (state === 'pending' ? button('Hủy gửi duyệt', attr + ' data-action="withdraw"') : '') +
            (state !== 'archived' && entry.publishedVersionId ?
              link('teacher-assignments', 'Giao nhiệm vụ', { new: 1, material: entry.id, type: entry.kind }) : '');
          workspace.innerHTML = '<div class="panel"><div class="actions">' +
            badge(stateLabels[state] || state, statusColor(state)) + actions + '</div></div><div data-workspace-form></div>';
          workspace.onclick = materialAction;
        }
        const editor = workspace.querySelector('[data-workspace-form]') || workspace;
        if (readOnly) {
          editor.innerHTML = '<div class="panel stack"><h2 tabindex="-1" data-workspace-editor-heading>' +
            esc(selected.nameVi) + '</h2>' + empty(occupied
              ? 'Tài liệu cơ quan này do giảng viên khác phụ trách. Liên hệ quản trị viên để bàn giao trước khi biên tập.'
              : state === 'archived' ? 'Bản lưu trữ chỉ có thể xem.' : 'Bản đang chờ quản trị viên duyệt.') +
            (entry ? button('Xem trước', 'data-workspace-preview') : '') + '</div>';
          if (entry) editor.querySelector('[data-workspace-preview]').onclick = ({ currentTarget }) =>
            run(currentTarget, () => present(entry, anatomy, resources, false));
        } else {
          open(entry, 'organ', selection, editor);
        }
        if (location.hash === '#atlas-organ-document' || linkedEntry || matchMedia('(max-width: 1100px)').matches) {
          workspace.querySelector('[data-workspace-editor-heading]').focus();
        }
      }
      void mountBodyAtlas(atlas, anatomy, system, selected?.id, chooseOrgan, {
        storageKey: 'anatomar.teacher-atlas.layers.v1', revealActiveLayer: true,
      });
    }
  }
  async function start() {
    try {
      await refresh();
    } catch (error) {
      root.innerHTML = heading('Chưa tải được học liệu', error.message,
        button('Thử lại', 'data-material-retry') + link(atlasPage, 'Thư viện tài nguyên', { media: 1 }));
      root.querySelector('[data-material-retry]').onclick = start;
    }
  }
  await start();
}
