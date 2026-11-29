
import { button, esc, feedback } from './role-ui.js';

const base = 'https://esm.sh/three@0.180.0';
const source = 'https://raw.githubusercontent.com/MervinR07/open-anatomy-3d/c050aa7b1bc56ceed668199b01ea017341928d7b/packages/open-anatomy-3d/';
const atlasCredit = 'BodyParts3D © DBCLS · Nội tạng nữ: HuBMAP Human Reference Atlas · Cơ thể nữ: MakeHuman (CC0) · Điều chỉnh bởi Open Anatomy 3D';
const organByMesh = {
  heart: 'organ.heart', lung_l: 'organ.lung-left', lung_r: 'organ.lung-right',
  brain: 'organ.brain', brainstem: 'structure.brainstem', liver: 'organ.liver',
  stomach: 'organ.stomach', kidney_l: 'organ.kidney-left', kidney_r: 'organ.kidney-right', aorta: 'vessel.aorta'
};
const atlasLayers = [
  ['skin', 'Da'], ['muscles', 'Cơ vân và gân'], ['skeleton', 'Xương và sụn'], ['joints', 'Khớp'],
  ['organs', 'Nội tạng'], ['vessels', 'Mạch máu'], ['nerves', 'Cấu trúc thần kinh']
];
const layerColors = { skin: '#6796a8', skeleton: '#e5d7be', muscles: '#b5463d', organs: '#c96f5d', vessels: '#b74952', nerves: '#eec671', joints: '#ff9a3c' };
const organColors = { heart: '#aa413b', lung_l: '#bd8176', lung_r: '#bd8176', brain: '#cc8f81',
  liver: '#884038', kidney_l: '#a35649', kidney_r: '#a35649', stomach: '#bc8a6d' };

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

async function viewport(stage, url, configure, prepare = () => {}) {
  const [T, { GLTFLoader }, { OrbitControls }, { MeshoptDecoder }] = await loadDependencies();
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  if (!stage.isConnected) return null;
  const host = document.createElement('div');
  host.className = 'viewer-canvas';
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.domElement.setAttribute('aria-label', 'Mô hình giải phẫu 3D. Dùng các nút bên dưới để xoay và thu phóng.');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, .001, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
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
  const materials = new Set();
  const geometries = new Set();
  const dispose = () => {
    observer?.disconnect();
    mutations?.disconnect();
    cancelAnimationFrame(frame);
    controls.dispose();
    scene.traverse((part) => {
      if (part.geometry) geometries.add(part.geometry);
      if (part.material) (Array.isArray(part.material) ? part.material : [part.material]).forEach((material) => materials.add(material));
    });
    const textures = new Set();
    materials.forEach((material) => {
      Object.values(material).filter((value) => value?.isTexture).forEach((texture) => textures.add(texture));
      material.dispose();
    });
    geometries.forEach((entry) => entry.dispose());
    textures.forEach((entry) => entry.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    host.remove();
  };
  const render = () => renderer.render(scene, camera);
  try {
    prepare(T, gltf.scene);
    const bounds = new T.Box3().setFromObject(gltf.scene);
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
    const size = () => {
      if (!host.clientWidth || !host.clientHeight) return;
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
      render();
    };
    size();
    observer = new ResizeObserver(size);
    observer.observe(host);
    mutations = new MutationObserver(() => { if (!stage.isConnected) dispose(); });
    mutations.observe(document.querySelector('#role-main'), { childList: true });
    mutations.observe(document.body, { childList: true });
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
    return { T, gltf, host, canvas: renderer.domElement, camera, controls, render, dispose, animate };
  } catch (error) {
    dispose();
    throw error;
  }
}

function cameraActions(container, viewer, extra = '') {
  container.innerHTML = button('Xoay góc', 'data-orbit') + button('Thu nhỏ', 'data-out') +
    button('Phóng to', 'data-in') + button('Đặt lại', 'data-reset') + extra;
  container.querySelector('[data-orbit]').onclick = () => {
    const { T, camera, controls } = viewer;
    camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 5).add(controls.target);
    controls.update();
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
  container.querySelector('[data-reset]').onclick = () => viewer.controls.reset();
}

function atlasSettings() {
  try {
    return { sex: 'male', layers: ['skeleton', 'organs'], cameras: {}, ...JSON.parse(sessionStorage.getItem('anatomar.atlas.v1') || '{}') };
  } catch {
    return { sex: 'male', layers: ['skeleton', 'organs'], cameras: {} };
  }
}

export function mountAtlas(root, data, onSelect) {
  const stage = root.querySelector('[data-atlas-stage]');
  const actions = root.querySelector('[data-atlas-controls]');
  const settings = atlasSettings();
  const store = () => sessionStorage.setItem('anatomar.atlas.v1', JSON.stringify(settings));
  const layers = new Set(settings.layers);
  const mapped = new Map(data.organs.map((organ) => [organ.id, organ]));
  const layerForm = document.createElement('fieldset');
  layerForm.className = 'atlas-layers';
  layerForm.innerHTML = '<legend>Lớp hiển thị</legend>' + atlasLayers.map(([id, label]) =>
    '<label class="check"><input type="checkbox" value="' + id + '"' + (layers.has(id) ? ' checked' : '') + '> ' + esc(label) + '</label>').join('');
  stage.before(layerForm);
  root.querySelector('[data-detail]').after(Object.assign(document.createElement('p'), { className: 'media-credit',
    innerHTML: esc(atlasCredit) + ' · <a href="https://github.com/MervinR07/open-anatomy-3d/blob/c050aa7b1bc56ceed668199b01ea017341928d7b/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">CC BY 4.0 / Nguồn</a>' }));
  let viewer;
  let requested = 0;
  let selected;
  let hover;
  let isolate = false;
  let surfaces = [];

  function appearance() {
    surfaces.forEach((entry) => {
      const id = organByMesh[entry.name];
      entry.visible = layers.has(entry.userData.layer) && (!isolate || id === selected);
      entry.material.color.set(id && (id === hover || id === selected) ? '#79e4c8' : entry.userData.color);
    });
    viewer?.render();
  }

  function selectOrgan(id, ensureLayer = true) {
    selected = id;
    isolate = false;
    const match = surfaces.find((entry) => organByMesh[entry.name] === id);
    if (match && ensureLayer) {
      layers.add(match.userData.layer);
      const checkbox = layerForm.querySelector('input[value="' + match.userData.layer + '"]');
      if (checkbox) checkbox.checked = true;
      settings.layers = [...layers];
      store();
    }
    const control = actions.querySelector('[data-isolate]');
    if (control) {
      control.disabled = !match;
      control.setAttribute('aria-pressed', 'false');
    }
    appearance();
  }

  layerForm.onchange = (event) => {
    const { value, checked } = event.target;
    if (checked) layers.add(value);
    else layers.delete(value);
    settings.layers = [...layers];
    store();
    appearance();
  };

  async function load(sex) {
    const request = ++requested;
    viewer?.dispose();
    viewer = null;
    surfaces = [];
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
      const joints = fetch(source + 'catalog.json').then((response) => response.ok ? response.json() : [])
        .catch(() => []);
      const result = await viewport(stage, source + 'models/anatomy-' + sex + '.glb',
        (T) => ({ target: new T.Vector3(0, .91, 0), distance: 3.55 }), (T, model) => {
          model.traverse((mesh) => {
            if (!mesh.isMesh) return;
            const layer = mesh.parent.name.toLowerCase();
            const color = organColors[mesh.name] || layerColors[layer] || '#cd8c74';
            const opacity = layer === 'skin' ? .24 : 1;
            mesh.userData.layer = layer;
            mesh.userData.color = color;
            mesh.material = new T.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, roughness: .7 });
          });
        });
      if (request !== requested || !result) {
        result?.dispose();
        return;
      }
      viewer = result;
      status.remove();
      const { T, gltf, camera, controls, canvas, host } = viewer;
      gltf.scene.traverse((mesh) => { if (mesh.isMesh) surfaces.push(mesh); });
      const saved = settings.cameras[sex];
      if (saved) {
        camera.position.fromArray(saved.position);
        controls.target.fromArray(saved.target);
        controls.update();
      }
      controls.addEventListener('change', () => {
        settings.cameras[sex] = { position: camera.position.toArray(), target: controls.target.toArray() };
        store();
      });
      cameraActions(actions, viewer, button('Cô lập', 'data-isolate aria-pressed="false"'));
      const solo = actions.querySelector('[data-isolate]');
      solo.onclick = () => {
        isolate = !isolate;
        solo.setAttribute('aria-pressed', String(isolate));
        solo.textContent = isolate ? 'Hiện các lớp' : 'Cô lập';
        appearance();
      };
      selectOrgan(selected, false);
      const tooltip = document.createElement('div');
      tooltip.className = 'atlas-tooltip';
      tooltip.hidden = true;
      tooltip.setAttribute('aria-hidden', 'true');
      host.append(tooltip);
      const raycaster = new T.Raycaster();
      const pointer = new T.Vector2();
      let origin;
      function pick(event) {
        const rect = canvas.getBoundingClientRect();
        pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(surfaces.filter((mesh) => mesh.visible && mesh.userData.layer !== 'skin'), false)[0];
        const id = organByMesh[hit?.object.name];
        return { id, hit, x: Math.min(event.clientX - rect.left, rect.width - 136), y: Math.max(event.clientY - rect.top - 36, 6) };
      }
      canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || event.buttons) return;
        const { id, hit, x, y } = pick(event);
        if (id !== hover) {
          hover = id;
          appearance();
        }
        tooltip.hidden = !id && !hit?.object.userData.jointLabel;
        const organ = mapped.get(id);
        const lesson = data.lessons.find((entry) => entry.organId === id);
        tooltip.replaceChildren();
        if (organ) {
          const system = data.systems.find((entry) => entry.id === organ.systemId);
          const name = document.createElement('strong');
          name.textContent = organ.nameVi;
          tooltip.append(name);
          for (const label of [system?.nameVi, lesson?.location, lesson?.function].filter(Boolean)) {
            tooltip.append(Object.assign(document.createElement('small'), { textContent: label }));
          }
        } else tooltip.textContent = hit?.object.userData.jointLabel || '';
        tooltip.style.left = Math.max(4, x) + 'px';
        tooltip.style.top = y + 'px';
      });
      canvas.addEventListener('pointerleave', () => {
        tooltip.hidden = true;
        hover = undefined;
        appearance();
      });
      canvas.addEventListener('pointerdown', (event) => { origin = [event.clientX, event.clientY]; });
      canvas.addEventListener('pointerup', (event) => {
        if (!origin || Math.hypot(event.clientX - origin[0], event.clientY - origin[1]) > 5) return;
        const { id } = pick(event);
        if (mapped.has(id)) {
          selectOrgan(id);
          onSelect(id);
        }
      });
      const jointRows = await joints;
      if (request !== requested || !stage.isConnected) return;
      const jointNames = { ankle: 'Cổ chân', elbow: 'Khuỷu tay', hip: 'Háng', knee: 'Gối', shoulder: 'Vai', wrist: 'Cổ tay' };
      jointRows.filter((entry) => entry.system === 'joints').forEach((entry) => {
        const anchor = sex === 'female' ? entry.anchorFemale : entry.anchor;
        if (!anchor) return;
        const joint = new T.Mesh(new T.SphereGeometry(.019, 12, 8), new T.MeshStandardMaterial({ color: layerColors.joints }));
        joint.position.fromArray(anchor);
        joint.userData = { layer: 'joints', color: layerColors.joints,
          jointLabel: 'Khớp ' + jointNames[entry.key.split('_')[0]] + (entry.key.endsWith('_l') ? ' trái' : ' phải') };
        gltf.scene.add(joint);
        surfaces.push(joint);
      });
      appearance();
    } catch {
      if (request !== requested) return;
      status.textContent = 'Không tải được Atlas 3D. Sơ đồ SVG và danh mục vẫn khả dụng.';
      actions.innerHTML = button('Thử tải lại', 'data-retry-atlas', 'selected');
      actions.querySelector('[data-retry-atlas]').onclick = () => load(sex);
    }
  }
  root.querySelectorAll('[data-model]').forEach((control) => {
    control.onclick = () => { if (settings.sex !== control.dataset.model) load(control.dataset.model); };
  });
  load(settings.sex);
  return { select: selectOrgan };
}

export async function mountOrganModel(root, entry) {
  const stage = root.querySelector('[data-organ-stage]');
  const controls = root.querySelector('[data-organ-controls]');
  stage.innerHTML = '<p role="status">Đang tải mô hình…</p>';
  try {
    const viewer = await viewport(stage, entry.url, (T, gltf, fit) => {
      if (entry.meshName) {
        const selected = gltf.scene.getObjectByName(entry.meshName);
        if (!selected) throw new Error('Mesh missing');
        const members = new Set();
        selected.traverse((part) => members.add(part.id));
        gltf.scene.traverse((mesh) => { if (mesh.isMesh) mesh.visible = members.has(mesh.id); });
        fit = new T.Box3().setFromObject(selected);
      }
      const size = fit.getSize(new T.Vector3());
      const distance = Math.max(size.x, size.y, size.z) * 2.7 || 1;
      return { target: fit.getCenter(new T.Vector3()), distance };
    }, (T, model) => {
      if (!entry.url.startsWith(source)) return;
      model.traverse((mesh) => {
        if (mesh.isMesh && organColors[mesh.name]) {
          mesh.material = new T.MeshStandardMaterial({ color: organColors[mesh.name], roughness: .7 });
        }
      });
    });
    if (!viewer) return;
    stage.querySelector('p').remove();
    const clips = viewer.gltf.animations;
    cameraActions(controls, viewer, clips.length ? button('Phát hoạt ảnh', 'data-play aria-pressed="false"') : '');
    if (clips.length) {
      let stop;
      const play = controls.querySelector('[data-play]');
      play.onclick = () => {
        if (stop) {
          stop();
          stop = undefined;
        } else stop = viewer.animate(clips[0]);
        play.setAttribute('aria-pressed', String(Boolean(stop)));
        play.textContent = stop ? 'Dừng hoạt ảnh' : 'Phát hoạt ảnh';
      };
    }
  } catch {
    stage.innerHTML = '<p role="status">Không tải được mô hình 3D. Bạn vẫn có thể đọc lý thuyết.</p>';
    feedback('Có thể thử tải lại mô hình hoặc quay về lý thuyết.', true);
  }
}
