import { ApiError } from '../services/http-client.js';
import { safeUrl } from './role-content.js';
import { button, esc, field, option, select } from './role-ui.js';
import { isRestrictedTextbookUrl } from './textbook.js';
import { isExternalAtlasAttachment } from './lesson-media.js';

const formats = { pdf: 'PDF', image: 'Ảnh', svg: 'Sơ đồ SVG', animation: 'Video hoặc hoạt ảnh' };
const visibilityLabels = {
  inherit: 'Theo phạm vi bài học',
  students: 'Người dùng đã đăng nhập',
  class: 'Chỉ các lớp được chọn',
};

export function atlasAttachmentEditorMarkup() {
  return '<fieldset class="stack"><legend>Tài liệu đính kèm qua HTTPS</legend>' +
    '<div class="stack" data-atlas-attachments></div>' +
    button('Thêm tài liệu qua HTTPS', 'data-add-atlas-attachment') + '</fieldset>';
}

export function bindAtlasAttachmentEditor(form, classes, existing) {
  const list = form.querySelector('[data-atlas-attachments]');
  const add = form.querySelector('[data-add-atlas-attachment]');
  const choices = (items, selected) => Object.entries(items).map(([id, text]) => option(id, text, selected)).join('');

  function reflectScopes() {
    for (const row of list.children) {
      const scope = row.querySelector('[name=attachmentVisibility]');
      const shared = scope.querySelector('option[value=students]');
      shared.disabled = form.elements.visibility.value === 'class';
      if (shared.disabled && scope.value === 'students') scope.value = 'inherit';
      row.querySelector('[data-attachment-classes]').hidden = scope.value !== 'class';
    }
  }

  function append(entry, focus = false) {
    const row = document.createElement('fieldset');
    row.className = 'panel stack';
    row.dataset.id = entry.id || 'attachment.' + crypto.randomUUID();
    row.innerHTML = '<legend>' + esc(entry.title || 'Tài liệu mới') + '</legend>' +
      select('Loại tài liệu', 'attachmentKind', choices(formats, entry.kind || 'pdf')) +
      field('Tên tài liệu', 'attachmentTitle', entry.title, 'text', 'maxlength="140"') +
      field('URL tệp hoặc phương tiện (HTTPS)', 'attachmentUrl', entry.url, 'url', 'maxlength="500"') +
      '<div class="grid two">' + field('Tác giả tài liệu', 'attachmentAuthor', entry.author, 'text', 'maxlength="150"') +
      field('Giấy phép tài liệu', 'attachmentLicense', entry.license, 'text', 'maxlength="150"') + '</div>' +
      field('URL nguồn tài liệu (HTTPS)', 'attachmentSource', entry.sourceUrl, 'url', 'maxlength="500"') +
      field('Mô tả thay thế', 'attachmentAlt', entry.altText, 'text', 'maxlength="500"') +
      select('Phạm vi của tài liệu', 'attachmentVisibility', choices(visibilityLabels, entry.visibility || 'inherit')) +
      '<fieldset data-attachment-classes hidden><legend>Lớp được xem tài liệu</legend>' +
      (classes.map((group) => '<label class="check"><input type="checkbox" name="attachmentClassId" value="' + esc(group.id) +
        '"' + (entry.classIds?.includes(group.id) ? ' checked' : '') + '> ' + esc(group.name) + '</label>').join('') ||
        '<small>Bạn chưa có lớp đang mở.</small>') +
      '</fieldset>' + button('Gỡ tài liệu', 'data-remove-atlas-attachment');
    row.querySelector('[data-remove-atlas-attachment]').onclick = () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      add.disabled = list.children.length >= 20;
      (next?.querySelector('[name=attachmentTitle]') || add).focus();
    };
    row.querySelector('[name=attachmentVisibility]').onchange = reflectScopes;
    list.append(row);
    add.disabled = list.children.length >= 20;
    if (focus) row.querySelector('[name=attachmentTitle]').focus();
  }

  existing.filter(isExternalAtlasAttachment).forEach((entry) => append(entry));
  add.onclick = () => {
    append({}, true);
    reflectScopes();
  };
  form.elements.visibility.addEventListener('change', reflectScopes);
  reflectScopes();

  function read(scope, saving) {
    const entries = [];
    for (const row of list.children) {
      const fieldValue = (name) => row.querySelector('[name=' + name + ']').value.trim();
      const title = fieldValue('attachmentTitle');
      const author = fieldValue('attachmentAuthor');
      const license = fieldValue('attachmentLicense');
      const altText = fieldValue('attachmentAlt');
      const rawFile = fieldValue('attachmentUrl');
      const rawSource = fieldValue('attachmentSource');
      const url = /^https:\/\//i.test(rawFile) ? safeUrl(rawFile) : '';
      const sourceUrl = /^https:\/\//i.test(rawSource) ? safeUrl(rawSource) : '';
      const kind = fieldValue('attachmentKind');
      const visibility = fieldValue('attachmentVisibility');
      const classIds = visibility === 'class'
        ? [...row.querySelectorAll('[name=attachmentClassId]:checked')].map((control) => control.value) : [];
      const fields = {
        attachmentTitle: title,
        attachmentUrl: url.length <= 500 && !/[\s\\]/.test(rawFile) && !isRestrictedTextbookUrl(url) &&
          !(kind === 'animation' && /[.](glb|gltf)([?#]|$)/i.test(url)) && url,
        attachmentAuthor: author,
        attachmentLicense: license,
        attachmentSource: sourceUrl.length <= 500 && !/[\s\\]/.test(rawSource) && !isRestrictedTextbookUrl(sourceUrl) && sourceUrl,
        attachmentAlt: altText,
      };
      const missing = Object.keys(fields).find((key) => !fields[key]);
      if (missing) {
        if (!saving) continue;
        row.querySelector('[name=' + missing + ']').focus();
        throw new ApiError('Điền tên, ghi công, mô tả và các URL HTTPS hợp lệ cho tài liệu đính kèm.', { status: 422 });
      }
      if (saving && visibility === 'class' && (!classIds.length ||
          (scope.visibility === 'class' && classIds.some((id) => !scope.classIds.includes(id))))) {
        (row.querySelector('[name=attachmentClassId]') || row.querySelector('[name=attachmentVisibility]')).focus();
        throw new ApiError('Chọn lớp được xem tài liệu trong phạm vi của bài học.', { status: 422 });
      }
      entries.push({ id: row.dataset.id, kind, title, url, sourceUrl,
        author, license, altText, visibility, classIds });
    }
    return entries;
  }
  return { read };
}
