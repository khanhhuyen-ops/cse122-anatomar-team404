import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { isModelResource, modelOverview, modelViewer } from './organ-model-media.js';
import { belongs, safeUrl } from './role-content.js';
import { button, dialog, esc, href, option, select } from './role-ui.js';

const mapped = { heart: 'organ.heart', lung_l: 'organ.lung-left', lung_r: 'organ.lung-right', liver: 'organ.liver',
  stomach: 'organ.stomach', kidney_l: 'organ.kidney-left', kidney_r: 'organ.kidney-right',
  brain: 'organ.brain', aorta: 'vessel.aorta' };

const ATLAS_SESSION_KEY = 'anatomar.atlas.v1';

function buildLessonKey(version) {
  if (version?.contentId) return String(version.contentId);
  if (version?.organId) return 'organ:' + String(version.organId);
  if (version?.id) return String(version.id);
  if (version?.systemId) return 'system:' + String(version.systemId);
  return 'default';
}

function validVec(value, length) {
  return Array.isArray(value) && value.length === length &&
    value.every((item) => typeof item === 'number' && Number.isFinite(item));
}

function sanitizeCamera(camera) {
  if (!camera || typeof camera !== 'object') return null;
  if (!validVec(camera.position, 3) || !validVec(camera.target, 3)) return null;
  return {
    position: camera.position.map(Number),
    target: camera.target.map(Number),
    quaternion: validVec(camera.quaternion, 4) ? camera.quaternion.map(Number) : null,
    zoom: typeof camera.zoom === 'number' && Number.isFinite(camera.zoom) && camera.zoom > 0 ? Number(camera.zoom) : 1
  };
}

function normalizePreset(parsed) {
  if (!parsed || typeof parsed !== "object" || !["svg", "atlas3d", "organ3d"].includes(parsed.viewerType)) return null;
  return {
    viewerType: parsed.viewerType,
    viewerValue: typeof parsed.viewerValue === "string" ? parsed.viewerValue : "",
    modelTitle: typeof parsed.modelTitle === "string" ? parsed.modelTitle : "",
    spread: Number.isFinite(Number(parsed.spread)) ? Math.max(0, Math.min(100, Math.round(Number(parsed.spread)))) : 0,
    layers: Array.isArray(parsed.layers) ? parsed.layers.filter((id) => typeof id === "string") : [],
    atlasSex: parsed.atlasSex === "female" ? "female" : "male",
    camera: sanitizeCamera(parsed.camera),
  };
}

function seedAtlasSession(preset) {
  try {
    const existing = JSON.parse(sessionStorage.getItem(ATLAS_SESSION_KEY) || 'null') || {};
    const next = {
      ...existing,
      sex: preset.atlasSex === 'female' ? 'female' : 'male',
      layers: Array.isArray(preset.layers) ? preset.layers : existing.layers
    };
    sessionStorage.setItem(ATLAS_SESSION_KEY, JSON.stringify(next));
  } catch {
    // Atlas 3D still works when sessionStorage is unavailable.
  }
}

function pickRandomCandidate(candidates, previousKey) {
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];
  const pool = candidates.filter((item) => item.key !== previousKey);
  const list = pool.length ? pool : candidates;
  return list[Math.floor(Math.random() * list.length)];
}

export function teachingPreview(version, data, { presentation = true, structureLink = false, atlasOptions = {}, initialPreset, savePreset } = {}) {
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

  const lessonKey = buildLessonKey(version);
  let savedPreset = normalizePreset(initialPreset);

  const presentationControls = presentation
    ? button('Đố ngẫu nhiên 1 bộ phận', 'data-teach-quiz', 'primary') +
      button('Công bố đáp án', 'data-teach-reveal hidden', 'selected') +
      (savePreset ? button('Lưu góc nhìn trình chiếu', 'data-teach-save-view') +
        button('Khôi phục góc nhìn đã lưu', 'data-teach-restore-view' + (savedPreset ? '' : ' hidden')) : '')
    : '';

  const modal = dialog(version.title, '<div class="actions teaching-controls">' +
    select(presentation ? 'Nội dung trình chiếu' : 'Nội dung xem trước', 'viewer', option('svg', 'Sơ đồ SVG') + option('atlas', 'Atlas 3D toàn thân') +
      models.map((model, index) => option(String(index), model.title)).join('')) +
    button('Ẩn tên cấu trúc', 'data-teach-names aria-pressed="false"') +
    button('Ẩn mô tả', 'data-teach-descriptions aria-pressed="false"') +
    presentationControls +
    (structureLink ? '<a class="button secondary" data-teach-selected hidden></a>' : '') +
    '</div>' +
    '<p class="teaching-status" data-teach-status role="status" aria-live="polite" hidden></p>' +
    '<section class="teaching-quiz-panel" data-teach-quiz-panel aria-label="Đố nhanh tại lớp" aria-live="polite" hidden></section>' +
    '<div data-teach-viewer></div>' + (text ? '<section data-teach-text>' + text + '</section>' : ''));
  modal.classList.add('teaching-viewer');

  const target = modal.querySelector('[data-teach-viewer]');
  const lessonLink = modal.querySelector('[data-teach-selected]');
  const display = modal.querySelector('[name=viewer]');
  const namesBtn = modal.querySelector('[data-teach-names]');
  const descriptionsBtn = modal.querySelector('[data-teach-descriptions]');
  const quizBtn = modal.querySelector('[data-teach-quiz]');
  const revealBtn = modal.querySelector('[data-teach-reveal]');
  const saveViewBtn = modal.querySelector('[data-teach-save-view]');
  const restoreViewBtn = modal.querySelector('[data-teach-restore-view]');
  const statusEl = modal.querySelector('[data-teach-status]');
  const quizPanel = modal.querySelector('[data-teach-quiz-panel]');

  lessonLink?.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const destination = new URL(lessonLink.href);
    const workspace = document.querySelector('[data-workspace-organ]');
    if (!workspace || destination.pathname !== location.pathname ||
        workspace.dataset.workspaceOrgan !== destination.searchParams.get('organ')) return;
    event.preventDefault();
    modal.addEventListener('close', () => workspace.querySelector('[data-workspace-editor-heading]')?.focus(), { once: true });
    modal.close();
  });

  let activeQuiz = null;
  let lastQuizKey = '';
  let lastOrganPartSummary = null;
  let atlasController = null;
  let organController = null;

  const setStatus = (message = '') => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.hidden = !message;
  };

  const updateSvgTitles = () => {
    const hidden = modal.classList.contains('teaching-hide-names');
    target.querySelectorAll('a[data-organ-id] > .organ > title').forEach((title) => {
      title.dataset.label ??= title.textContent;
      title.textContent = hidden ? '' : title.dataset.label;
    });
  };

  const setHideState = (hideNames, hideDescriptions) => {
    if (typeof hideNames === 'boolean' && namesBtn) {
      modal.classList.toggle('teaching-hide-names', hideNames);
      namesBtn.setAttribute('aria-pressed', String(hideNames));
      namesBtn.textContent = (hideNames ? 'Hiện ' : 'Ẩn ') + 'tên cấu trúc';
      if (lessonLink) lessonLink.hidden = hideNames || !lessonLink.hasAttribute('href');
      updateSvgTitles();
    }
    if (typeof hideDescriptions === 'boolean' && descriptionsBtn) {
      modal.classList.toggle('teaching-hide-descriptions', hideDescriptions);
      descriptionsBtn.setAttribute('aria-pressed', String(hideDescriptions));
      descriptionsBtn.textContent = (hideDescriptions ? 'Hiện ' : 'Ẩn ') + 'mô tả';
    }
  };

  const resetQuiz = () => {
    activeQuiz = null;
    if (revealBtn) revealBtn.hidden = true;
    if (quizPanel) {
      quizPanel.hidden = true;
      quizPanel.classList.remove('is-revealed');
      quizPanel.innerHTML = '';
    }
  };

  const renderQuizPrompt = (promptText, showReveal = true) => {
    if (!quizPanel) return;
    quizPanel.classList.remove('is-revealed');
    quizPanel.innerHTML = '<strong>Đố nhanh tại lớp</strong><p>' + esc(promptText) + '</p>';
    quizPanel.hidden = false;
    if (revealBtn) revealBtn.hidden = !showReveal;
  };

  const renderQuizAnswer = (answer) => {
    if (!quizPanel || !answer) return;
    const facts = [
      ['Hệ cơ quan', answer.systemName],
      ['Vị trí', answer.location],
      ['Chức năng / Vai trò chính', answer.role]
    ].filter(([, val]) => val);
    quizPanel.classList.add('is-revealed');
    quizPanel.innerHTML =
      '<div class="teaching-quiz-answer-head">' +
        '<strong>Đáp án: ' + esc(answer.name) + '</strong>' +
        (answer.latin ? '<span class="teaching-quiz-latin">' + esc(answer.latin) + '</span>' : '') +
      '</div>' +
      (facts.length
        ? '<dl class="teaching-quiz-facts">' + facts.map(([label, val]) =>
            '<div><dt>' + esc(label) + '</dt><dd class="body-copy">' + esc(val) + '</dd></div>').join('') + '</dl>'
        : '<p>Chưa có mô tả chi tiết cho cấu trúc này trong học liệu hiện tại.</p>');
    quizPanel.hidden = false;
    if (revealBtn) revealBtn.hidden = true;
  };

  const visibleSystemForOrgan = (organ, fallbackSystem) => {
    const systems = data.systems || [];
    const primary = organ?.memberships?.find((entry) => entry.role === 'primary')?.systemId || organ?.systemId;
    return [primary, fallbackSystem].find((systemId) =>
      systems.some(({ id }) => id === systemId) && belongs(organ, systemId)) ||
      systems.find(({ id }) => belongs(organ, id))?.id;
  };

  const resolveSvgOrganAnswer = (organId, fallbackSystem) => {
    const organ = data.organs?.find((row) => row.id === organId);
    const systemId = visibleSystemForOrgan(organ, fallbackSystem || version.systemId);
    const systemName = data.systems?.find((row) => row.id === systemId)?.nameVi || '';
    let location = '';
    let role = '';
    if (version?.organId === organId) {
      location = version.location || '';
      role = version.function || version.anatomy || '';
    }
    if ((!location || !role) && Array.isArray(data.entries)) {
      const entry = data.entries.find((row) => !row.archivedAt && row.organId === organId);
      const sourceVer = entry?.published || entry?.working;
      if (sourceVer) {
        location ||= sourceVer.location || '';
        role ||= sourceVer.function || sourceVer.anatomy || '';
      }
    }
    return {
      name: organ?.nameVi || organId,
      latin: organ?.ta2?.latin || '',
      systemName,
      location: location || organ?.location || '',
      role: role || organ?.function || '',
    };
  };

  const buildOrganPartAnswer = (part, fallbackLabel = '') => {
    const posText = part?.position || '';
    const roleText = part?.role || '';
    return {
      name: part?.label || fallbackLabel,
      latin: '',
      systemName: '',
      location: posText === 'Chưa có mô tả.' ? '' : posText,
      role: roleText === 'Chưa có mô tả.' ? '' : roleText
    };
  };

  const buildAtlasPartAnswer = (part) => ({
    name: part?.labelVi || part?.key || '',
    latin: '',
    systemName: '',
    location: part?.overview?.position || '',
    role: part?.overview?.role || ''
  });

  const syncActiveQuizTarget = (mode, targetId, key, answer, promptText) => {
    if (activeQuiz?.mode !== mode || activeQuiz.targetId === targetId) return;
    if (activeQuiz.revealed) {
      resetQuiz();
      return;
    }
    if (!targetId || !answer) {
      activeQuiz = { mode, targetId: '', key: '', revealed: false, answer: null };
      renderQuizPrompt('Bộ phận đang đố đã bị bỏ chọn. Hãy bấm «Đố ngẫu nhiên 1 bộ phận» hoặc chọn lại một bộ phận trên hình.', false);
      return;
    }
    lastQuizKey = key;
    activeQuiz = { mode, targetId, key, revealed: false, answer };
    renderQuizPrompt(promptText, true);
  };

  const pick = (id, fallbackSystem) => {
    if (!lessonLink) return;
    const organ = data.organs?.find((row) => row.id === id);
    const system = visibleSystemForOrgan(organ, fallbackSystem);
    if (!system) {
      lessonLink.hidden = true;
      lessonLink.removeAttribute('href');
      return;
    }
    lessonLink.textContent = 'Mở bài ' + organ.nameVi;
    lessonLink.href = href('teacher-visual-builder', { system, organ: id }) + '#atlas-organ-document';
    lessonLink.hidden = modal.classList.contains('teaching-hide-names');
  };

  const applySvgLayers = (panel, layerIds) => {
    if (!Array.isArray(layerIds)) return;
    const inputs = panel.querySelectorAll('.body-atlas fieldset input[type="checkbox"]');
    inputs.forEach((input) => {
      const shouldCheck = layerIds.includes(input.value);
      if (input.checked !== shouldCheck) {
        input.checked = shouldCheck;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  };

  async function render(presetToApply = null) {
    const selected = display.value;
    pick();
    resetQuiz();
    lastOrganPartSummary = null;
    atlasController = null;
    organController = null;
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
            syncActiveQuizTarget(
              'svg',
              organ.id,
              'svg:' + organ.id,
              resolveSvgOrganAnswer(organ.id, system),
              'Hãy quan sát bộ phận đang được đánh dấu trên sơ đồ SVG, gọi tên và nêu chức năng chính.'
            );
          } });
      if (!panel.isConnected) return;
      panel.querySelector('fieldset')?.addEventListener('change', () => {
        const selection = [...panel.querySelectorAll('a[data-organ-id][aria-current="true"]')];
        if (!selection.some((region) => !region.closest('g[hidden]'))) {
          selection.forEach((region) => region.removeAttribute('aria-current'));
          pick();
          syncActiveQuizTarget('svg', '');
        }
      });
      if (presetToApply?.viewerType === 'svg') {
        applySvgLayers(panel, presetToApply.layers);
      }
      updateSvgTitles();
      return;
    }
    panel.innerHTML = '<p role="status">Đang mở trình xem 3D…</p>';
    try {
      const { mountAtlas, mountOrganModel } = await import('./role-viewer.js');
      if (!panel.isConnected) return;
      if (selected === 'atlas') {
        panel.classList.add('atlas');
        if (presetToApply?.viewerType === 'atlas3d') {
          seedAtlasSession(presetToApply);
        }
        atlasController = mountAtlas(panel, 'Không tải được Atlas 3D. Chọn Sơ đồ SVG để tiếp tục.', {
          ...atlasOptions,
          initialCamera: presetToApply?.viewerType === 'atlas3d' ? presetToApply.camera : null,
          onSelect: (part, visible) => {
            pick(visible ? mapped[part.key] : undefined, version.systemId);
            syncActiveQuizTarget(
              'atlas3d',
              visible ? part.key : '',
              visible ? 'atlas:' + part.key : '',
              visible ? buildAtlasPartAnswer(part) : null,
              'Hãy quan sát bộ phận đang được tô sáng trên Atlas 3D, gọi tên và nêu vai trò chính.'
            );
          }
        });
      } else {
        const entry = models[Number(selected)];
        const source = safeUrl(entry.sourceUrl);
        const credit = [entry.author, entry.license].filter(Boolean).map(esc).join(' · ');
        panel.innerHTML = modelViewer('data-teach-load') + '<div data-teach-text>' + modelOverview(entry) + '</div>' +
          (credit || source ? '<p class="media-credit">' + credit + (source
            ? ' <a href="' + esc(source) + '" target="_blank" rel="noopener noreferrer">Nguồn mô hình ↗</a>' : '') + '</p>' : '');
        const organOptions = {
          presentation,
          onSelect: (part) => {
            lastOrganPartSummary = part || null;
            pick(part?.structureId, version.systemId);
            const partId = part?.id || panel.querySelector('select[data-organ-part]')?.value || '';
            syncActiveQuizTarget(
              'organ3d',
              part ? partId : '',
              part && partId ? 'organ3d:' + selected + ':' + partId : '',
              part ? buildOrganPartAnswer(part) : null,
              'Hãy quan sát bộ phận đang được tô sáng trên mô hình 3D, gọi tên và nêu chức năng chính.'
            );
          }
        };
        if (presetToApply?.viewerType === 'organ3d') {
          if (Number.isFinite(presetToApply.spread)) organOptions.initialSpread = presetToApply.spread;
          if (presetToApply.camera) organOptions.initialCamera = presetToApply.camera;
        }
        const mountedOrgan = await mountOrganModel(panel.querySelector('.viewer'), entry, organOptions);
        if (panel.isConnected) organController = mountedOrgan;
      }
    } catch {
      if (panel.isConnected) panel.textContent = 'Không mở được trình xem 3D. Chọn Sơ đồ SVG để tiếp tục.';
    }
  }

  function startQuickQuiz() {
    setStatus('');
    const selected = display.value;

    if (selected === 'svg') {
      const links = Array.from(target.querySelectorAll('a[data-organ-id]'))
        .filter((link) => !link.closest('g[hidden]'));
      const uniqueMap = new Map();
      for (const link of links) {
        const organId = link.dataset.organId;
        if (organId && !uniqueMap.has(organId)) {
          uniqueMap.set(organId, { key: 'svg:' + organId, organId, link });
        }
      }
      const candidates = [...uniqueMap.values()];
      if (!candidates.length) {
        resetQuiz();
        setStatus('Chưa có bộ phận nào đang hiển thị trên sơ đồ SVG. Hãy bật ít nhất một hệ cơ quan để bắt đầu đố nhanh.');
        return;
      }
      const chosen = pickRandomCandidate(candidates, lastQuizKey);
      lastQuizKey = chosen.key;

      target.querySelectorAll('a[data-organ-id]').forEach((link) => {
        if (link.dataset.organId === chosen.organId) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      pick(chosen.organId, version.systemId);
      setHideState(true, true);

      activeQuiz = {
        mode: 'svg',
        targetId: chosen.organId,
        key: chosen.key,
        revealed: false,
        answer: resolveSvgOrganAnswer(chosen.organId, version.systemId)
      };
      renderQuizPrompt('Hãy quan sát bộ phận đang được đánh dấu trên sơ đồ SVG, gọi tên và nêu chức năng chính.');
      return;
    }

    if (selected === 'atlas') {
      if (!atlasController?.isReady?.()) {
        resetQuiz();
        setStatus('Atlas 3D đang tải. Vui lòng chờ tải xong rồi bấm «Đố ngẫu nhiên 1 bộ phận».');
        return;
      }
      const visibleParts = atlasController.getVisibleParts();
      if (!visibleParts.length) {
        resetQuiz();
        setStatus('Chưa có bộ phận nào đang hiển thị trên Atlas 3D. Hãy bật ít nhất một lớp giải phẫu để bắt đầu đố nhanh.');
        return;
      }
      const candidates = visibleParts.map((part) => ({ key: 'atlas:' + part.key, part }));
      const chosen = pickRandomCandidate(candidates, lastQuizKey);
      lastQuizKey = chosen.key;

      setHideState(true, true);
      activeQuiz = {
        mode: 'atlas3d',
        targetId: chosen.part.key,
        key: chosen.key,
        revealed: false,
        answer: buildAtlasPartAnswer(chosen.part)
      };
      atlasController.selectPartByKey(chosen.part.key);
      renderQuizPrompt('Hãy quan sát bộ phận đang được tô sáng trên Atlas 3D, gọi tên và nêu vai trò chính.');
      return;
    }

    // Organ 3D model
    const partSelect = target.querySelector('select[data-organ-part]');
    if (!partSelect) {
      resetQuiz();
      const stillLoading = Boolean(target.querySelector('[data-organ-stage] p[role="status"]'));
      setStatus(stillLoading
        ? 'Mô hình 3D đang tải. Vui lòng chờ tải xong rồi bấm «Đố ngẫu nhiên 1 bộ phận».'
        : 'Mô hình 3D hiện tại không có các bộ phận tách rời để đố nhanh. Hãy chọn Sơ đồ SVG hoặc mô hình cơ quan có nhiều bộ phận.');
      return;
    }

    const candidates = Array.from(partSelect.options)
      .filter((opt) => opt.value)
      .map((opt) => ({ key: 'organ3d:' + selected + ':' + opt.value, id: opt.value, label: opt.textContent.trim() }));

    if (!candidates.length) {
      resetQuiz();
      setStatus('Mô hình 3D hiện tại chưa có bộ phận hợp lệ để đố nhanh.');
      return;
    }

    const chosen = pickRandomCandidate(candidates, lastQuizKey);
    lastQuizKey = chosen.key;

    lastOrganPartSummary = null;
    setHideState(true, true);
    activeQuiz = {
      mode: 'organ3d',
      targetId: chosen.id,
      key: chosen.key,
      revealed: false,
      answer: { name: chosen.label, latin: '', systemName: '', location: '', role: '' }
    };
    partSelect.value = chosen.id;
    partSelect.dispatchEvent(new Event('change', { bubbles: true }));

    const overviewEl = target.querySelector('[data-organ-part-overview]');
    const resolvedPart = lastOrganPartSummary || {
      id: chosen.id,
      label: chosen.label,
      position: overviewEl?.querySelector('[data-organ-part-position]')?.textContent?.trim() || '',
      role: overviewEl?.querySelector('[data-organ-part-role]')?.textContent?.trim() || ''
    };
    activeQuiz = {
      mode: 'organ3d',
      targetId: resolvedPart.id || chosen.id,
      key: 'organ3d:' + selected + ':' + (resolvedPart.id || chosen.id),
      revealed: false,
      answer: buildOrganPartAnswer(resolvedPart, chosen.label)
    };
    renderQuizPrompt('Hãy quan sát bộ phận đang được tô sáng trên mô hình 3D, gọi tên và nêu chức năng chính.');
  }

  function revealQuickQuiz() {
    if (!activeQuiz?.answer) {
      setStatus('Chưa có câu đố nào đang chờ công bố đáp án.');
      return;
    }
    activeQuiz.revealed = true;
    setHideState(false, false);
    renderQuizAnswer(activeQuiz.answer);
    setStatus('');
  }

  function captureCurrentPreset() {
    const selected = display.value;
    if (selected === 'svg') {
      const layers = Array.from(target.querySelectorAll('.body-atlas fieldset input[type="checkbox"]:checked'), (el) => el.value);
      return {
        version: 1,
        lessonKey,
        viewerType: 'svg',
        viewerValue: 'svg',
        modelTitle: '',
        spread: 0,
        layers,
        atlasSex: 'male',
        camera: null,
        savedAt: new Date().toISOString()
      };
    }
    if (selected === 'atlas') {
      const atlasState = atlasController?.getState?.();
      const layers = atlasState?.layers || Array.from(target.querySelectorAll('[data-atlas-layers] input[type="checkbox"]:checked'), (el) => el.value);
      const femaleBtn = target.querySelector('[data-model="female"]');
      const atlasSex = atlasState?.sex || (femaleBtn?.getAttribute('aria-pressed') === 'true' ? 'female' : 'male');
      return {
        version: 1,
        lessonKey,
        viewerType: 'atlas3d',
        viewerValue: 'atlas',
        modelTitle: '',
        spread: 0,
        layers: [...layers],
        atlasSex,
        camera: sanitizeCamera(atlasState?.camera),
        savedAt: new Date().toISOString()
      };
    }
    const organState = organController?.getState?.();
    const slider = target.querySelector('input[data-organ-spread]');
    const rawSpread = Number.isFinite(organState?.spread) ? organState.spread : (slider ? slider.valueAsNumber : 0);
    const spread = Math.max(0, Math.min(100, Math.round(rawSpread || 0)));
    const modelEntry = models[Number(selected)];
    return {
      version: 1,
      lessonKey,
      viewerType: 'organ3d',
      viewerValue: selected,
      modelTitle: modelEntry?.title || '',
      spread,
      layers: [],
      atlasSex: 'male',
      camera: sanitizeCamera(organState?.camera),
      savedAt: new Date().toISOString()
    };
  }

  async function savePresentationView() {
    const preset = captureCurrentPreset();
    saveViewBtn.disabled = true;
    try {
      await savePreset(preset);
    } catch (error) {
      setStatus(error.message || "Chưa lưu được góc nhìn.");
      return;
    } finally {
      saveViewBtn.disabled = false;
    }
    savedPreset = preset;
    if (restoreViewBtn) restoreViewBtn.hidden = false;
    const summary = preset.viewerType === 'svg'
      ? 'Sơ đồ SVG (' + preset.layers.length + ' lớp)'
      : preset.viewerType === 'atlas3d'
        ? 'Atlas 3D (' + (preset.atlasSex === 'female' ? 'Nữ' : 'Nam') + ', ' + preset.layers.length + ' lớp)'
        : (preset.modelTitle || 'Mô hình 3D') + ' (mức phân tách ' + preset.spread + '%)';
    setStatus('Đã lưu góc nhìn trình chiếu: ' + summary + '.');
  }

  async function restorePresentationView() {
    const preset = savedPreset;
    if (!preset) {
      savedPreset = null;
      if (restoreViewBtn) restoreViewBtn.hidden = true;
      setStatus('Chưa có góc nhìn trình chiếu nào được lưu cho bài học này.');
      return;
    }
    savedPreset = preset;

    let targetValue = 'svg';
    if (preset.viewerType === 'atlas3d') {
      targetValue = 'atlas';
    } else if (preset.viewerType === 'organ3d') {
      const hasByIndex = preset.viewerValue && models[Number(preset.viewerValue)];
      if (hasByIndex) {
        targetValue = preset.viewerValue;
      } else {
        const byTitle = preset.modelTitle ? models.findIndex((m) => m.title === preset.modelTitle) : -1;
        if (byTitle >= 0) targetValue = String(byTitle);
        else if (models.length) targetValue = '0';
        else {
          setStatus('Mô hình 3D trong góc nhìn đã lưu không còn trong bài học này.');
          return;
        }
      }
    }

    if (display.value === targetValue) {
      const panel = target.firstElementChild;
      if (preset.viewerType === 'svg' && panel) {
        applySvgLayers(panel, preset.layers);
      } else if (preset.viewerType === 'atlas3d') {
        if (atlasController) {
          atlasController.applyState({
            sex: preset.atlasSex,
            layers: preset.layers,
            camera: preset.camera
          });
        } else {
          await render(preset);
        }
      } else if (preset.viewerType === 'organ3d') {
        if (organController) {
          organController.applyState({
            spread: preset.spread,
            camera: preset.camera
          });
        } else {
          await render(preset);
        }
      }
    } else {
      display.value = targetValue;
      await render(preset);
    }

    const summary = preset.viewerType === 'svg'
      ? 'Sơ đồ SVG (' + preset.layers.length + ' lớp)'
      : preset.viewerType === 'atlas3d'
        ? 'Atlas 3D (' + (preset.atlasSex === 'female' ? 'Nữ' : 'Nam') + ', ' + preset.layers.length + ' lớp)'
        : (preset.modelTitle || 'Mô hình 3D') + ' (mức phân tách ' + preset.spread + '%)';
    setStatus('Đã khôi phục góc nhìn trình chiếu: ' + summary + '.');
  }

  namesBtn.onclick = () => setHideState(!modal.classList.contains('teaching-hide-names'));
  descriptionsBtn.onclick = () => setHideState(undefined, !modal.classList.contains('teaching-hide-descriptions'));

  if (quizBtn) quizBtn.onclick = startQuickQuiz;
  if (revealBtn) revealBtn.onclick = revealQuickQuiz;
  if (saveViewBtn) saveViewBtn.onclick = savePresentationView;
  if (restoreViewBtn) restoreViewBtn.onclick = restorePresentationView;

  const close = modal.querySelector('[data-close]');
  close.textContent = presentation ? 'Thoát trình chiếu' : 'Đóng xem trước';
  modal.querySelector('.teaching-controls').prepend(close);
  display.onchange = () => {
    setStatus('');
    render();
  };
  render();
  return modal;
}
