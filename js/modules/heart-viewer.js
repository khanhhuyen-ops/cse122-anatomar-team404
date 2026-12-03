const folder = new URL('../../assets/models/heart/', import.meta.url);
const animatedHeart = new URL('heart_full_animated.glb', folder).href;
const overviewSource = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy';
const vesselsSource = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways';

// Each GLB keeps its assembled pose. These offsets, in heart heights, give nearby parts room to separate.
const definitions = [
  ['aorta', 'Động mạch chủ', [0, .82, -.25],
    'Bắt đầu tại lối ra của tâm thất trái.', 'Đưa máu giàu oxy vào hệ động mạch nuôi cơ thể.', vesselsSource],
  ['pulmonary_artery', 'Động mạch phổi', [.62, .68, -.25],
    'Các nhánh xuất phát từ thân động mạch phổi và đi đến hai phổi.', 'Đưa máu ít oxy đến phổi để trao đổi khí.', vesselsSource],
  ['pulmonary_veins', 'Tĩnh mạch phổi', [-.66, .32, -.45],
    'Đi từ hai phổi về mặt sau tâm nhĩ trái.', 'Đưa máu giàu oxy từ phổi về tim.', vesselsSource],
  ['superior_vena_cava', 'Tĩnh mạch chủ trên', [-.58, .75, -.2],
    'Đi vào phần trên của tâm nhĩ phải.', 'Đưa máu từ đầu, cổ, chi trên và phần trên thân mình về tim.', vesselsSource],
  ['inferior_vena_cava', 'Tĩnh mạch chủ dưới', [-.79, -.43, -.35],
    'Đi qua cơ hoành và đổ vào phần dưới của tâm nhĩ phải.', 'Đưa máu từ phần cơ thể dưới cơ hoành về tim.', vesselsSource],
  ['left_atrium', 'Tâm nhĩ trái', [.75, .34, -.14],
    'Buồng trên bên trái, nằm ở phần sau của tim.', 'Nhận máu giàu oxy từ tĩnh mạch phổi và chuyển xuống tâm thất trái.'],
  ['right_atrium', 'Tâm nhĩ phải', [-.75, .02, .15],
    'Buồng trên bên phải, ngay trên tâm thất phải.', 'Nhận máu từ các tĩnh mạch chủ và xoang vành, rồi chuyển xuống tâm thất phải.'],
  ['left_ventricle_region', 'Vùng tâm thất trái', [.47, -.69, .14],
    'Buồng dưới bên trái, có thành cơ dày và tạo phần lớn mỏm tim.', 'Co bóp để đẩy máu giàu oxy vào động mạch chủ.'],
  ['right_ventricle_region', 'Vùng tâm thất phải', [-.34, -.69, .14],
    'Buồng dưới bên phải, chiếm phần lớn mặt trước của tim.', 'Co bóp để đẩy máu vào thân động mạch phổi.'],
  ['aortic_valve', 'Van động mạch chủ', [.25, .34, .68],
    'Giữa tâm thất trái và động mạch chủ.', 'Ngăn máu từ động mạch chủ chảy ngược về tâm thất trái.'],
  ['pulmonary_valve', 'Van động mạch phổi', [-.22, .4, .68],
    'Giữa tâm thất phải và thân động mạch phổi.', 'Ngăn máu từ thân động mạch phổi chảy ngược về tâm thất phải.'],
  ['mitral_valve', 'Van hai lá', [.5, -.13, .65],
    'Giữa tâm nhĩ trái và tâm thất trái.', 'Ngăn máu trào ngược lên tâm nhĩ trái khi tâm thất co.'],
  ['tricuspid_valve', 'Van ba lá', [-.42, -.22, .65],
    'Giữa tâm nhĩ phải và tâm thất phải.', 'Ngăn máu trào ngược lên tâm nhĩ phải khi tâm thất co.']
];
const overviews = new Map(definitions.map(([id, name, , position, role, source = overviewSource]) =>
  [id, { name, position, role, source }]));

export function isInteractiveHeart(url) {
  return new URL(url, document.baseURI).href === animatedHeart;
}

async function loadParts(viewer, tint) {
  const { T, bounds, loadModel, disposeModels, signal, scene } = viewer;
  const group = new T.Group();
  const height = bounds.getSize(new T.Vector3()).y;
  const results = await Promise.allSettled(definitions.map(async ([id, labelVi, offset]) => {
    const { scene: model } = await loadModel(new URL(id + '.glb', folder).href);
    group.add(model);
    const meshes = [];
    model.traverse((mesh) => { if (mesh.isMesh) meshes.push(mesh); });
    if (!meshes.length) throw new Error('Missing heart geometry');
    const displacement = new T.Vector3().fromArray(offset).multiplyScalar(height);
    const part = { id, labelVi, model, meshes, displacement, bounds: new T.Box3().setFromObject(model) };
    meshes.forEach((mesh) => { mesh.userData.heartPart = part; });
    return part;
  }));
  if (signal.aborted || results.some((result) => result.status === 'rejected')) {
    disposeModels(group);
    throw new Error('Heart parts did not load');
  }
  group.visible = false;
  scene.add(group);
  const parts = results.map((result) => result.value);
  // Draw only the back faces of the expanded shell. The original mesh covers its interior.
  const outlineMaterial = new T.MeshBasicMaterial({ color: tint, side: T.BackSide, toneMapped: false });
  outlineMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.expansion = { value: height * .012 };
    shader.vertexShader = 'uniform float expansion;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * expansion;');
  };
  for (const part of parts) {
    part.outlines = part.meshes.map((mesh) => {
      const outline = new T.Mesh(mesh.geometry, outlineMaterial);
      outline.visible = false;
      mesh.add(outline);
      return outline;
    });
  }
  return { group, parts, meshes: parts.flatMap((part) => part.meshes) };
}

export function mountHeartControls(viewer, stage, controls, placeTooltip) {
  const { T, gltf, host, canvas, camera, bounds, distance, signal } = viewer;
  stage.closest('.viewer')?.classList.add('heart-viewer');
  const tools = document.createElement('div');
  tools.className = 'heart-controls';
  tools.innerHTML = `
    <label class="heart-spread">
      <span>Mức phân tách <span data-heart-percent aria-hidden="true">0%</span></span>
      <input type="range" min="0" max="100" step="1" value="0" aria-label="Mức phân tách" aria-valuetext="0%, tim nguyên vẹn" data-heart-spread>
    </label>
    <label class="heart-parts">Bộ phận của tim
      <select data-heart-part><option value="">Chọn bộ phận</option>${definitions.map(([id, name]) =>
        `<option value="${id}">${name}</option>`).join('')}</select>
    </label>
    <p role="status" class="heart-status" hidden></p>`;
  controls.after(tools);
  const details = document.createElement('div');
  details.setAttribute('aria-live', 'polite');
  details.innerHTML = `
    <section class="atlas-details heart-overview" aria-label="Tổng quan bộ phận" data-heart-overview hidden>
      <h3></h3>
      <div class="atlas-overview">
        <dl><div><dt>Vị trí</dt><dd data-heart-position></dd></div>
            <div><dt>Vai trò chính</dt><dd data-heart-role></dd></div></dl>
        <a target="_blank" rel="noopener noreferrer">Nguồn tổng quan · OpenStax ↗</a>
      </div>
    </section>`;
  tools.after(details);
  const slider = tools.querySelector('input');
  const percent = tools.querySelector('[data-heart-percent]');
  const select = tools.querySelector('select');
  const status = tools.querySelector('[role=status]');
  const overview = details.querySelector('[data-heart-overview]');
  const tooltip = document.createElement('div');
  tooltip.className = 'atlas-tooltip';
  tooltip.hidden = true;
  tooltip.setAttribute('aria-hidden', 'true');
  const reticle = document.createElement('span');
  reticle.className = 'atlas-reticle';
  reticle.setAttribute('aria-hidden', 'true');
  host.append(tooltip, reticle);
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Tim 3D. Dùng Enter để chọn tại tâm khi các bộ phận đang tách.');

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tint = new T.Color(getComputedStyle(stage).getPropertyValue('--atlas-selection').trim());
  let contextLost = false;
  let stopBeat;
  let separated;
  let loading = false;
  let hovered;
  let press;
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  const center = bounds.getCenter(new T.Vector3());
  const origin = new T.Vector3();
  const corner = new T.Vector3();
  const inverse = new T.Quaternion();

  function playback() {
    const active = gltf.scene.visible && !preference.matches && !document.body.classList.contains('reduce-motion') &&
      !document.hidden && !contextLost;
    if (active && !stopBeat && gltf.animations.length) stopBeat = viewer.animate(gltf.animations[0]);
    if (!active && stopBeat) {
      stopBeat();
      stopBeat = undefined;
    }
  }

  function say(message = '') {
    status.textContent = message;
    status.hidden = !message;
  }

  function paintParts() {
    for (const part of separated?.parts || []) {
      const selected = select.value === part.id;
      const highlight = selected || hovered === part;
      part.outlines.forEach((outline) => { outline.visible = highlight; });
      for (const mesh of part.meshes) {
        for (const material of [mesh.material].flat()) {
          material.emissive?.copy(tint).multiplyScalar(selected ? .42 : highlight ? .22 : 0);
        }
      }
    }
  }

  function showOverview() {
    const summary = overviews.get(select.value);
    overview.hidden = !summary;
    if (!summary) return;
    overview.querySelector('h3').textContent = summary.name;
    overview.querySelector('[data-heart-position]').textContent = summary.position;
    overview.querySelector('[data-heart-role]').textContent = summary.role;
    overview.querySelector('a').href = summary.source;
  }

  function frameParts() {
    const amount = separated?.group.visible ? slider.valueAsNumber / 100 : 0;
    const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    inverse.copy(camera.quaternion).invert();
    let occupancy = 0;
    // Frame at the default orbit distance and preserve the user's zoom and pan.
    const measure = ({ min, max }, displacement) => {
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        corner.set(x, y, z).sub(center).addScaledVector(displacement, amount).applyQuaternion(inverse);
        const depth = Math.max(distance - corner.z, camera.near);
        occupancy = Math.max(occupancy, Math.abs(corner.x / camera.aspect) / (depth * slope), Math.abs(corner.y) / (depth * slope));
      }
    };
    if (amount) separated.parts.forEach((part) => measure(part.bounds, part.displacement));
    else measure(bounds, origin);
    camera.zoom = Math.min(1, .86 / occupancy);
    camera.updateProjectionMatrix();
    viewer.render();
  }

  async function prepareParts() {
    say('Đang tải các bộ phận của tim…');
    if (loading) return;
    loading = true;
    try {
      separated = await loadParts(viewer, tint);
      if (signal.aborted) return;
      say();
      update();
    } catch {
      if (signal.aborted) return;
      const requested = slider.valueAsNumber > 0;
      slider.value = '0';
      update();
      if (requested) say('Chưa tải được các bộ phận. Kéo thanh phân tách để thử lại.');
    } finally {
      loading = false;
    }
  }

  function update() {
    const value = slider.valueAsNumber;
    const active = Boolean(value && separated);
    percent.textContent = `${value}%`;
    slider.setAttribute('aria-valuetext', value ? `${value}%` : '0%, tim nguyên vẹn');
    if (!value) {
      select.value = '';
      say();
      showOverview();
    }
    hovered = undefined;
    tooltip.hidden = true;
    gltf.scene.visible = !active;
    if (separated) {
      separated.group.visible = active;
      for (const part of separated.parts) {
        part.model.position.copy(part.displacement).multiplyScalar(value / 100);
      }
    }
    playback();
    if (active) paintParts();
    frameParts();
    if (value && !separated) prepareParts();
  }

  function choose(part) {
    select.value = part?.id || '';
    showOverview();
    paintParts();
    viewer.render();
  }

  function pick(x, y, rect) {
    if (!separated?.group.visible || !rect.width || !rect.height || x < 0 || y < 0 || x > rect.width || y > rect.height) return;
    pointer.set(x / rect.width * 2 - 1, 1 - y / rect.height * 2);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(separated.meshes, false)[0]?.object.userData.heartPart;
  }

  const clearHover = () => {
    tooltip.hidden = true;
    if (!hovered) return;
    hovered = undefined;
    paintParts();
    viewer.render();
  };
  canvas.addEventListener('pointermove', (event) => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press = undefined;
    if (event.pointerType !== 'mouse' || event.buttons || !separated?.group.visible) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const part = pick(x, y, rect);
    if (hovered !== part) {
      hovered = part;
      paintParts();
      viewer.render();
    }
    placeTooltip(tooltip, part, x, y, rect);
  });
  canvas.addEventListener('pointerdown', (event) => {
    clearHover();
    press = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
  });
  canvas.addEventListener('pointerup', (event) => {
    const samePoint = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 5;
    press = undefined;
    if (!samePoint) return;
    const rect = canvas.getBoundingClientRect();
    const part = pick(event.clientX - rect.left, event.clientY - rect.top, rect);
    if (part) choose(part);
  });
  canvas.addEventListener('pointercancel', () => { press = undefined; });
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    playback();
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && separated?.group.visible) choose(undefined);
    if (event.key !== 'Enter' || !separated?.group.visible) return;
    const rect = canvas.getBoundingClientRect();
    const part = pick(rect.width / 2, rect.height / 2, rect);
    if (part) choose(part);
  });
  viewer.controls.addEventListener('change', () => {
    clearHover();
    frameParts();
  });
  const resize = new ResizeObserver(frameParts);
  resize.observe(host);
  signal.addEventListener('abort', () => resize.disconnect(), { once: true });
  document.addEventListener('visibilitychange', playback, { signal });
  preference.addEventListener('change', playback, { signal });

  slider.addEventListener('input', update);
  select.addEventListener('change', () => {
    if (select.value && !slider.valueAsNumber) slider.value = '55';
    say();
    showOverview();
    update();
  });
  controls.querySelector('[data-reset]').addEventListener('click', frameParts);
  update();
}
