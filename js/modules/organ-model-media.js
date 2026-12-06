import { button, esc } from './role-ui.js';

export const isModelResource = ({ kind, url }) =>
  kind === 'model' || kind === 'animation' && /\.glb(?:[?#]|$)/i.test(url);

export function modelViewer(attributes) {
  return '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage><p>Chọn tải để xem mô hình.</p></div>' +
    '<div class="viewer-controls" data-organ-controls>' + button('Tải mô hình 3D', attributes, 'selected') + '</div></div>';
}

function modelFacts({ modelLocation, modelFunction }) {
  const facts = [['Vị trí', modelLocation], ['Chức năng', modelFunction]].filter(([, value]) => value);
  return facts.length ? '<dl class="facts">' + facts.map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd class="body-copy">' + esc(value) + '</dd></div>').join('') + '</dl>' : '';
}

export function modelOverview(entry) {
  if (!entry.partFiles) return modelFacts(entry);
  const meshes = entry.partFiles.flatMap((part) => part.meshes);
  return meshes.length ? '<details class="document-attachment"><summary>Đọc mô tả các bộ phận</summary>' +
    meshes.map((mesh) => '<section class="preview-item"><h3>' + esc(mesh.name || mesh.sourceName) +
      '</h3>' + (modelFacts(mesh) || '<p>Chưa có mô tả.</p>') + '</section>').join('') + '</details>' : '';
}
