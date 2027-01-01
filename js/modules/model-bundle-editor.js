import { ApiError } from '../services/http-client.js';
import { modelBundleFileUrl, saveResource } from '../services/resource-service.js';
import { safeUrl } from './role-content.js';
import { modelMeshNodes, validateModelFile } from './model-uploads.js';
import { button, esc, field, option, options, run, select, textarea, value } from './role-ui.js';

export function bundleEditorMarkup(classes, existing) {
  return '<details class="panel stack" data-bundle-editor><summary>Bộ mô hình 3D (.glb)</summary>' +
    field('Tên bộ mô hình', 'bundleTitle', '', 'text', 'maxlength="140"') +
    field('Tác giả mô hình', 'bundleAuthor', '', 'text', 'maxlength="150"') +
    field('Điều kiện sử dụng', 'bundleLicense', '', 'text', 'maxlength="150"') +
    field('URL nguồn mô hình (HTTPS, nếu có)', 'bundleSource', '', 'url', 'maxlength="500"') +
    select('Phạm vi của mô hình', 'bundleVisibility', option('inherit', 'Theo phạm vi bài học', existing?.visibility || 'inherit') +
      option('students', 'Người dùng đã đăng nhập', existing?.visibility) + option('class', 'Chỉ các lớp được chọn', existing?.visibility)) +
    '<fieldset data-bundle-class-scope hidden><legend>Lớp được xem mô hình</legend>' +
    (classes.map((group) => '<label class="check"><input type="checkbox" name="bundleClassId" value="' +
      esc(group.id) + '"' + (existing?.classIds?.includes(group.id) ? ' checked' : '') + '> ' + esc(group.name) + '</label>').join('') ||
      '<small>Bạn chưa có lớp đang mở.</small>') + '</fieldset>' +
    '<label class="field">GLB bộ phận<input type="file" data-bundle-files multiple accept=".glb,model/gltf-binary"></label>' +
    '<label class="field">GLB nguyên vẹn có hoạt ảnh<input type="file" data-bundle-whole accept=".glb,model/gltf-binary"></label>' +
    '<div data-bundle-whole-state></div><p data-bundle-error role="alert" hidden></p>' +
    '<p data-bundle-progress role="status"></p><div class="stack" data-bundle-parts></div></details>';
}

export function bindBundleEditor(root, existing, title) {
  const panel = root.querySelector('[data-bundle-editor]');
  if (!panel) return null;
  const files = panel.querySelector('[data-bundle-files]');
  const wholeInput = panel.querySelector('[data-bundle-whole]');
  const wholeState = panel.querySelector('[data-bundle-whole-state]');
  const list = panel.querySelector('[data-bundle-parts]');
  const status = panel.querySelector('[data-bundle-progress]');
  const error = panel.querySelector('[data-bundle-error]');
  const bundleId = existing?.id || 'bundle.' + crypto.randomUUID();
  const name = root.querySelector('[name=bundleTitle]');
  name.value = existing?.title || '';
  root.querySelector('[name=bundleAuthor]').value = existing?.author || '';
  root.querySelector('[name=bundleLicense]').value = existing?.license || '';
  const source = root.querySelector('[name=bundleSource]');
  source.value = existing?.sourceUrl || '';
  const visibility = root.querySelector('[name=bundleVisibility]');
  const classGroup = panel.querySelector('[data-bundle-class-scope]');
  const lessonVisibility = root.elements.visibility;
  const sharedOption = visibility.querySelector('option[value=students]');
  function reflectScope() {
    sharedOption.disabled = lessonVisibility.value === 'class';
    if (sharedOption.disabled && visibility.value === 'students') visibility.value = 'inherit';
    classGroup.hidden = visibility.value !== 'class';
  }
  visibility.addEventListener('change', reflectScope);
  lessonVisibility.addEventListener('change', reflectScope);
  reflectScope();
  name.placeholder = title || 'Bộ mô hình cơ quan';
  const parts = new Map();
  let whole = existing?.wholeId ? { id: existing.wholeId, name: 'GLB nguyên vẹn đã lưu' } : null;
  let structures = [];
  let checking = false;
  const structureOptions = (selected) => option('', 'Dùng định danh riêng của mesh') + options(structures, selected);

  function setStructures(choices) {
    structures = choices;
    for (const control of list.querySelectorAll('[name=meshStructure]')) {
      control.innerHTML = structureOptions(control.value || control.dataset.current);
      delete control.dataset.current;
    }
  }

  function reflectWhole() {
    wholeState.innerHTML = whole ? '<p>' + esc(whole.name) + ' ' +
      button('Gỡ mô hình nguyên vẹn', 'data-remove-whole') + '</p>' : '';
    wholeState.querySelector('button')?.addEventListener('click', () => {
      whole = null;
      wholeInput.value = '';
      reflectWhole();
    });
  }

  function append(part) {
    const details = document.createElement('details');
    details.className = 'document-attachment model-part-file';
    details.open = true;
    details.innerHTML = '<summary>' + esc(part.name) + '</summary>' +
      part.meshes.map((mesh) => '<div class="panel stack" data-bundle-mesh>' +
        field('Tên bộ phận', 'meshName', mesh.name || mesh.sourceName, 'text', 'maxlength="140"') +
        select('Cấu trúc giải phẫu', 'meshStructure', structureOptions(mesh.structureId),
          'data-current="' + esc(mesh.structureId) + '"') +
        textarea('Vị trí', 'meshLocation', mesh.modelLocation, 'rows="2" maxlength="600"') +
        textarea('Chức năng', 'meshFunction', mesh.modelFunction, 'rows="2" maxlength="600"') +
        '</div>').join('') + button('Gỡ tệp bộ phận', 'data-remove-part');
    details.querySelector('[data-remove-part]').onclick = () => {
      parts.delete(details);
      details.remove();
      files.focus();
    };
    list.append(details);
    parts.set(details, part);
  }
  for (const part of existing?.partFiles || []) append(part);
  reflectWhole();
  files.onchange = async () => {
    const selected = [...files.files];
    if (!selected.length) return;
    checking = true;
    files.disabled = wholeInput.disabled = true;
    status.textContent = 'Đang kiểm tra các tệp GLB…';
    await run(null, async () => {
      if (parts.size + selected.length > 16) throw new ApiError('Một bộ mô hình có tối đa 16 tệp GLB.', { status: 422 });
      const accepted = [];
      for (const file of selected) accepted.push({ file, name: file.name, meshes: modelMeshNodes(await validateModelFile(file)) });
      const count = [...parts.values(), ...accepted].reduce((total, part) => total + part.meshes.length, 0);
      if (count > 120) throw new ApiError('Một bộ mô hình có tối đa 120 bộ phận.', { status: 422 });
      for (const part of accepted) append(part);
      status.textContent = 'Đã đọc ' + accepted.length + ' tệp. Điền mô tả từng bộ phận.';
    }, error);
    if (!error.hidden) status.textContent = '';
    files.value = '';
    files.disabled = wholeInput.disabled = checking = false;
  };

  wholeInput.onchange = async () => {
    const file = wholeInput.files[0];
    if (!file) return;
    checking = true;
    files.disabled = wholeInput.disabled = true;
    await run(null, async () => {
      await validateModelFile(file);
      whole = { file, name: file.name };
      reflectWhole();
    }, error);
    wholeInput.value = '';
    files.disabled = wholeInput.disabled = checking = false;
  };

  function selectedParts() {
    return [...parts].map(([row, part]) => ({
      part,
      meshes: [...row.querySelectorAll('[data-bundle-mesh]')].map((mesh, index) => ({
        nodeIndex: part.meshes[index].nodeIndex, name: mesh.querySelector('[name=meshName]').value.trim(),
        structureId: mesh.querySelector('[name=meshStructure]').value,
        modelLocation: mesh.querySelector('[name=meshLocation]').value.trim(),
        modelFunction: mesh.querySelector('[name=meshFunction]').value.trim(),
      })),
    }));
  }

  function modelSource() {
    const input = source.value.trim();
    const url = /^https:\/\//i.test(input) ? safeUrl(input) : '';
    if (input && (!url || url.length > 500 || /[\s\\]/.test(input))) {
      panel.open = true;
      source.focus();
      throw new ApiError('Nhập URL nguồn mô hình HTTPS hợp lệ, tối đa 500 ký tự.', { status: 422 });
    }
    return url;
  }

  function preview(versionId, scope) {
    if (checking) throw new ApiError('Chờ kiểm tra tệp GLB xong rồi xem trước.', { status: 409 });
    if (!parts.size && !whole) return null;
    const load = (entry) => entry.file ? { file: entry.file } :
      { loadUrl: () => modelBundleFileUrl(entry.id, bundleId, versionId) };
    return {
      id: bundleId, kind: 'model', title: value(root, 'bundleTitle') || scope.title || title || 'Bộ mô hình cơ quan',
      author: value(root, 'bundleAuthor'), license: value(root, 'bundleLicense'),
      sourceUrl: modelSource(),
      partFiles: selectedParts().map(({ part, meshes }, index) => ({
        id: part.id || 'preview-' + index, name: part.name, ...load(part),
        meshes: meshes.map((mesh, meshIndex) => ({ ...mesh, name: mesh.name || part.meshes[meshIndex].sourceName })),
      })),
      ...(whole ? load(whole) : {}),
    };
  }

  async function save(scope, sending) {
    if (checking) throw new ApiError('Chờ kiểm tra tệp GLB xong rồi lưu.', { status: 409 });
    if (!parts.size) {
      if (whole) throw new ApiError('Thêm GLB bộ phận cho mô hình nguyên vẹn hoặc chọn gỡ tệp.', { status: 422 });
      return null;
    }
    const bundleTitle = value(root, 'bundleTitle') || scope.title || title || 'Bộ mô hình cơ quan';
    const author = value(root, 'bundleAuthor');
    const license = value(root, 'bundleLicense');
    const sourceUrl = modelSource();
    const classIds = visibility.value === 'class'
      ? [...classGroup.querySelectorAll('[name=bundleClassId]:checked')].map((control) => control.value) : [];
    if (visibility.value === 'class' && (!classIds.length ||
      (scope.visibility === 'class' && classIds.some((id) => !scope.classIds.includes(id))))) {
      panel.open = true;
      (classGroup.querySelector('input') || visibility).focus();
      throw new ApiError('Chọn lớp được xem mô hình trong phạm vi của bài học.', { status: 422 });
    }
    if (!author || !license) throw new ApiError('Nhập tác giả và điều kiện sử dụng của bộ mô hình.', { status: 422 });
    const pending = selectedParts();
    if (pending.some(({ meshes }) => meshes.some(({ name }) => !name))) {
      throw new ApiError('Nhập tên cho từng bộ phận trước khi lưu.', { status: 422 });
    }
    if (sending) {
      const missing = pending.flatMap(({ meshes }) => meshes).find(({ modelLocation, modelFunction }) => !modelLocation || !modelFunction);
      if (missing) {
        panel.open = true;
        const description = [...list.querySelectorAll('[name=meshLocation], [name=meshFunction]')]
          .find((control) => !control.value.trim());
        description?.closest('.model-part-file')?.setAttribute('open', '');
        description?.focus();
        throw new ApiError('Bổ sung vị trí và chức năng cho «' + missing.name + '».', { status: 422 });
      }
    }
    async function upload(entry) {
      if (entry.id) return entry.id;
      const result = await saveResource(null, {
        file: entry.file, title: entry.name.slice(0, 140),
        resourceType: 'glb', status: 'draft', organId: scope.organId, systemId: scope.systemId,
        sourceUrl, author, license,
      }, (loaded, total) => {
        status.textContent = entry.name + ' · ' + Math.floor(100 * loaded / total) + '%';
      });
      entry.id = result.resource.id;
      return entry.id;
    }
    const partFiles = [];
    for (const { part, meshes } of pending) partFiles.push({ id: await upload(part), name: part.name.slice(0, 160), meshes });
    const wholeId = whole ? await upload(whole) : null;
    status.textContent = 'Đã lưu các tệp GLB. Đang lưu học liệu…';
    return { id: bundleId, title: bundleTitle, author, license, sourceUrl, visibility: visibility.value, classIds, partFiles, wholeId };
  }
  return { preview, save, setStructures };
}
