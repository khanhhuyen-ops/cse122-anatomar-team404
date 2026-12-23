import { button, esc } from './role-ui.js';
import { safeUrl } from './role-content.js';

async function loadParts(viewer, modelParts) {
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
  return { group, parts: results.map((result) => result.value) };
}

function styleParts(viewer, tint, group, parts, uploaded) {
  const { T, bounds } = viewer;
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  const height = uploaded ? Math.max(size.x, size.y, size.z) : size.y;
  // Draw only the back faces of the expanded shell. The original mesh covers its interior.
  const makeOutlineMaterial = (color) => {
    const material = new T.MeshBasicMaterial({ color, side: T.BackSide, toneMapped: false });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.expansion = { value: height * .012 };
      shader.vertexShader = 'uniform float expansion;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * expansion;');
    };
    return material;
  };
  const outlineMaterials = {
    default: makeOutlineMaterial(tint),
    correct: makeOutlineMaterial(new T.Color('#22c55e')),
    wrong: makeOutlineMaterial(new T.Color('#ef4444'))
  };
  parts.forEach((part, index) => {
    if (uploaded) {
      part.bounds = new T.Box3().setFromObject(part.model);
      const direction = part.bounds.getCenter(new T.Vector3()).sub(center);
      if (direction.length() < height * .1) {
        const angle = index * 2.4;
        direction.set(Math.cos(angle), Math.sin(angle), .2);
      }
      part.displacement = direction.normalize().multiplyScalar(height * (.6 + .12 * (index % 3)));
    }
    part.outlines = part.meshes.map((mesh) => {
      const outline = uploaded ? mesh.clone(false) : new T.Mesh(mesh.geometry, outlineMaterials.default);
      if (uploaded) {
        outline.userData = {};
        outline.material = outlineMaterials.default;
        outline.matrix.identity();
        outline.matrixAutoUpdate = false;
        mesh.userData.organPart = part;
      }
      outline.visible = false;
      mesh.add(outline);
      return outline;
    });
  });
  return { group, parts, meshes: parts.flatMap((part) => part.meshes), outlineMaterials };
}

export function mountOrganParts(viewer, stage, controls, modelParts, placeTooltip, options = {}) {
  const { T, gltf, host, canvas, camera, bounds, distance, signal } = viewer;
  const { label, name, parts, source, note } = modelParts;
  const assembled = Boolean(gltf.uploadedParts);
  const uploaded = Boolean(modelParts.load);
  const quizMode = Boolean(options.quizMode);
  const reviewMode = Boolean(options.reviewMode);
  const interactiveMode = quizMode || reviewMode;
  const hideLabels = options.hideLabels ?? quizMode;
  const allowedSet = options.allowedPartIds ? new Set(options.allowedPartIds) : null;
  const initialSpread = Number.isFinite(options.initialSpread)
    ? Math.max(0, Math.min(100, Math.round(options.initialSpread)))
    : (quizMode ? 45 : reviewMode ? 55 : 0);
  const overviews = new Map(parts.map(([id, label, , position, role, reference = source, structureId]) =>
    [id, { id, label, position, role, reference, structureId }]));
  const viewerRoot = stage.closest('.viewer');
  viewerRoot?.classList.add('organ-parts-viewer');
  if (quizMode) viewerRoot?.classList.add('organ-parts-quiz');
  if (reviewMode) viewerRoot?.classList.add('organ-parts-review');
  const tools = document.createElement('div');
  tools.className = 'organ-parts-controls';
  tools.innerHTML = `
    <label class="organ-spread">
      <span>Mức phân tách <span data-organ-part-percent aria-hidden="true">${initialSpread}%</span></span>
      <input type="range" min="0" max="100" step="1" value="${initialSpread}" aria-label="Mức phân tách" data-organ-spread>
    </label>
    <label class="organ-part-select"${hideLabels || reviewMode ? ' hidden' : ''}>${esc(label)}
      <select data-organ-part><option value="">Chọn bộ phận</option>${parts.map(([id, name]) =>
        `<option value="${esc(id)}">${esc(name)}</option>`).join('')}</select>
    </label>
    <p role="status" class="organ-parts-status" hidden></p>
    ${!interactiveMode && options.presentation && gltf.animations.length ? button('Phát hoạt ảnh', 'data-teach-play aria-pressed="false"') : ''}
    ${!interactiveMode && note ? `<p class="organ-parts-status">${esc(note)}</p>` : ''}`;
  controls.after(tools);
  const details = document.createElement('div');
  details.setAttribute('aria-live', 'polite');
  details.innerHTML = `
    <section class="atlas-details organ-part-overview" aria-label="Tổng quan bộ phận" data-organ-part-overview hidden>
      <h3></h3>
      <div class="atlas-overview">
        <dl><div><dt>Vị trí</dt><dd data-organ-part-position></dd></div>
            <div><dt>${uploaded ? 'Chức năng' : 'Vai trò chính'}</dt><dd data-organ-part-role></dd></div></dl>
        <a target="_blank" rel="noopener noreferrer" hidden>${uploaded ? 'Nguồn mô hình ↗' : 'Nguồn tổng quan · OpenStax ↗'}</a>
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
  canvas.setAttribute('aria-label', quizMode
    ? `${name} 3D. Kéo để xoay, điều chỉnh mức phân tách và bấm chọn cấu trúc hoặc dùng danh sách phương án bên dưới.`
    : reviewMode
      ? `${name} 3D ở chế độ xem lại kết quả. Cấu trúc đúng được tô nổi bật.`
      : `${name} 3D. Dùng Enter để chọn tại tâm khi các bộ phận đang tách.`);

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tint = new T.Color(getComputedStyle(stage).getPropertyValue('--atlas-selection').trim() || '#0f766e');
  const correctColor = new T.Color('#22c55e');
  const wrongColor = new T.Color('#ef4444');
  let selectedId = options.selectedPartId || '';
  const correctId = options.correctPartId || '';
  if (selectedId) select.value = selectedId;
  let contextLost = false;
  let stopAnimation;
  let separated = assembled ? styleParts(viewer, tint, gltf.scene, gltf.uploadedParts, true) : undefined;
  let loading = false;
  let hovered;
  let hoverFrame = 0;
  let press;
  let pendingCamera = options.initialCamera ? structuredClone(options.initialCamera) : null;
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  const center = bounds.getCenter(new T.Vector3());
  const origin = new T.Vector3();
  const corner = new T.Vector3();
  const inverse = new T.Quaternion();
  const play = tools.querySelector('[data-teach-play]');
  let playRequested = !play;

  function playback() {
    const active = !interactiveMode && slider.valueAsNumber === 0 && (play ? playRequested : !preference.matches && !document.body.classList.contains('reduce-motion')) &&
      !document.hidden && !contextLost;
    if (active && !stopAnimation && gltf.animations.length) stopAnimation = viewer.animate(gltf.animations[0]);
    if (!active && stopAnimation) {
      stopAnimation();
      stopAnimation = undefined;
    }
    if (play) {
      play.textContent = active ? 'Dừng hoạt ảnh' : 'Phát hoạt ảnh';
      play.setAttribute('aria-pressed', String(active));
    }
  }
  if (play) play.onclick = () => {
    playRequested = !stopAnimation;
    if (playRequested && slider.valueAsNumber) {
      slider.value = '0';
      update();
    } else playback();
  };

  function say(message = '') {
    status.textContent = message;
    status.hidden = !message;
  }

  function paintParts() {
    for (const part of separated?.parts || []) {
      const isCorrect = reviewMode && Boolean(correctId) && part.id === correctId;
      const isWrong = reviewMode && Boolean(selectedId) && part.id === selectedId && part.id !== correctId;
      const isSelected = !reviewMode && selectedId === part.id;
      const isHovered = hovered === part;
      const highlight = isCorrect || isWrong || isSelected || isHovered;
      const outlineMat = isCorrect ? separated.outlineMaterials.correct
        : isWrong ? separated.outlineMaterials.wrong
        : separated.outlineMaterials.default;
      part.outlines.forEach((outline) => {
        outline.material = outlineMat;
        outline.visible = highlight;
      });
      if (uploaded) continue;
      const emissiveColor = isCorrect ? correctColor : isWrong ? wrongColor : tint;
      const emissiveStrength = isCorrect ? .5 : isWrong ? .48 : isSelected ? .42 : isHovered ? .22 : 0;
      for (const mesh of part.meshes) {
        for (const material of [mesh.material].flat()) {
          material.emissive?.copy(emissiveColor).multiplyScalar(emissiveStrength);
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
    if (hideLabels || reviewMode) {
      overview.hidden = true;
      return;
    }
    const summary = overviews.get(selectedId);
    options.onSelect?.(summary);
    overview.hidden = !summary;
    if (!summary) return;
    overview.querySelector('h3').textContent = summary.label;
    overview.querySelector('[data-organ-part-position]').textContent = summary.position || 'Chưa có mô tả.';
    overview.querySelector('[data-organ-part-role]').textContent = summary.role || 'Chưa có mô tả.';
    const reference = overview.querySelector('a');
    const url = safeUrl(summary.reference);
    reference.hidden = !url;
    if (url) reference.href = url;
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
      if (uploaded) {
        const loaded = await modelParts.load(T, viewer.loadModel);
        if (signal.aborted) {
          viewer.disposeModels(loaded.scene);
          return;
        }
        viewer.scene.add(loaded.scene);
        separated = styleParts(viewer, tint, loaded.scene, loaded.uploadedParts, true);
      } else {
        const loaded = await loadParts(viewer, modelParts);
        if (signal.aborted) return;
        separated = styleParts(viewer, tint, loaded.group, loaded.parts, false);
      }
      say();
      update();
      if (pendingCamera) {
        viewer.setCameraState?.(pendingCamera);
        pendingCamera = null;
      }
      options.onReady?.(selection);
    } catch (error) {
      if (signal.aborted) return;
      const requested = slider.valueAsNumber > 0 || interactiveMode;
      if (!interactiveMode) slider.value = '0';
      update();
      if (requested) {
        say('Chưa tải được các bộ phận. Kéo thanh phân tách để thử lại.');
      }
      options.onError?.(error);
    } finally {
      loading = false;
    }
  }

  function update() {
    const value = slider.valueAsNumber;
    const active = Boolean(separated && (interactiveMode || value));
    percent.textContent = `${value}%`;
    slider.setAttribute('aria-valuetext', value ? `${value}%` : `0%, ${name} nguyên vẹn`);
    if (!interactiveMode && !value) {
      selectedId = '';
      select.value = '';
      say();
      showOverview();
    }
    hovered = undefined;
    tooltip.hidden = true;
    gltf.scene.visible = assembled || !active;
    if (separated) {
      separated.group.visible = assembled || active;
      for (const part of separated.parts) {
        part.model.position.copy(part.displacement).multiplyScalar(value / 100);
      }
    }
    playback();
    if (active || assembled) paintParts();
    frameParts();
    if ((value || interactiveMode) && !separated && !loading) prepareParts();
  }

  function choose(part) {
    if (reviewMode) {
      if (part) options.onPick?.(part.id, { isAllowed: !allowedSet || allowedSet.has(part.id), part });
      return;
    }
    if (quizMode) {
      if (!part) return;
      const isAllowed = !allowedSet || allowedSet.has(part.id);
      if (isAllowed) {
        selectedId = part.id;
        select.value = part.id;
        say();
        paintParts();
        viewer.render();
      } else {
        say('Cấu trúc này không nằm trong 4 phương án đang xét. Hãy chọn vùng khác hoặc dùng danh sách phương án bên dưới.');
      }
      options.onPick?.(part.id, { isAllowed, part });
      return;
    }
    selectedId = part?.id || '';
    select.value = selectedId;
    showOverview();
    paintParts();
    viewer.render();
    if (part) options.onPick?.(part.id, { isAllowed: true, part });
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
    if (hideLabels) tooltip.hidden = true;
    else placeTooltip(tooltip, part, x, y, rect);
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
    options.onError?.(new Error('WebGL context lost'));
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearHover();
      if (!interactiveMode && separated?.group.visible) choose(undefined);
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
  const offResize = viewer.onResize
    ? viewer.onResize(frameParts, { ownsZoom: true })
    : (() => {
      const resize = new ResizeObserver(frameParts);
      resize.observe(host);
      return () => resize.disconnect();
    })();
  signal.addEventListener('abort', () => {
    offResize();
    cancelAnimationFrame(hoverFrame);
  }, { once: true });
  document.addEventListener('visibilitychange', playback, { signal });
  preference.addEventListener('change', playback, { signal });

  slider.addEventListener('input', update);
  select.addEventListener('change', () => {
    selectedId = select.value;
    if (selectedId && !slider.valueAsNumber) slider.value = '55';
    say();
    showOverview();
    update();
  });
  controls.querySelector('[data-reset]').addEventListener('click', frameParts);
  const selection = {
    setSelected(partId = '') {
      selectedId = partId || '';
      select.value = selectedId;
      if (!interactiveMode && selectedId && !slider.valueAsNumber) slider.value = '55';
      if (!hideLabels && !reviewMode) showOverview();
      paintParts();
      viewer.render();
    },
    getState() {
      return {
        spread: slider.valueAsNumber,
        camera: viewer.getCameraState?.() || null
      };
    },
    applyState(state) {
      if (!state || typeof state !== 'object') return false;
      if (Number.isFinite(Number(state.spread))) {
        const clamped = Math.max(0, Math.min(100, Math.round(Number(state.spread))));
        slider.value = String(clamped);
        update();
      }
      if (state.camera && typeof state.camera === 'object') {
        const snapshot = structuredClone(state.camera);
        if (loading) {
          pendingCamera = snapshot;
        } else {
          pendingCamera = null;
        }
        viewer.setCameraState?.(snapshot);
      }
      return true;
    }
  };
  update();
  if (pendingCamera && !loading) {
    viewer.setCameraState?.(pendingCamera);
    pendingCamera = null;
  }
  if (separated) options.onReady?.(selection);
  return selection;
}
