import { bodyAtlasMarkup, mountBodyAtlas } from './body-atlas.js';
import { isModelResource, modelOverview, modelViewer } from './organ-model-media.js';
import { safeUrl } from './role-content.js';
import { button, dialog, esc, href, option, select } from './role-ui.js';

const mapped = { heart: 'organ.heart', lung_l: 'organ.lung-left', lung_r: 'organ.lung-right', liver: 'organ.liver',
  stomach: 'organ.stomach', kidney_l: 'organ.kidney-left', kidney_r: 'organ.kidney-right',
  brain: 'organ.brain', aorta: 'vessel.aorta' };

const PRESET_KEY_PREFIX = 'anatomar.teaching.preset.v1:';
const ATLAS_SESSION_KEY = 'anatomar.atlas.v1';

function buildLessonKey(version) {
  if (version?.contentId) return String(version.contentId);
  if (version?.organId) return 'organ:' + String(version.organId);
  if (version?.id) return String(version.id);
  if (version?.systemId) return 'system:' + String(version.systemId);
  return 'default';
}

function readPreset(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!['svg', 'atlas3d', 'organ3d'].includes(parsed.viewerType)) return null;
    return {
      version: 1,
      lessonKey: typeof parsed.lessonKey === 'string' ? parsed.lessonKey : '',
      viewerType: parsed.viewerType,
      viewerValue: typeof parsed.viewerValue === 'string' ? parsed.viewerValue : '',
      modelTitle: typeof parsed.modelTitle === 'string' ? parsed.modelTitle : '',
      spread: Number.isFinite(Number(parsed.spread)) ? Math.max(0, Math.min(100, Math.round(Number(parsed.spread)))) : 0,
      layers: Array.isArray(parsed.layers) ? parsed.layers.filter((id) => typeof id === 'string') : [],
      atlasSex: parsed.atlasSex === 'female' ? 'female' : 'male',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : ''
    };
  } catch {
    return null;
  }
}

function writePreset(storageKey, preset) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(preset));
    return true;
  } catch {
    return false;
  }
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

  const lessonKey = buildLessonKey(version);
  const presetStorageKey = PRESET_KEY_PREFIX + lessonKey;
  let savedPreset = readPreset(presetStorageKey);

  const presentationControls = presentation
    ? button('Đố ngẫu nhiên 1 bộ phận', 'data-teach-quiz', 'primary') +
      button('Công bố đáp án', 'data-teach-reveal hidden', 'selected') +
      button('Lưu góc nhìn trình chiếu', 'data-teach-save-view') +
      button('Khôi phục góc nhìn đã lưu', 'data-teach-restore-view' + (savedPreset ? '' : ' hidden'))
    : '';

  const modal = dialog(version.title, '<div class="actions teaching-controls">' +
    select('Nội dung trình chiếu', 'viewer', option('svg', 'Sơ đồ SVG') + option('atlas', 'Atlas 3D toàn thân') +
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

  let activeQuiz = null;
  let lastQuizKey = '';
  let lastOrganPartSummary = null;
  let lastAtlasPart = null;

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

  const renderQuizPrompt = (promptText) => {
    if (!quizPanel) return;
    quizPanel.classList.remove('is-revealed');
    quizPanel.innerHTML = '<strong>Đố nhanh tại lớp</strong><p>' + esc(promptText) + '</p>';
    quizPanel.hidden = false;
    if (revealBtn) revealBtn.hidden = false;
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

  const resolveSvgOrganAnswer = (organId, fallbackSystem) => {
    const organ = data.organs?.find((row) => row.id === organId);
    const systemId = organ?.memberships?.find((entry) => entry.role === 'primary')?.systemId || fallbackSystem || version.systemId;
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
      location,
      role
    };
  };

  const pick = (id, fallbackSystem) => {
    if (!lessonLink) return;
    const organ = data.organs?.find((row) => row.id === id);
    const system = organ?.memberships.find((entry) => entry.role === 'primary')?.systemId || fallbackSystem;
    lessonLink.hidden = !organ || !system;
    if (lessonLink.hidden) return;
    lessonLink.textContent = 'Mở bài ' + organ.nameVi;
    lessonLink.href = href('teacher-visual-builder', { system, organ: id });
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

  const applyAtlasState = (panel, preset) => {
    const layerPanel = panel.querySelector('[data-atlas-layers]');
    if (!layerPanel || layerPanel.disabled) return false;
    if (Array.isArray(preset.layers)) {
      layerPanel.querySelectorAll('input[type="checkbox"]').forEach((input) => {
        input.checked = preset.layers.includes(input.value);
      });
      layerPanel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const targetSex = preset.atlasSex === 'female' ? 'female' : 'male';
    const sexBtn = panel.querySelector('[data-model="' + targetSex + '"]');
    if (sexBtn && sexBtn.getAttribute('aria-pressed') !== 'true') {
      sexBtn.click();
    }
    return true;
  };

  const applyOrganSpread = (panel, spread) => {
    const slider = panel.querySelector('input[data-organ-spread]');
    if (!slider) return false;
    const clamped = Math.max(0, Math.min(100, Math.round(Number(spread) || 0)));
    slider.value = String(clamped);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  };

  async function render(presetToApply = null) {
    const selected = display.value;
    if (lessonLink) lessonLink.hidden = true;
    resetQuiz();
    lastOrganPartSummary = null;
    lastAtlasPart = null;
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
      if (!panel.isConnected) return;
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
        mountAtlas(panel, 'Không tải được Atlas 3D. Chọn Sơ đồ SVG để tiếp tục.', {
          onSelect: (part) => {
            lastAtlasPart = part || null;
            pick(mapped[part?.key], version.systemId);
            if (activeQuiz?.mode === 'atlas-manual' && part) {
              activeQuiz = {
                mode: 'atlas-manual',
                key: 'atlas:' + part.key,
                answer: {
                  name: part.labelVi || part.key,
                  latin: '',
                  systemName: '',
                  location: part.overview?.position || '',
                  role: part.overview?.role || ''
                }
              };
              renderQuizPrompt('Đã chọn một bộ phận trên Atlas 3D. Hãy mời sinh viên gọi tên và nêu vai trò chính, sau đó bấm «Công bố đáp án».');
            }
          }
        });
      } else {
        const entry = models[Number(selected)];
        panel.innerHTML = modelViewer('data-teach-load') + '<div data-teach-text>' + modelOverview(entry) + '</div>';
        const organOptions = {
          presentation,
          onSelect: (part) => {
            lastOrganPartSummary = part || null;
            pick(part?.structureId, version.systemId);
          }
        };
        if (presetToApply?.viewerType === 'organ3d' && Number.isFinite(presetToApply.spread)) {
          organOptions.initialSpread = presetToApply.spread;
        }
        await mountOrganModel(panel.querySelector('.viewer'), entry, organOptions);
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
        key: chosen.key,
        answer: resolveSvgOrganAnswer(chosen.organId, version.systemId)
      };
      renderQuizPrompt('Hãy quan sát bộ phận đang được đánh dấu trên sơ đồ SVG, gọi tên và nêu chức năng chính.');
      return;
    }

    if (selected === 'atlas') {
      setHideState(true, true);
      if (lastAtlasPart) {
        activeQuiz = {
          mode: 'atlas-manual',
          key: 'atlas:' + lastAtlasPart.key,
          answer: {
            name: lastAtlasPart.labelVi || lastAtlasPart.key,
            latin: '',
            systemName: '',
            location: lastAtlasPart.overview?.position || '',
            role: lastAtlasPart.overview?.role || ''
          }
        };
        renderQuizPrompt('Đã bật chế độ ẩn tên và mô tả cho bộ phận đang chọn trên Atlas 3D. Bấm «Công bố đáp án» khi sẵn sàng.');
      } else {
        activeQuiz = { mode: 'atlas-manual', key: '', answer: null };
        if (revealBtn) revealBtn.hidden = true;
        if (quizPanel) {
          quizPanel.classList.remove('is-revealed');
          quizPanel.innerHTML = '<strong>Đố nhanh trên Atlas 3D</strong><p>Atlas 3D toàn thân chưa hỗ trợ chọn ngẫu nhiên tự động. Đã bật ẩn tên và mô tả — hãy bấm chọn trực tiếp một bộ phận trên mô hình, hoặc chuyển sang Sơ đồ SVG / Mô hình cơ quan 3D để đố ngẫu nhiên.</p>';
          quizPanel.hidden = false;
        }
      }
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
    partSelect.value = chosen.id;
    partSelect.dispatchEvent(new Event('change', { bubbles: true }));

    const overviewEl = target.querySelector('[data-organ-part-overview]');
    const posText = lastOrganPartSummary?.position || overviewEl?.querySelector('[data-organ-part-position]')?.textContent?.trim() || '';
    const roleText = lastOrganPartSummary?.role || overviewEl?.querySelector('[data-organ-part-role]')?.textContent?.trim() || '';
    const nameText = lastOrganPartSummary?.label || chosen.label;

    activeQuiz = {
      mode: 'organ3d',
      key: chosen.key,
      answer: {
        name: nameText,
        latin: '',
        systemName: '',
        location: posText === 'Chưa có mô tả.' ? '' : posText,
        role: roleText === 'Chưa có mô tả.' ? '' : roleText
      }
    };
    renderQuizPrompt('Hãy quan sát bộ phận đang được tô sáng trên mô hình 3D, gọi tên và nêu chức năng chính.');
  }

  function revealQuickQuiz() {
    if (!activeQuiz?.answer) {
      setStatus('Chưa có câu đố nào đang chờ công bố đáp án.');
      return;
    }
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
        savedAt: new Date().toISOString()
      };
    }
    if (selected === 'atlas') {
      const layers = Array.from(target.querySelectorAll('[data-atlas-layers] input[type="checkbox"]:checked'), (el) => el.value);
      const femaleBtn = target.querySelector('[data-model="female"]');
      const atlasSex = femaleBtn?.getAttribute('aria-pressed') === 'true' ? 'female' : 'male';
      return {
        version: 1,
        lessonKey,
        viewerType: 'atlas3d',
        viewerValue: 'atlas',
        modelTitle: '',
        spread: 0,
        layers,
        atlasSex,
        savedAt: new Date().toISOString()
      };
    }
    const slider = target.querySelector('input[data-organ-spread]');
    const spread = slider ? Math.max(0, Math.min(100, Math.round(slider.valueAsNumber || 0))) : 0;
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
      savedAt: new Date().toISOString()
    };
  }

  function savePresentationView() {
    const preset = captureCurrentPreset();
    if (!writePreset(presetStorageKey, preset)) {
      setStatus('Không thể lưu góc nhìn do trình duyệt đang chặn bộ nhớ cục bộ (localStorage).');
      return;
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
    const preset = readPreset(presetStorageKey);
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
      } else if (preset.viewerType === 'atlas3d' && panel) {
        if (!applyAtlasState(panel, preset)) {
          await render(preset);
        }
      } else if (preset.viewerType === 'organ3d' && panel) {
        if (!applyOrganSpread(panel, preset.spread)) {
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

  function toggle(control, key, noun) {
    control.onclick = () => {
      const hidden = modal.classList.toggle(key);
      control.setAttribute('aria-pressed', String(hidden));
      control.textContent = (hidden ? 'Hiện ' : 'Ẩn ') + noun;
      if (key === 'teaching-hide-names') updateSvgTitles();
    };
  }
  toggle(namesBtn, 'teaching-hide-names', 'tên cấu trúc');
  toggle(descriptionsBtn, 'teaching-hide-descriptions', 'mô tả');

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
