
import { button, esc, icon } from './role-ui.js';
import { resolveOrganModel } from './organ-parts-data.js';
import { mountOrganParts } from './organ-parts-viewer.js';
import { getModelFile, validateModelFile } from './model-uploads.js';
import { check } from '../api.js';

const base = 'https://esm.sh/three@0.180.0';
const source = 'https://raw.githubusercontent.com/MervinR07/open-anatomy-3d/c050aa7b1bc56ceed668199b01ea017341928d7b/packages/open-anatomy-3d/';
const atlasCredit = 'BodyParts3D © DBCLS · Nội tạng nữ: HuBMAP Human Reference Atlas · Cơ thể nữ: MakeHuman (CC0) · Điều chỉnh bởi Open Anatomy 3D';
const layerColors = { skin: '#6796a8', skeleton: '#e5d7be', muscles: '#b5463d', organs: '#c96f5d', vessels: '#b74952', nerves: '#eec671', joints: '#ff9a3c' };
const organColors = { heart: '#aa413b', lung_l: '#bd8176', lung_r: '#bd8176', brain: '#cc8f81',
  liver: '#884038', kidney_l: '#a35649', kidney_r: '#a35649', stomach: '#bc8a6d' };
const organRequests = new WeakMap();

function validVec(value, length) {
  return Array.isArray(value) && value.length === length &&
    value.every((item) => typeof item === 'number' && Number.isFinite(item));
}

function cloneCameraState(state) {
  if (!state || typeof state !== 'object') return null;
  if (!validVec(state.position, 3) || !validVec(state.target, 3)) return null;
  return {
    position: state.position.map(Number),
    target: state.target.map(Number),
    quaternion: validVec(state.quaternion, 4) ? state.quaternion.map(Number) : null,
    zoom: typeof state.zoom === 'number' && Number.isFinite(state.zoom) && state.zoom > 0 ? Number(state.zoom) : 1
  };
}

function captureCameraState(camera, controls) {
  if (!camera || !controls) return null;
  return {
    position: camera.position.toArray().map(Number),
    target: controls.target.toArray().map(Number),
    quaternion: camera.quaternion.toArray().map(Number),
    zoom: Number(camera.zoom) || 1
  };
}

function applyCameraState(camera, controls, render, state) {
  const snapshot = cloneCameraState(state);
  if (!camera || !controls || !snapshot) return false;
  controls.target.fromArray(snapshot.target);
  camera.position.fromArray(snapshot.position);
  controls.update();
  if (snapshot.quaternion) {
    camera.quaternion.fromArray(snapshot.quaternion);
  }
  camera.zoom = snapshot.zoom;
  camera.updateProjectionMatrix();
  render?.();
  return true;
}

let dependencies;
function loadDependencies() {
  if (!dependencies) {
    dependencies = Promise.all([
      import(base), import(base + '/examples/jsm/loaders/GLTFLoader.js'),
      import(base + '/examples/jsm/controls/OrbitControls.js'),
      import(base + '/examples/jsm/libs/meshopt_decoder.module.js')
    ]).catch((error) => {
      dependencies = undefined;
      throw error;
    });
  }
  return dependencies;
}

function disposeModels(root) {
  const materials = new Set();
  const geometries = new Set();
  const textures = new Set();
  const skeletons = new Set();
  root.traverse((part) => {
    if (part.geometry) geometries.add(part.geometry);
    if (part.skeleton) skeletons.add(part.skeleton);
    if (part.material) [part.material].flat().forEach((material) => materials.add(material));
  });
  materials.forEach((material) => {
    Object.values(material).filter((value) => value?.isTexture).forEach((texture) => textures.add(texture));
    material.dispose();
  });
  textures.forEach((texture) => texture.dispose());
  geometries.forEach((geometry) => geometry.dispose());
  skeletons.forEach((skeleton) => skeleton.dispose());
}

async function viewport(stage, url, configure, prepare = () => {}) {
  const [T, { GLTFLoader }, { OrbitControls }, { MeshoptDecoder }] = await loadDependencies();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = typeof url === 'function' ? await url(T, (path) => loader.loadAsync(path)) : await loader.loadAsync(url);
  if (!stage.isConnected) {
    disposeModels(gltf.scene);
    return null;
  }
  const host = document.createElement('div');
  host.className = 'viewer-canvas';
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    disposeModels(gltf.scene);
    throw error;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.domElement.setAttribute('aria-label', 'Mô hình giải phẫu 3D. Dùng các nút bên dưới để xoay và thu phóng.');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, .001, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  // viewer.css supplies display and touch-action. Read the attribute node first
  // so Chromium materializes the CSSOM writes made by the renderer and controls.
  const inlineStyle = renderer.domElement.getAttributeNode('style');
  if (inlineStyle) renderer.domElement.removeAttributeNode(inlineStyle);
  controls.enableDamping = false;
  controls.enablePan = true;
  const light = new T.DirectionalLight('#ffffff', 2.3);
  light.position.set(2, 4, 3);
  const fill = new T.DirectionalLight('#ffffff', 1.1);
  fill.position.set(-3, 2, -2);
  scene.add(gltf.scene, new T.HemisphereLight('#ffffff', '#a58b79', 1.8), light, fill);
  let observer;
  let mutations;
  let frame = 0;
  const lifetime = new AbortController();
  const dispose = () => {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    observer?.disconnect();
    mutations?.disconnect();
    cancelAnimationFrame(frame);
    controls.dispose();
    disposeModels(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    host.remove();
  };
  const render = () => renderer.render(scene, camera);
  try {
    prepare(T, gltf.scene);
    const bounds = new T.Box3();
    if (gltf.uploadedParts) gltf.uploadedParts.forEach((part) => bounds.expandByObject(part.model));
    else bounds.setFromObject(gltf.scene);
    const { target, distance } = configure(T, gltf, bounds);
    controls.target.copy(target);
    camera.position.copy(target);
    camera.position.z += distance;
    controls.minDistance = distance / 12;
    controls.maxDistance = distance * 6;
    controls.update();
    controls.saveState();
    controls.addEventListener('change', render);
    host.append(renderer.domElement);
    stage.append(host);
    const boundsSize = bounds.getSize(new T.Vector3());
    const horizontalRadius = Math.max(boundsSize.x, boundsSize.z) * 0.5;
    const resizeListeners = new Set();
    let customZoomControl = false;
    let adaptiveFitZoom = 1;
    const computeFitZoom = (aspect) => {
      if (!horizontalRadius || !distance || !aspect) return 1;
      const halfVertical = distance * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const halfHorizontal = halfVertical * aspect;
      return Math.min(1, (halfHorizontal * 0.88) / horizontalRadius);
    };
    const size = () => {
      if (!host.clientWidth || !host.clientHeight) return;
      const aspect = host.clientWidth / host.clientHeight;
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      camera.aspect = aspect;
      if (!customZoomControl) {
        const nextFitZoom = computeFitZoom(aspect);
        if (adaptiveFitZoom > 0 && Math.abs(nextFitZoom - adaptiveFitZoom) > 1e-4) {
          camera.zoom = Math.max(0.2, camera.zoom * (nextFitZoom / adaptiveFitZoom));
          adaptiveFitZoom = nextFitZoom;
        }
      }
      camera.updateProjectionMatrix();
      controls.update();
      if (resizeListeners.size) {
        resizeListeners.forEach((listener) => listener({ width: host.clientWidth, height: host.clientHeight, aspect }));
      } else {
        render();
      }
    };
    size();
    observer = new ResizeObserver(size);
    observer.observe(host);
    window.addEventListener('anatomar:layout-change', size, { signal: lifetime.signal });
    window.addEventListener('resize', size, { signal: lifetime.signal });
    mutations = new MutationObserver(() => { if (!host.isConnected) dispose(); });
    const layout = stage.closest('main') || document.body;
    mutations.observe(layout, { childList: true, subtree: true });
    if (layout !== document.body) mutations.observe(document.body, { childList: true });
    renderer.domElement.addEventListener('webglcontextlost', (event) => {
      if (!host.isConnected) return;
      event.preventDefault();
      stage.insertAdjacentHTML('afterbegin', '<p role="status">Đã mất kết nối WebGL. Hãy tải lại trang để mở mô hình.</p>');
    });
    function animate(clip) {
      const mixer = new T.AnimationMixer(gltf.scene);
      const action = mixer.clipAction(clip);
      let last = performance.now();
      const tick = (time) => {
        mixer.update((time - last) / 1000);
        last = time;
        render();
        frame = requestAnimationFrame(tick);
      };
      action.reset().play();
      frame = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(frame);
        action.stop();
        render();
      };
    }
    return {
      T, gltf, scene, host, canvas: renderer.domElement, camera, controls, render, dispose, animate,
      bounds, distance, signal: lifetime.signal, loadModel: (url) => loader.loadAsync(url), disposeModels,
      syncSize: size,
      onResize(listener, { ownsZoom = false } = {}) {
        if (ownsZoom) customZoomControl = true;
        resizeListeners.add(listener);
        return () => resizeListeners.delete(listener);
      },
      getCameraState: () => captureCameraState(camera, controls),
      setCameraState: (state) => {
        const applied = applyCameraState(camera, controls, render, state);
        if (applied) adaptiveFitZoom = computeFitZoom(camera.aspect);
        return applied;
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

function cameraActions(container, viewer, extra = '') {
  container.innerHTML = `
    <button type="button" data-orbit aria-label="Xoay góc"><span class="camera-full">Xoay góc</span><span class="camera-short" aria-hidden="true">Xoay</span></button>
    ${button('Di chuyển', 'data-pan aria-pressed="false"', 'secondary', 'hand')}
    <button type="button" data-out aria-label="Thu nhỏ">${icon('zoom-out')}<span class="camera-full">Thu nhỏ</span></button>
    <button type="button" data-in aria-label="Phóng to">${icon('zoom-in')}<span class="camera-full">Phóng to</span></button>
    ${button('Đặt lại', 'data-reset', 'secondary', 'rotate-ccw')}${extra}`;
  container.querySelector('[data-orbit]').onclick = () => {
    const { T, camera, controls } = viewer;
    camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 5).add(controls.target);
    controls.update();
  };
  const pan = container.querySelector('[data-pan]');
  pan.onclick = () => {
    const { T, controls } = viewer;
    const active = pan.getAttribute('aria-pressed') !== 'true';
    controls.mouseButtons.LEFT = active ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    controls.touches.ONE = active ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    pan.setAttribute('aria-pressed', String(active));
  };
  for (const [attribute, scale] of [['in', .8], ['out', 1.25]]) {
    container.querySelector('[data-' + attribute + ']').onclick = () => {
      const { camera, controls } = viewer;
      const delta = camera.position.clone().sub(controls.target);
      const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, delta.length() * scale));
      camera.position.copy(controls.target).add(delta.setLength(distance));
      controls.update();
    };
  }
  container.querySelector('[data-reset]').onclick = () => {
    viewer.controls.reset();
    viewer.syncSize?.();
  };
}

const atlasLayers = {
  integumentary: 'Hệ da',
  skeletal: 'Hệ xương',
  muscular: 'Hệ cơ',
  nervous: 'Hệ thần kinh',
  endocrine: 'Hệ nội tiết',
  circulatory: 'Hệ tuần hoàn',
  lymphatic: 'Hệ bạch huyết và miễn dịch',
  respiratory: 'Hệ hô hấp',
  digestive: 'Hệ tiêu hóa',
  urinary: 'Hệ tiết niệu',
  reproductive: 'Hệ sinh dục'
};
const legacyAtlasLayers = {
  skin: ['integumentary'],
  skeleton: ['skeletal'],
  joints: ['skeletal'],
  muscles: ['muscular'],
  nerves: ['nervous'],
  vessels: ['circulatory'],
  organs: ['circulatory', 'respiratory', 'digestive', 'urinary', 'endocrine', 'lymphatic', 'reproductive', 'nervous']
};
function normalizeAtlasLayers(layers) {
  const expanded = new Set();
  for (const id of layers) {
    if (Object.hasOwn(atlasLayers, id)) expanded.add(id);
    else if (Object.hasOwn(legacyAtlasLayers, id)) legacyAtlasLayers[id].forEach((mapped) => expanded.add(mapped));
  }
  return Object.keys(atlasLayers).filter((layer) => expanded.has(layer));
}
function atlasPartLayer(part) {
  if (!part) return '';
  if (part.system === 'skin') return 'integumentary';
  if (part.system === 'skeleton' || part.system === 'joints') return 'skeletal';
  if (part.system === 'muscles') return 'muscular';
  if (part.system === 'nerves') return 'nervous';
  if (part.system === 'vessels') return 'circulatory';
  return ({
    Cardiovascular: 'circulatory',
    Respiratory: 'respiratory',
    Digestive: 'digestive',
    'Oral / ENT': 'digestive',
    Endocrine: 'endocrine',
    'Renal / Urinary': 'urinary',
    Neurological: 'nervous',
    'Eye / Sensory': 'nervous',
    'Immune / Lymphatic': 'lymphatic',
    Reproductive: 'reproductive'
  })[part.category] || 'digestive';
}
const atlasCategories = {
  Cardiovascular: 'Tuần hoàn', Respiratory: 'Hô hấp', Digestive: 'Tiêu hóa',
  Endocrine: 'Nội tiết', 'Renal / Urinary': 'Tiết niệu', Musculoskeletal: 'Cơ xương khớp',
  Neurological: 'Thần kinh', 'Eye / Sensory': 'Mắt và giác quan', Reproductive: 'Sinh dục',
  'Oral / ENT': 'Miệng, tai mũi họng', 'Immune / Lymphatic': 'Miễn dịch và bạch huyết', Skin: 'Da'
};
let catalogRequest;

function atlasCatalog() {
  if (!catalogRequest) {
    catalogRequest = fetch(new URL('../../assets/data/open-anatomy-catalog.json', import.meta.url))
      .then((response) => {
        if (!response.ok) throw new Error('Không tải được danh mục mô hình.');
        return response.json();
      }).catch((error) => {
        catalogRequest = undefined;
        throw error;
      });
  }
  return catalogRequest;
}

function atlasSettings() {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem('anatomar.atlas.v1') || 'null');
  } catch {
    saved = null;
  }
  return {
    sex: saved?.sex === 'female' ? 'female' : 'male',
    layers: Array.isArray(saved?.layers)
      ? normalizeAtlasLayers(saved.layers)
      : ['skeletal', 'circulatory', 'respiratory', 'digestive'],
    cameras: saved?.cameras || {}
  };
}

const tooltipPositions = new WeakMap();

function placeTooltip(tooltip, part, x, y, rect) {
  tooltip.hidden = !part;
  if (!part) return;
  tooltip.textContent = part.labelVi;
  const width = tooltip.offsetWidth;
  const height = tooltip.offsetHeight;
  const left = Math.max(4, x + width + 12 < rect.width ? x + 12 : x - width - 12);
  const top = Math.max(4, y - height - 10);
  const transform = `translate(${left}px, ${top}px)`;
  const position = tooltipPositions.get(tooltip);
  if (position) {
    position.setKeyframes({ transform });
  } else {
    const animation = tooltip.animate({ transform }, { duration: 0, fill: 'forwards' });
    tooltipPositions.set(tooltip, animation.effect);
  }
}

export function mountAtlas(root, errorMessage = 'Không tải được Atlas 3D. Bạn có thể mở Sơ đồ SVG.', options = {}) {
  root.innerHTML = `
    <section class="viewer atlas-viewer" aria-label="Mô hình 3D toàn thân">
      <div class="viewer-heading">
        <h2 class="atlas-title">Cơ thể 3D</h2>
        <div class="viewer-model" role="group" aria-label="Mẫu cơ thể">
          ${button('Nam', 'data-model="male"')}
          ${button('Nữ', 'data-model="female"')}
        </div>
        ${button('Lớp hiển thị', 'data-atlas-open-layers aria-haspopup="dialog" disabled', 'secondary', 'layers')}
      </div>
      <div class="atlas-scene">
        <fieldset class="atlas-layer-panel" data-atlas-layers aria-label="Lớp hiển thị" disabled>
          <h3>Lớp hiển thị</h3>
        </fieldset>
        <div class="viewer-stage" data-atlas-stage></div>
      </div>
      <div class="viewer-controls" data-atlas-controls></div>
    </section>
    <section class="atlas-details" aria-label="Thông tin cấu trúc">
      <h3 class="with-icon">${icon('info')}Thông tin cấu trúc</h3>
      <div class="atlas-selection">
        <div class="with-icon">${icon('mouse-pointer-2')}<p data-atlas-selection role="status">Chọn một bộ phận trên mô hình.</p></div>
        ${button('Bỏ chọn', 'data-atlas-clear hidden', 'secondary', 'x')}
      </div>
      <div class="atlas-overview" data-atlas-overview hidden>
        <div class="atlas-hidden-layer" data-atlas-hidden-layer hidden>
          <p class="with-icon">${icon('eye-off')}Cấu trúc nằm trong lớp đang ẩn.</p>
          ${button('Hiện lớp', 'data-atlas-show-layer', 'secondary', 'eye')}
        </div>
        <dl aria-label="Tổng quan bộ phận">
          <div><dt>Vị trí</dt><dd data-atlas-position></dd></div>
          <div><dt>Vai trò chính</dt><dd data-atlas-role></dd></div>
        </dl>
        <a data-atlas-overview-source target="_blank" rel="noopener noreferrer" hidden>Nguồn tổng quan ↗</a>
      </div>
    </section>
    <p class="atlas-hint">Kéo để xoay. Chụm hoặc giữ Ctrl/⌘ khi cuộn để thu phóng.</p>
    <p class="media-credit" data-atlas-credit hidden></p>
    <dialog class="atlas-layer-dialog" data-atlas-layer-dialog aria-label="Lớp hiển thị">
      <div class="atlas-layer-body" data-atlas-layer-body>
        <h2>Lớp hiển thị</h2>
        <p>Chọn lớp muốn hiển thị trên mô hình.</p>
        <div data-atlas-layer-options></div>
        <div class="atlas-dialog-actions">
          ${button('Áp dụng', 'data-atlas-apply-layers', 'primary', 'check')}
          ${button('Đóng', 'data-atlas-close-layers', 'secondary', 'x')}
        </div>
      </div>
    </dialog>`;
  const stage = root.querySelector('[data-atlas-stage]');
  const actions = root.querySelector('[data-atlas-controls]');
  const layerPanel = root.querySelector('[data-atlas-layers]');
  const openLayers = root.querySelector('[data-atlas-open-layers]');
  const layerDialog = root.querySelector('[data-atlas-layer-dialog]');
  const layerOptions = layerDialog?.querySelector('[data-atlas-layer-options]') || null;
  const closeLayersBtn = layerDialog?.querySelector('[data-atlas-close-layers]') || null;
  const applyLayersBtn = layerDialog?.querySelector('[data-atlas-apply-layers]') || null;
  const selection = root.querySelector('[data-atlas-selection]');
  const clear = root.querySelector('[data-atlas-clear]');
  const overview = root.querySelector('[data-atlas-overview]');
  const position = overview.querySelector('[data-atlas-position]');
  const role = overview.querySelector('[data-atlas-role]');
  const overviewSource = overview.querySelector('[data-atlas-overview-source]');
  const hiddenLayer = overview.querySelector('[data-atlas-hidden-layer]');
  const showLayer = hiddenLayer.querySelector('[data-atlas-show-layer]');
  const settings = atlasSettings();
  const store = () => {
    try {
      sessionStorage.setItem('anatomar.atlas.v1', JSON.stringify(settings));
    } catch {
      // The viewer remains usable when the browser disables session storage.
    }
  };
  const attribution = root.querySelector('[data-atlas-credit]');
  const highlightColor = getComputedStyle(root).getPropertyValue('--atlas-selection').trim();
  const layerChecks = Object.entries(atlasLayers).map(([key, label]) =>
    '<label class="check"><input type="checkbox" name="layer" value="' + key + '"> ' +
    esc(label) + '</label>').join('');
  if (layerPanel) layerPanel.insertAdjacentHTML('beforeend', layerChecks);
  if (layerOptions) layerOptions.innerHTML = layerChecks;

  function syncLayerChecks(container) {
    if (!container) return;
    for (const input of container.querySelectorAll('input')) {
      input.checked = settings.layers.includes(input.value);
    }
  }
  syncLayerChecks(layerPanel);

  let viewer;
  let surfaces = [];
  let selected;
  let hovered;
  let requested = 0;
  let hideHover = () => {};
  let pendingCamera = cloneCameraState(options.initialCamera);

  function appearance() {
    const highlight = hovered || selected;
    for (const mesh of surfaces) {
      const { part, color } = mesh.userData;
      const layer = atlasPartLayer(part);
      mesh.visible = settings.layers.includes(layer);
      if (!mesh.visible) continue;
      const active = part.key === highlight?.key;
      const isTransparent = layer === 'integumentary' && settings.layers.length > 1;
      mesh.material.color.set(active ? highlightColor : color);
      if (mesh.material.transparent !== isTransparent) {
        mesh.material.transparent = isTransparent;
        mesh.material.needsUpdate = true;
      }
      mesh.material.opacity = isTransparent ? .18 : 1;
      mesh.material.depthWrite = !isTransparent;
    }
    viewer?.render();
  }

  function selectPart(part) {
    selected = part;
    const layer = atlasPartLayer(part);
    if (selection) {
      if (part) selection.textContent = part.labelVi + ' · ' + (atlasLayers[layer] || atlasCategories[part.category]);
      else selection.textContent = settings.layers.length ? 'Chọn một bộ phận trên mô hình.' : 'Bật một lớp để xem mô hình.';
    }
    if (clear) clear.hidden = !part;
    const info = part?.overview;
    if (overview) overview.hidden = !info;
    if (hiddenLayer) hiddenLayer.hidden = !part || settings.layers.includes(layer);
    if (position) position.textContent = info?.position || '';
    if (role) role.textContent = info?.role || '';
    if (overviewSource) {
      overviewSource.hidden = !info?.source;
      if (info?.source) overviewSource.href = info.source;
      else overviewSource.removeAttribute('href');
    }
    appearance();
    options.onSelect?.(part, Boolean(part && settings.layers.includes(layer)));
  }

  if (clear) {
    clear.onclick = () => {
      hideHover();
      selectPart(undefined);
      viewer?.canvas.focus();
    };
  }
  function setLayers(layers) {
    settings.layers = layers;
    store();
    syncLayerChecks(layerPanel);
    hideHover();
    selectPart(selected);
  }

  const checkedLayers = (container) => container ? Array.from(container.querySelectorAll('input:checked'), (input) => input.value) : [];
  if (layerPanel) layerPanel.onchange = () => setLayers(checkedLayers(layerPanel));
  if (openLayers && layerDialog) {
    openLayers.onclick = () => {
      syncLayerChecks(layerOptions);
      layerDialog.showModal();
    };
  }
  if (closeLayersBtn && layerDialog) {
    closeLayersBtn.onclick = () => layerDialog.close();
  }
  if (applyLayersBtn && layerDialog) {
    applyLayersBtn.onclick = () => {
      setLayers(checkedLayers(layerOptions));
      layerDialog.close();
    };
  }
  if (showLayer) {
    showLayer.onclick = () => {
      if (!selected) return;
      setLayers(normalizeAtlasLayers([...settings.layers, atlasPartLayer(selected)]));
      viewer?.canvas.focus();
    };
  }

  async function load(sex) {
    const request = ++requested;
    hideHover();
    viewer?.dispose();
    viewer = null;
    surfaces = [];
    options.onSelect?.(undefined, false);
    if (layerPanel) layerPanel.disabled = true;
    if (openLayers) openLayers.disabled = true;
    if (clear) clear.disabled = true;
    overview.hidden = true;
    if (selected) selection.textContent = 'Đang chuyển mẫu cơ thể…';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = 'Đang tải mô hình…';
    stage.replaceChildren(status);
    actions.replaceChildren();
    root.querySelectorAll('[data-model]').forEach((control) => {
      control.setAttribute('aria-pressed', String(control.dataset.model === sex));
    });
    settings.sex = sex;
    store();
    try {
      const catalog = await (options.loadCatalog || atlasCatalog)();
      if (request !== requested || !stage.isConnected) return;
      attribution.innerHTML = esc(atlasCredit) + ' · ' +
        '<a href="' + esc(catalog.attribution) + '" target="_blank" rel="noopener noreferrer">Nguồn và giấy phép CC BY 4.0</a>';
      attribution.hidden = false;
      const bodyParts = catalog.structures.filter((part) => !part.sex || part.sex === sex).map((part) => {
        const side = part.key.match(/_([lr])$/)?.[1];
        const info = catalog.overviews?.[part.key.replace(/_[lr]$/, '')];
        return info ? { ...part, overview: {
          position: info.position.replace('{side}', side === 'l' ? 'trái' : 'phải'),
          role: info.role,
          source: catalog.overviewSources?.[info.source]
        } } : part;
      });
      const byKey = new Map(bodyParts.map((part) => [part.key, part]));
      const loadedSurfaces = [];
      const file = options.loadModelUrl
        ? await options.loadModelUrl(sex)
        : source + 'models/anatomy-' + sex + '.glb';
      if (request !== requested || !stage.isConnected) return;
      const result = await viewport(stage, file,
        (T) => ({ target: new T.Vector3(0, .91, 0), distance: 3.55 }), (T, model) => {
          function register(mesh, part) {
            const color = organColors[part.key] || (part.system === 'organs' ? part.color : layerColors[part.system]);
            mesh.userData.part = part;
            mesh.userData.color = color;
            mesh.visible = settings.layers.includes(atlasPartLayer(part));
            mesh.material = new T.MeshStandardMaterial({ color, roughness: .7 });
            loadedSurfaces.push(mesh);
          }
          model.traverse((mesh) => {
            const part = byKey.get(mesh.userData.name || mesh.name);
            if (mesh.isMesh && part) register(mesh, part);
          });
          const jointGeometry = new T.SphereGeometry(.015, 12, 8);
          for (const part of bodyParts.filter((entry) => entry.system === 'joints')) {
            const anchor = sex === 'female' ? part.anchorFemale : part.anchor;
            if (!anchor) continue;
            const joint = new T.Mesh(jointGeometry);
            joint.name = part.key;
            joint.position.fromArray(anchor);
            register(joint, part);
            model.add(joint);
          }
        });
      if (request !== requested || !result) {
        result?.dispose();
        return;
      }

      viewer = result;
      surfaces = loadedSurfaces;
      status.remove();
      if (layerPanel) layerPanel.disabled = false;
      if (openLayers) openLayers.disabled = false;
      if (clear) clear.disabled = false;
      const { T, camera, controls, canvas, host } = viewer;
      const saved = pendingCamera || settings.cameras[sex];
      if (pendingCamera) {
        viewer.setCameraState(pendingCamera);
        settings.cameras[sex] = { position: camera.position.toArray(), target: controls.target.toArray() };
        store();
        pendingCamera = null;
      } else if (saved) {
        camera.position.fromArray(saved.position);
        controls.target.fromArray(saved.target);
        controls.update();
      }
      controls.addEventListener('change', () => {
        settings.cameras[sex] = { position: camera.position.toArray(), target: controls.target.toArray() };
        store();
        hideHover();
      });
      cameraActions(actions, viewer);
      selectPart(selected && surfaces.some((mesh) => mesh.userData.part.key === selected.key) ? byKey.get(selected.key) : undefined);

      const tooltip = document.createElement('div');
      tooltip.className = 'atlas-tooltip';
      tooltip.hidden = true;
      tooltip.setAttribute('aria-hidden', 'true');
      const reticle = document.createElement('span');
      reticle.className = 'atlas-reticle';
      reticle.setAttribute('aria-hidden', 'true');
      host.append(tooltip, reticle);
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', 'Mô hình cơ thể. Dùng phím mũi tên để dịch và Enter để chọn ở tâm.');
      controls.listenToKeyEvents(canvas);
      canvas.addEventListener('wheel', (event) => {
        if (!event.ctrlKey && !event.metaKey) event.stopImmediatePropagation();
      }, { capture: true, passive: true });

      const raycaster = new T.Raycaster();
      const pointer = new T.Vector2();
      const pressed = new Set();
      let press;
      let lastHover = -Infinity;

      function pick(x, y, rect) {
        if (!rect.width || !rect.height || x < 0 || y < 0 || x > rect.width || y > rect.height) return;
        pointer.set(x / rect.width * 2 - 1, 1 - y / rect.height * 2);
        raycaster.setFromCamera(pointer, camera);
        const candidates = surfaces.filter((mesh) => mesh.visible);
        const hits = raycaster.intersectObjects(candidates, false);
        // Prefer solid structures seen through the translucent skin outline.
        const hit = hits.find(({ object }) => !object.material.transparent) || hits[0];
        return hit?.object.userData.part;
      }

      hideHover = () => {
        tooltip.hidden = true;
        if (!hovered) return;
        hovered = undefined;
        appearance();
      };
      canvas.addEventListener('pointermove', (event) => {
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press = undefined;
        if (event.pointerType !== 'mouse' || event.buttons || event.timeStamp - lastHover < 25) return;
        lastHover = event.timeStamp;
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const part = pick(x, y, rect);
        if (part !== hovered) {
          hovered = part;
          appearance();
        }
        placeTooltip(tooltip, part, x, y, rect);
      });
      canvas.addEventListener('pointerleave', () => hideHover());
      canvas.addEventListener('pointerdown', (event) => {
        hideHover();
        pressed.add(event.pointerId);
        press = event.button === 0 && pressed.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
      });
      canvas.addEventListener('pointercancel', (event) => {
        pressed.delete(event.pointerId);
        press = undefined;
      });
      canvas.addEventListener('pointerup', (event) => {
        pressed.delete(event.pointerId);
        const click = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 5;
        press = undefined;
        if (!click) return;
        const rect = canvas.getBoundingClientRect();
        const part = pick(event.clientX - rect.left, event.clientY - rect.top, rect);
        if (part) selectPart(part);
      });
      canvas.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          hideHover();
          selectPart(undefined);
        }
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const part = pick(rect.width / 2, rect.height / 2, rect);
        if (part) selectPart(part);
      });
    } catch {
      if (request !== requested || !stage.isConnected) return;
      selection.textContent = 'Mô hình chưa sẵn sàng.';
      status.textContent = errorMessage;
      actions.innerHTML = button('Thử tải lại', 'data-retry-atlas', 'selected');
      actions.querySelector('[data-retry-atlas]').onclick = () => load(sex);
    }
  }

  root.querySelectorAll('[data-model]').forEach((control) => {
    control.onclick = () => { if (settings.sex !== control.dataset.model) load(control.dataset.model); };
  });
  load(settings.sex);

  return {
    isReady: () => Boolean(viewer && surfaces.length),
    getVisibleParts() {
      const seen = new Map();
      const nonSkinVisible = surfaces.some((mesh) => mesh.visible && mesh.userData.part?.system !== 'skin');
      for (const mesh of surfaces) {
        if (!mesh.visible) continue;
        const part = mesh.userData.part;
        if (!part?.key) continue;
        if (nonSkinVisible && part.system === 'skin') continue;
        if (!seen.has(part.key)) seen.set(part.key, part);
      }
      return [...seen.values()];
    },
    selectPartByKey(key) {
      if (!key) {
        hideHover();
        selectPart(undefined);
        return false;
      }
      const match = surfaces.find((mesh) => mesh.visible && mesh.userData.part?.key === key)?.userData.part;
      if (!match) return false;
      hideHover();
      selectPart(match);
      return true;
    },
    getState() {
      return {
        sex: settings.sex,
        layers: [...settings.layers],
        camera: viewer?.getCameraState() || null
      };
    },
    applyState(state) {
      if (!state || typeof state !== 'object') return false;
      if (Array.isArray(state.layers)) {
        setLayers(normalizeAtlasLayers(state.layers));
      }
      const nextCamera = cloneCameraState(state.camera);
      const targetSex = state.sex === 'female' ? 'female' : 'male';
      if (targetSex !== settings.sex) {
        pendingCamera = nextCamera;
        load(targetSex);
        return true;
      }
      if (nextCamera) {
        if (viewer) {
          viewer.setCameraState(nextCamera);
          settings.cameras[settings.sex] = {
            position: viewer.camera.position.toArray(),
            target: viewer.controls.target.toArray()
          };
          store();
        } else {
          pendingCamera = nextCamera;
        }
      }
      return true;
    }
  };
}

async function loadUploadedFile(entry, loadModel) {
  if (entry.loadUrl) return loadModel(await entry.loadUrl());
  const file = entry.file || await getModelFile(entry.upload.id);
  check(file, 404, 'Tệp GLB không còn trong trình duyệt này. Bạn vẫn có thể đọc phần mô tả.');
  if (entry.file) await validateModelFile(file);
  const url = URL.createObjectURL(file);
  try {
    return await loadModel(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadUploadedParts(T, loadModel, files) {
  const group = new T.Group();
  const parts = [];
  try {
    for (const file of files) {
      const gltf = await loadUploadedFile(file, loadModel);
      gltf.scene.visible = false;
      group.add(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const mapped = new Map(file.meshes.map(({ nodeIndex, name, sourceName }) => {
        const model = new T.Group();
        group.add(model);
        return [nodeIndex, { id: file.id + ':' + nodeIndex, labelVi: name || sourceName, model, meshes: [] }];
      }));
      const geometry = [];
      gltf.scene.traverse((object) => { if (object.isMesh) geometry.push(object); });
      for (const mesh of geometry.reverse()) {
        let node = mesh;
        while (node && gltf.parser.associations.get(node)?.nodes === undefined) node = node.parent;
        const part = mapped.get(gltf.parser.associations.get(node)?.nodes);
        if (!part) continue;
        mesh.matrix.copy(mesh.matrixWorld);
        mesh.matrixAutoUpdate = false;
        part.model.add(mesh);
        part.meshes.push(mesh);
      }
      check([...mapped.values()].every((part) => part.meshes.length), 422, 'Một số mesh trong GLB không tải được.');
      parts.push(...mapped.values());
    }
    return { scene: group, animations: [], uploadedParts: parts };
  } catch (error) {
    disposeModels(group);
    throw error;
  }
}

function clearOrganPartControls(controls) {
  controls.replaceChildren();
  const extra = controls.nextElementSibling;
  if (!extra?.matches('.organ-parts-controls')) return;
  if (extra.nextElementSibling?.querySelector('[data-organ-part-overview]')) {
    extra.nextElementSibling.remove();
  }
  extra.remove();
}

export async function mountOrganModel(root, entry, options = {}) {
  const shouldMount = () => typeof options.isCurrent !== 'function' || options.isCurrent();
  if (!root || !entry || !shouldMount()) return;
  const stage = root.querySelector('[data-organ-stage]');
  const controls = root.querySelector('[data-organ-controls]');
  if (!stage || !controls) return;
  const request = Symbol();
  organRequests.set(stage, request);
  const isCurrent = () => stage.isConnected && organRequests.get(stage) === request && shouldMount();
  const active = document.activeElement;
  const restoreFocus = stage.contains(active) && active.matches('[data-retry-organ], [data-load-organ-status]');
  stage.innerHTML = '<p role="status" tabindex="-1" data-load-organ-status>Đang tải mô hình 3D…</p>';
  const loading = stage.firstElementChild;
  if (restoreFocus) loading.focus();
  clearOrganPartControls(controls);
  let viewer;
  try {
    const url = options.resolveUrl ? await options.resolveUrl() : entry.url;
    if (!isCurrent()) return;
    const hasWhole = Boolean(entry.file || entry.upload?.id || entry.loadUrl);
    const uploadedParts = entry.partFiles?.length ? {
      name: entry.title || 'Cơ quan', label: 'Bộ phận',
      source: entry.sourceUrl,
      parts: entry.partFiles.flatMap((file) => file.meshes.map((mesh) =>
        [file.id + ':' + mesh.nodeIndex, mesh.name || mesh.sourceName, null, mesh.modelLocation, mesh.modelFunction, entry.sourceUrl, mesh.structureId])),
      load: (T, loadModel) => loadUploadedParts(T, loadModel, entry.partFiles)
    } : undefined;
    const bundled = !hasWhole && !uploadedParts && url ? resolveOrganModel(url, entry.assetId) : null;
    const modelParts = uploadedParts || (entry.meshName ? undefined : bundled?.parts);
    const load = hasWhole ? (_T, loadModel) => loadUploadedFile(entry, loadModel) : uploadedParts?.load || bundled?.url;
    if (!load) throw new Error('Thiếu đường dẫn mô hình.');
    viewer = await viewport(stage, load, (T, gltf, fit) => {
      if (!isCurrent()) throw new Error('Stale visitor model request');
      if (entry.meshName) {
        const selected = gltf.scene.getObjectByName(entry.meshName);
        if (!selected) throw new Error('Mesh missing');
        const members = new Set();
        selected.traverse((part) => members.add(part.id));
        gltf.scene.traverse((mesh) => { if (mesh.isMesh) mesh.visible = members.has(mesh.id); });
        fit = new T.Box3().setFromObject(selected);
      }
      if (fit.isEmpty()) throw new Error('Model has no geometry');
      const size = fit.getSize(new T.Vector3());
      const target = fit.getCenter(new T.Vector3());
      const dimensions = [...size.toArray(), ...target.toArray()];
      const maximum = Math.max(size.x, size.y, size.z);
      if (!dimensions.every(Number.isFinite) || maximum <= 0) throw new Error('Invalid model bounds');
      return { target, distance: maximum * 2.7 };
    }, (T, model) => {
      if (!url?.startsWith(source)) return;
      model.traverse((mesh) => {
        if (mesh.isMesh && organColors[mesh.name]) {
          mesh.material = new T.MeshStandardMaterial({ color: organColors[mesh.name], roughness: .7 });
        }
      });
    });
    if (!viewer) return;
    if (!isCurrent()) {
      viewer.dispose();
      return;
    }
    const focusControls = document.activeElement === loading;
    loading.remove();
    if (bundled?.staticPreview) viewer.gltf.animations = [];
    const clips = Array.isArray(viewer.gltf.animations)
      ? viewer.gltf.animations.filter((clip) => clip && Array.isArray(clip.tracks)) : [];
    viewer.gltf.animations = clips;
    cameraActions(controls, viewer);
    if (focusControls) controls.querySelector('button')?.focus();
    if (modelParts) {
      return mountOrganParts(viewer, stage, controls, modelParts, placeTooltip, options);
    }
    if (options.initialCamera) {
      viewer.setCameraState(options.initialCamera);
    }
    if (clips.length) {
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      let stop;
      const syncPlayback = () => {
        const active = !preference.matches && !document.body.classList.contains('reduce-motion') && !document.hidden;
        if (active && !stop) stop = viewer.animate(clips[0]);
        if (!active && stop) {
          stop();
          stop = undefined;
        }
      };
      document.addEventListener('visibilitychange', syncPlayback, { signal: viewer.signal });
      preference.addEventListener('change', syncPlayback, { signal: viewer.signal });
      syncPlayback();
    }
    return {
      getState: () => ({ spread: 0, camera: viewer.getCameraState() }),
      applyState: (state) => {
        if (state?.camera) return viewer.setCameraState(state.camera);
        return false;
      }
    };
  } catch (error) {
    viewer?.dispose();
    if (!isCurrent()) return;
    const focusRetry = document.activeElement === loading;
    clearOrganPartControls(controls);
    const message = error.status ? error.message : 'Không tải được mô hình 3D. Bạn vẫn có thể đọc phần mô tả hoặc lý thuyết.';
    stage.innerHTML = '<div><p role="status">' + esc(message) + '</p>' +
      button('Thử tải lại', 'data-retry-organ') + '</div>';
    const retry = stage.querySelector('[data-retry-organ]');
    retry.onclick = () => mountOrganModel(root, entry, options);
    if (focusRetry) retry.focus();
    options.onError?.(error);
  }
}

export async function mountAssetPreview(stage, url, meshName = '', controls = null) {
  stage.innerHTML = '<p role="status">Đang tải mô hình 3D…</p>';
  try {
    const viewer = await viewport(stage, url, (T, gltf, bounds) => {
      let fit = bounds;
      if (meshName) {
        const selected = gltf.scene.getObjectByName(meshName);
        if (!selected) throw new Error('Mesh missing');
        const members = new Set();
        selected.traverse((part) => members.add(part.id));
        gltf.scene.traverse((mesh) => { if (mesh.isMesh) mesh.visible = members.has(mesh.id); });
        fit = new T.Box3().setFromObject(selected);
      }
      const size = fit.getSize(new T.Vector3());
      return { target: fit.getCenter(new T.Vector3()), distance: Math.max(size.x, size.y, size.z) * 2.7 || 1 };
    });
    if (!viewer) return;
    stage.querySelector('[role="status"]')?.remove();
    if (controls) {
      controls.className = 'viewer-controls admin-preview-controls';
      cameraActions(controls, viewer);
    }
  } catch {
    stage.innerHTML = '<p role="status">Không tải được bản xem trước 3D. Có thể mở tệp GLB bên dưới để kiểm tra.</p>';
    controls?.replaceChildren();
  }
}
