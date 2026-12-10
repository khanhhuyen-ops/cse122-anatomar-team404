import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { isModelResource, modelOverview, modelViewer } from './organ-model-media.js';
import { safeUrl } from './role-content.js';
import { button, dialog, esc, href, option, select } from './role-ui.js';

const mapped = { heart: 'organ.heart', lung_l: 'organ.lung-left', lung_r: 'organ.lung-right', liver: 'organ.liver',
  stomach: 'organ.stomach', kidney_l: 'organ.kidney-left', kidney_r: 'organ.kidney-right',
  brain: 'organ.brain', aorta: 'vessel.aorta' };

export function teachingPreview(version, data, { presentation = true, structureLink = false } = {}) {
  const resources = (version.resources || []).map((entry) => {
    const asset = data.assets?.find((row) => row.id === entry.assetId);
    const url = safeUrl(asset?.path || entry.url, Boolean(asset)) || safeUrl(entry.url) ||
      (entry.url?.startsWith('../assets/') ? safeUrl(entry.url.slice(3), true) : '');
    return { ...entry, url, meshName: entry.meshName || asset?.meshName };
  });
  const models = resources.filter((entry) => isModelResource(entry) &&
    (entry.url || entry.upload?.id || entry.file || entry.partFiles?.length));
  const attachments = presentation ? [] : resources.filter((entry) => !isModelResource(entry) && entry.url);
  const theory = [['Vị trí', version.location], ['Cấu tạo', version.anatomy], ['Chức năng', version.function]]
    .filter(([, value]) => value).map(([label, text]) => '<dt>' + label + '</dt><dd class="body-copy">' + esc(text) + '</dd>').join('');
  const text = (theory ? '<dl class="facts">' + theory + '</dl>' : '') +
    (safeUrl(version.sourceUrl) ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(safeUrl(version.sourceUrl)) + '">Nguồn lý thuyết ↗</a>' : '') +
    (version.annotations?.length ? '<ul>' + version.annotations.map(({ labelVi }) => '<li>' + esc(labelVi) + '</li>').join('') + '</ul>' : '') +
    attachments.map((entry) => '<section class="preview-item"><h3>' + esc(entry.title) + '</h3>' +
      (['image', 'svg'].includes(entry.kind) ? '<img class="lesson-image" src="' + esc(entry.url) + '" alt="' + esc(entry.altText) + '">' :
        '<a href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">Mở tài nguyên ↗</a>') + '</section>').join('');
  const modal = dialog(version.title, '<div class="actions teaching-controls">' +
    select('Nội dung trình chiếu', 'viewer', option('svg', 'Sơ đồ SVG') + option('atlas', 'Atlas 3D toàn thân') +
      models.map((model, index) => option(String(index), model.title)).join('')) +
    button('Ẩn tên cấu trúc', 'data-teach-names aria-pressed="false"') +
    button('Ẩn mô tả', 'data-teach-descriptions aria-pressed="false"') +
    (structureLink ? '<a class="button secondary" data-teach-selected hidden></a>' : '') +
    '</div><div data-teach-viewer></div>' + (text ? '<section data-teach-text>' + text + '</section>' : ''));
  modal.classList.add('teaching-viewer');
  const target = modal.querySelector('[data-teach-viewer]');
  const lessonLink = modal.querySelector('[data-teach-selected]');
  const pick = (id, fallbackSystem) => {
    if (!lessonLink) return;
    const organ = data.organs?.find((row) => row.id === id);
    const system = organ?.memberships.find((entry) => entry.role === 'primary')?.systemId || fallbackSystem;
    lessonLink.hidden = !organ || !system;
    if (lessonLink.hidden) return;
    lessonLink.textContent = 'Mở bài ' + organ.nameVi;
    lessonLink.href = href('teacher-visual-builder', { system, organ: id });
  };
  const display = modal.querySelector('[name=viewer]');
  const updateSvgTitles = () => {
    const hidden = modal.classList.contains('teaching-hide-names');
    target.querySelectorAll('a[data-organ-id] > .organ > title').forEach((title) => {
      title.dataset.label ??= title.textContent;
      title.textContent = hidden ? '' : title.dataset.label;
    });
  };
  async function render() {
    const selected = display.value;
    if (lessonLink) lessonLink.hidden = true;
    const panel = document.createElement('div');
    target.replaceChildren(panel);
    if (selected === 'svg') {
      panel.innerHTML = bodyAtlasMarkup();
      await mountBodyAtlas(panel.querySelector('[data-svg-atlas]'), data, version.systemId, version.organId,
        () => '#', { storageKey: 'anatomar.teacher.presentation.layers', revealActiveLayer: true,
          onOrgan: (system, organ) => {
            panel.querySelectorAll('[data-organ-id]').forEach((link) => {
              if (link.dataset.organId === organ.id) link.setAttribute('aria-current', 'true');
              else link.removeAttribute('aria-current');
            });
            pick(organ.id, system);
          } });
      updateSvgTitles();
      return;
    }
    panel.innerHTML = '<p role="status">Đang mở trình xem 3D…</p>';
    try {
      const { mountAtlas, mountOrganModel } = await import('./role-viewer.js');
      if (!panel.isConnected) return;
      if (selected === 'atlas') {
        mountAtlas(panel, 'Không tải được Atlas 3D. Chọn Sơ đồ SVG để tiếp tục.',
          { onSelect: (part) => pick(mapped[part?.key], version.systemId) });
      } else {
        const entry = models[Number(selected)];
        panel.innerHTML = modelViewer('data-teach-load') + '<div data-teach-text>' + modelOverview(entry) + '</div>';
        await mountOrganModel(panel.querySelector('.viewer'), entry, {
          presentation, onSelect: (part) => pick(part?.structureId, version.systemId)
        });
      }
    } catch {
      if (panel.isConnected) panel.textContent = 'Không mở được trình xem 3D. Chọn Sơ đồ SVG để tiếp tục.';
    }
  }
  function toggle(control, key, noun) {
    control.onclick = () => {
      const hidden = modal.classList.toggle(key);
      control.setAttribute('aria-pressed', String(hidden));
      control.textContent = (hidden ? 'Hiện ' : 'Ẩn ') + noun;
      if (key === 'teaching-hide-names') updateSvgTitles();
    };
  }
  toggle(modal.querySelector('[data-teach-names]'), 'teaching-hide-names', 'tên cấu trúc');
  toggle(modal.querySelector('[data-teach-descriptions]'), 'teaching-hide-descriptions', 'mô tả');
  const close = modal.querySelector('[data-close]');
  close.textContent = presentation ? 'Thoát trình chiếu' : 'Đóng xem trước';
  modal.querySelector('.teaching-controls').prepend(close);
  display.onchange = render;
  render();
  return modal;
}
