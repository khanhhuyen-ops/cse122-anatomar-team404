async function loadParts(viewer, tint, modelParts) {
  const { T, bounds, loadModel, disposeModels, signal, scene } = viewer;
  const group = new T.Group();
  const height = bounds.getSize(new T.Vector3()).y;
  const results = await Promise.allSettled(modelParts.parts.map(async ([id, labelVi, offset]) => {
    const { scene: model } = await loadModel(new URL(id + '.glb', modelParts.folder).href);
    group.add(model);
    const meshes = [];
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      meshes.push(mesh);
    });
    if (!meshes.length) throw new Error('Missing organ part geometry');
    const displacement = new T.Vector3().fromArray(offset).multiplyScalar(height);
    const part = { id, labelVi, model, meshes, displacement, bounds: new T.Box3().setFromObject(model) };
    meshes.forEach((mesh) => { mesh.userData.organPart = part; });
    return part;
  }));
  if (signal.aborted || results.some((result) => result.status === 'rejected')) {
    disposeModels(group);
    throw new Error('Organ parts did not load');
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

export function mountOrganParts(viewer, stage, controls, modelParts, placeTooltip) {
  const { T, gltf, host, canvas, camera, bounds, distance, signal } = viewer;
  const { label, name, parts, source, note } = modelParts;
  const overviews = new Map(parts.map(([id, label, , position, role, reference = source]) =>
    [id, { label, position, role, reference }]));
  stage.closest('.viewer')?.classList.add('organ-parts-viewer');
  const tools = document.createElement('div');
  tools.className = 'organ-parts-controls';
  tools.innerHTML = `
    <label class="organ-spread">
      <span>Mức phân tách <span data-organ-part-percent aria-hidden="true">0%</span></span>
      <input type="range" min="0" max="100" step="1" value="0" aria-label="Mức phân tách" data-organ-spread>
    </label>
    <label class="organ-part-select">${label}
      <select data-organ-part><option value="">Chọn bộ phận</option>${parts.map(([id, name]) =>
        `<option value="${id}">${name}</option>`).join('')}</select>
    </label>
    <p role="status" class="organ-parts-status" hidden></p>
    ${note ? `<p class="organ-parts-status">${note}</p>` : ''}`;
  controls.after(tools);
  const details = document.createElement('div');
  details.setAttribute('aria-live', 'polite');
  details.innerHTML = `
    <section class="atlas-details organ-part-overview" aria-label="Tổng quan bộ phận" data-organ-part-overview hidden>
      <h3></h3>
      <div class="atlas-overview">
        <dl><div><dt>Vị trí</dt><dd data-organ-part-position></dd></div>
            <div><dt>Vai trò chính</dt><dd data-organ-part-role></dd></div></dl>
        <a target="_blank" rel="noopener noreferrer">Nguồn tổng quan · OpenStax ↗</a>
      </div>
    </section>`;
  tools.after(details);
  const slider = tools.querySelector('input');
  const percent = tools.querySelector('[data-organ-part-percent]');
  const select = tools.querySelector('select');
  const status = tools.querySelector('[role=status]');
  const overview = details.querySelector('[data-organ-part-overview]');
  const tooltip = document.createElement('div');
  tooltip.className = 'atlas-tooltip';
  tooltip.hidden = true;
  tooltip.setAttribute('aria-hidden', 'true');
  const reticle = document.createElement('span');
  reticle.className = 'atlas-reticle';
  reticle.setAttribute('aria-hidden', 'true');
  host.append(tooltip, reticle);
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', `${name} 3D. Dùng Enter để chọn tại tâm khi các bộ phận đang tách.`);

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tint = new T.Color(getComputedStyle(stage).getPropertyValue('--atlas-selection').trim());
  let contextLost = false;
  let stopAnimation;
  let separated;
  let loading = false;
  let hovered;
  let hoverFrame = 0;
  let press;
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  const center = bounds.getCenter(new T.Vector3());
  const origin = new T.Vector3();
  const corner = new T.Vector3();
  const inverse = new T.Quaternion();

  function playback() {
    const active = slider.valueAsNumber === 0 && !preference.matches && !document.body.classList.contains('reduce-motion') &&
      !document.hidden && !contextLost;
    if (active && !stopAnimation && gltf.animations.length) stopAnimation = viewer.animate(gltf.animations[0]);
    if (!active && stopAnimation) {
      stopAnimation();
      stopAnimation = undefined;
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

  function renderHover() {
    if (hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      paintParts();
      viewer.render();
    });
  }

  function showOverview() {
    const summary = overviews.get(select.value);
    overview.hidden = !summary;
    if (!summary) return;
    overview.querySelector('h3').textContent = summary.label;
    overview.querySelector('[data-organ-part-position]').textContent = summary.position;
    overview.querySelector('[data-organ-part-role]').textContent = summary.role;
    overview.querySelector('a').href = summary.reference;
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
    say('Đang tải các bộ phận…');
    if (loading) return;
    loading = true;
    try {
      separated = await loadParts(viewer, tint, modelParts);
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
    slider.setAttribute('aria-valuetext', value ? `${value}%` : `0%, ${name} nguyên vẹn`);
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
    return raycaster.intersectObjects(separated.meshes, false)[0]?.object.userData.organPart;
  }

  const clearHover = () => {
    tooltip.hidden = true;
    if (!hovered) return;
    hovered = undefined;
    renderHover();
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
      renderHover();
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
  canvas.addEventListener('wheel', clearHover, { passive: true });
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    playback();
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearHover();
      if (separated?.group.visible) choose(undefined);
    }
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
  signal.addEventListener('abort', () => {
    resize.disconnect();
    cancelAnimationFrame(hoverFrame);
  }, { once: true });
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
