import { check } from '../api.js';

export const modelUploadLimitMb = 100;
const storeName = 'models';

export async function validateModelFile(file) {
  check(/\.glb$/i.test(file.name), 422, 'Chọn tệp có đuôi .glb.');
  check(file.size <= modelUploadLimitMb * 1024 ** 2, 422, 'Tệp GLB vượt quá ' + modelUploadLimitMb + ' MB.');
  const invalid = 'Tệp GLB 2.0 không hợp lệ. Hãy xuất lại mô hình.';
  check(file.size >= 20, 422, invalid);
  const header = new DataView(await file.slice(0, 20).arrayBuffer());
  const jsonSize = header.getUint32(12, true);
  check(header.getUint32(0, true) === 0x46546c67 && header.getUint32(4, true) === 2 &&
    header.getUint32(8, true) === file.size && header.getUint32(16, true) === 0x4e4f534a &&
    jsonSize > 0 && jsonSize % 4 === 0 && jsonSize <= file.size - 20, 422, invalid);
  let model;
  try {
    model = JSON.parse(await file.slice(20, 20 + jsonSize).text());
  } catch {
    check(false, 422, invalid);
  }
  check(model?.asset?.version === '2.0' && Array.isArray(model.scenes) &&
    model.scenes[model.scene ?? 0] && Array.isArray(model.meshes) && model.meshes.length, 422, invalid);
  for (const resources of [model.buffers ?? [], model.images ?? []]) {
    check(Array.isArray(resources) && resources.every((resource) => resource && (resource.uri === undefined ||
      typeof resource.uri === 'string' && resource.uri.startsWith('data:'))),
    422, 'Hãy xuất GLB có ảnh và dữ liệu nhúng trong tệp.');
  }
  const required = model.extensionsRequired ?? [];
  check(Array.isArray(required), 422, invalid);
  check(!required.some((name) => ['KHR_draco_mesh_compression', 'KHR_texture_basisu'].includes(name)), 422,
    'Hãy xuất lại GLB với hình học thường và ảnh PNG hoặc JPEG.');
  return model;
}

export function modelMeshNodes(model) {
  const nodes = model.nodes || [];
  const sceneNodes = model.scenes[model.scene ?? 0].nodes;
  check(Array.isArray(nodes) && Array.isArray(sceneNodes), 422, 'Cảnh mặc định của tệp GLB không hợp lệ.');
  const pending = [...sceneNodes];
  const visited = new Set();
  const meshes = [];
  while (pending.length) {
    const index = pending.pop();
    const node = nodes[index];
    if (!node || visited.has(index)) continue;
    visited.add(index);
    const primitives = model.meshes[node.mesh]?.primitives;
    if (Array.isArray(primitives) && primitives.some((primitive) => [4, 5, 6].includes(primitive?.mode ?? 4))) {
      meshes.push({ nodeIndex: index, sourceName: node.name || model.meshes[node.mesh].name || 'Mesh ' + (index + 1) });
    }
    if (Array.isArray(node.children)) pending.push(...node.children);
  }
  check(meshes.length, 422, 'Tệp GLB cần có ít nhất một mesh bề mặt trong cảnh mặc định.');
  return meshes.sort((a, b) => a.nodeIndex - b.nodeIndex);
}

function openStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('anatomar-model-uploads', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function useStore(mode, operation) {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const result = operation(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(result?.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function storeModelFiles(files) {
  const uploads = new Map();
  for (const file of new Set(files)) {
    const model = await validateModelFile(file);
    uploads.set(file, { id: crypto.randomUUID(), name: file.name, nodes: modelMeshNodes(model) });
  }
  if (!uploads.size) return uploads;
  try {
    await useStore('readwrite', (store) => {
      for (const [file, { id }] of uploads) store.add(file, id);
    });
  } catch {
    check(false, 507, 'Không lưu được tệp GLB trong trình duyệt. Kiểm tra dung lượng lưu trữ hoặc chọn tệp nhỏ hơn.');
  }
  return uploads;
}

export function getModelFile(id) {
  return useStore('readonly', (store) => store.get(id));
}

export async function removeModelFiles(ids) {
  if (!ids.length) return;
  await useStore('readwrite', (store) => ids.forEach((id) => store.delete(id))).catch(() => {});
}
