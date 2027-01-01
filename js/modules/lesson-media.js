import { listResources, modelBundleFileUrl, resourceUrl } from '../services/resource-service.js';
import { isPublicSample, publicSampleUrl } from '../services/visitor-cloud-service.js';
import { arControls, bindCloudAr } from './cloud-ar.js';
import { dialog, esc } from './role-ui.js';
import { isRestrictedTextbookUrl, textbook } from './textbook.js';

export const isExternalAtlasAttachment = (entry) => /^attachment[.][a-f0-9-]{36}$/.test(entry?.id || '');

const staticAssets = new URL('../../assets/', import.meta.url);
const tabByType = { glb: 'model', usdz: 'model', image: 'image', video: 'video', pdf: 'pdf' };
const typeByKind = { model: 'glb', image: 'image', svg: 'image', animation: 'video', video: 'video', pdf: 'pdf' };

function directUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const raw = value.trim();
  const url = URL.parse(raw, staticAssets);
  if (!url || url.username || url.password || isRestrictedTextbookUrl(url.href)) return '';
  const local = /^(?:\.\.\/)?assets\//.test(raw);
  if (local) {
    const asset = new URL(raw.replace(/^(?:\.\.\/)?assets\//, ''), staticAssets);
    return !asset.pathname.includes('%') && asset.href.startsWith(staticAssets.href) ? asset.href : '';
  }
  return /^https:\/\//i.test(raw) && url.protocol === 'https:' ? url.href : '';
}

export function prepareModelBundle(entry, versionId, reference) {
  const read = (id) => () => modelBundleFileUrl(id, entry.id, versionId, reference);
  return {
    ...entry, tab: 'model', resource_type: 'glb', source_url: entry.sourceUrl,
    ...(entry.wholeId ? { loadUrl: read(entry.wholeId) } : {}),
    partFiles: entry.partFiles.map((file) => ({ ...file, loadUrl: read(file.id) })),
  };
}

export async function lessonResources(organ, links, signedIn, { linkedOnly = false, versionId, reference } = {}) {
  const ids = links.map(({ id }) => id).filter((id) => /^[a-f0-9-]{36}$/.test(id));
  const linkedAssetIds = links.map(({ assetId }) => assetId).filter(Boolean);
  const [related, attached] = signedIn ? await Promise.all([
    organ ? listResources({ organ, published: true }) : [],
    ids.length ? listResources({ ids, published: true }) : [],
  ]) : [[], []];
  const rows = [...new Map([...related, ...attached].map((row) => [row.id, row])).values()]
    .filter((row) => row.id !== textbook.resourceId);
  const linked = [];
  const matched = new Set();
  for (const entry of links) {
    if (signedIn && versionId && entry.partFiles?.length) {
      linked.push(prepareModelBundle(entry, versionId, reference));
      continue;
    }
    const record = rows.find((row) => row.id === entry.id || entry.assetId && row.legacy_model_id === entry.assetId);
    if (record) {
      linked.push({ ...record, id: entry.id, title: entry.title || record.title, resourceId: record.id,
        tab: tabByType[record.resource_type], alt: record.alt_text || entry.altText });
      matched.add(record.id);
      continue;
    }
    if (entry.id === textbook.resourceId || !typeByKind[entry.kind]) continue;
    const url = directUrl(entry.url);
    if (url || isPublicSample(entry.assetId)) {
      linked.push({ id: entry.id, legacy_model_id: entry.assetId, title: entry.title,
        description: entry.altText, source_url: entry.sourceUrl, author: entry.author, license: entry.license,
        resource_type: typeByKind[entry.kind], tab: tabByType[typeByKind[entry.kind]], alt: entry.altText,
        direct: url, meshName: entry.meshName });
    }
  }
  if (linkedOnly) return linked;
  return linked.concat(rows.filter((row) => !matched.has(row.id) && !linkedAssetIds.includes(row.legacy_model_id))
    .map((row) => ({ ...row, tab: tabByType[row.resource_type] })));
}

export function lessonMediaUrl(entry) {
  if (entry.storage_provider) return resourceUrl({ ...entry, id: entry.resourceId ?? entry.id }, 'file', { inline: true });
  if (isPublicSample(entry.legacy_model_id)) return publicSampleUrl(entry.legacy_model_id);
  return entry.direct;
}

export async function renderLessonMedia(root, entry, isCurrent = () => root.isConnected) {
  if (!root || !isCurrent()) return;
  root.innerHTML = '<p role="status">Đang tải tài nguyên…</p>';
  try {
    const target = entry.partFiles?.length ? null : await lessonMediaUrl(entry);
    if (!isCurrent()) return;
    if (!target && !entry.partFiles?.length) throw new Error('Chưa có tệp để mở.');
    const title = esc(entry.title);
    const externalPdf = entry.resource_type === 'pdf' && !entry.storage_provider &&
      (isExternalAtlasAttachment(entry) || new URL(target).origin !== location.origin);
    const open = target ? '<a class="button ' + (externalPdf ? 'primary' : 'secondary') + '" href="' + esc(target) +
      '" target="_blank" rel="noopener noreferrer">' + (externalPdf ? 'Đọc PDF ở trang nguồn ↗' : 'Mở tệp ở tab mới ↗') + '</a>' : '';
    const credit = [entry.author, entry.license].filter(Boolean).map(esc).join(' · ');
    const source = directUrl(entry.source_url);
    let markup = '';
    if (entry.resource_type === 'glb') {
      markup = '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage></div>' +
        '<div class="viewer-controls" data-organ-controls></div></div>';
    } else if (entry.resource_type === 'image') {
      markup = '<img class="lesson-image" src="' + esc(target) + '" alt="' + esc(entry.alt || entry.alt_text || entry.title) + '">';
    } else if (entry.resource_type === 'video') {
      markup = '<video controls preload="metadata" class="lesson-image" src="' + esc(target) + '" aria-label="' + title + '"></video>';
    } else if (entry.resource_type === 'pdf' && !externalPdf) {
      markup = '<iframe class="lesson-pdf" src="' + esc(target) + '" title="' + title +
        '" referrerpolicy="no-referrer"></iframe>';
    }
    root.innerHTML = markup + '<div class="actions">' + open + arControls(entry) + '</div>' +
      (credit || source ? '<p class="media-credit">' + credit + (source
        ? ' <a href="' + esc(source) + '" target="_blank" rel="noopener noreferrer">' +
          (entry.partFiles?.length ? 'Nguồn mô hình ↗' : 'Nguồn ↗') + '</a>' : '') + '</p>' : '');
    bindCloudAr(root, entry.resourceId ? { ...entry, id: entry.resourceId } : entry);
    root.querySelector('img, video')?.addEventListener('error', () => {
      if (isCurrent()) root.insertAdjacentHTML('beforeend', '<p role="alert">Chưa mở được bản xem trước.</p>');
    }, { once: true });
    if (entry.resource_type === 'glb') {
      const { mountOrganModel } = await import('./role-viewer.js');
      if (isCurrent()) await mountOrganModel(root, {
        url: target, assetId: entry.legacy_model_id, title: entry.title, meshName: entry.mesh_name || entry.meshName,
        sourceUrl: entry.source_url, partFiles: entry.partFiles, loadUrl: entry.loadUrl,
      }, { isCurrent });
    }
  } catch (error) {
    if (isCurrent()) {
      root.innerHTML = '<p role="alert">' + esc(error.status ? error.message : 'Chưa tải được tài nguyên.') +
        '</p><button type="button" class="secondary">Thử lại</button>';
      root.querySelector('button').onclick = () => renderLessonMedia(root, entry, isCurrent);
    }
  }
}

export function openLessonMedia(entry, closeFocus) {
  const modal = dialog(entry.title || 'Xem tài nguyên', (entry.description ? '<p>' + esc(entry.description) + '</p>' : '') +
    '<section class="stack" data-lesson-preview></section>');
  modal.addEventListener('close', () => closeFocus?.focus(), { once: true });
  void renderLessonMedia(modal.querySelector('[data-lesson-preview]'), entry, () => modal.open && modal.isConnected);
  return modal;
}
