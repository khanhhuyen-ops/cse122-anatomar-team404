import { check, newId, now } from '../api.js';
import { badge, button, date, dialog, empty, esc, feedback, href, link, option, options, select, textarea } from './role-ui.js';

const STUDY_NOTES_KEY = 'anatomar.studyNotes.v1';
const MOCK_EXAMS_KEY = 'anatomar.mockExams.v1';
const MAX_NOTE_LENGTH = 600;
const MAX_MOCK_HISTORY = 30;

function readStore(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    localStorage.removeItem(key);
    return {};
  }
}

function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const noteEntryId = (kind, targetId) => `${kind}:${targetId}`;

export function getStudyNote(userId, kind, targetId) {
  if (!userId || !kind || !targetId) return null;
  const store = readStore(STUDY_NOTES_KEY);
  const bucket = store[userId];
  if (!bucket || typeof bucket !== 'object') return null;
  return bucket[noteEntryId(kind, targetId)] || null;
}

export function listStudyNotes(userId) {
  if (!userId) return [];
  const store = readStore(STUDY_NOTES_KEY);
  const bucket = store[userId];
  if (!bucket || typeof bucket !== 'object') return [];
  return Object.values(bucket)
    .filter((entry) => entry && typeof entry === 'object' && (entry.flagged || String(entry.note || '').trim()))
    .sort((left, right) => {
      if (Boolean(right.flagged) !== Boolean(left.flagged)) return Number(Boolean(right.flagged)) - Number(Boolean(left.flagged));
      return String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
    });
}

export function saveStudyNote(userId, input) {
  if (!userId || !input?.kind || !input?.targetId) return null;
  const id = noteEntryId(input.kind, input.targetId);
  const store = readStore(STUDY_NOTES_KEY);
  const bucket = store[userId] && typeof store[userId] === 'object' ? { ...store[userId] } : {};
  const existing = bucket[id] || {};
  const note = String(input.note ?? existing.note ?? '').trim().slice(0, MAX_NOTE_LENGTH);
  const flagged = Boolean(input.flagged ?? existing.flagged);
  if (!note && !flagged) {
    delete bucket[id];
    store[userId] = bucket;
    writeStore(STUDY_NOTES_KEY, store);
    return null;
  }
  const systemIds = [...new Set([
    ...(Array.isArray(input.systemIds) ? input.systemIds : []),
    input.systemId || existing.systemId || ''
  ].filter(Boolean))];
  const entry = {
    id,
    kind: input.kind,
    targetId: input.targetId,
    systemId: input.systemId || systemIds[0] || '',
    systemIds,
    title: String(input.title || existing.title || input.targetId).trim(),
    note,
    flagged,
    updatedAt: now()
  };
  bucket[id] = entry;
  store[userId] = bucket;
  writeStore(STUDY_NOTES_KEY, store);
  return entry;
}

export function removeStudyNote(userId, id) {
  if (!userId || !id) return;
  const store = readStore(STUDY_NOTES_KEY);
  const bucket = store[userId];
  if (!bucket || typeof bucket !== 'object') return;
  delete bucket[id];
  store[userId] = bucket;
  writeStore(STUDY_NOTES_KEY, store);
}

export function studyNotePanelMarkup(entry, contextLabel = 'bài học này') {
  const flagged = Boolean(entry?.flagged);
  const note = entry?.note || '';
  const updated = entry?.updatedAt ? 'Cập nhật · ' + date(entry.updatedAt) : 'Lưu cục bộ theo tài khoản của bạn';
  return '<section class="panel study-note-panel' + (flagged ? ' is-flagged' : '') + '" data-study-note-panel>' +
    '<div class="section-heading"><div><h2>Ghi chú cá nhân &amp; Sổ tay ôn thi</h2>' +
    '<small data-study-note-meta>' + esc(updated) + '</small></div>' +
    '<div class="study-note-status">' +
    (flagged ? badge('Hay nhầm / Cần xem trước thi', 'warn') : '') +
    '</div></div>' +
    '<form class="study-note-form" data-study-note-form>' +
    textarea('Ghi chú ngắn cho ' + contextLabel, 'studyNote', note,
      'rows="3" maxlength="' + MAX_NOTE_LENGTH + '" placeholder="Ghi nhanh điểm dễ nhầm, mẹo ghi nhớ hoặc ý chính cần xem lại trước kỳ thi…"') +
    '<div class="study-note-toolbar">' +
    '<small data-study-note-count>' + note.length + '/' + MAX_NOTE_LENGTH + ' ký tự</small>' +
    '<div class="actions">' +
    button(flagged ? 'Đã gắn cờ: Hay nhầm / Cần xem trước thi' : 'Đánh dấu: Hay nhầm / Cần xem trước thi',
      'data-study-flag aria-pressed="' + flagged + '"', flagged ? 'selected' : 'secondary') +
    '<button type="submit" class="primary" data-study-save>Lưu ghi chú</button>' +
    (note ? button('Xóa ghi chú', 'data-study-clear') : '') +
    '</div></div></form></section>';
}

export function bindStudyNotePanel(root, userId, meta) {
  const panel = root.querySelector('[data-study-note-panel]');
  if (!panel || !userId) return;
  const form = panel.querySelector('[data-study-note-form]');
  const field = form?.querySelector('[name=studyNote]');
  const flagBtn = panel.querySelector('[data-study-flag]');
  const countEl = panel.querySelector('[data-study-note-count]');
  const metaEl = panel.querySelector('[data-study-note-meta]');
  const statusEl = panel.querySelector('.study-note-status');
  const actionsEl = panel.querySelector('.study-note-toolbar .actions');

  const syncUi = (saved) => {
    const flagged = Boolean(saved?.flagged);
    const note = saved?.note || '';
    panel.classList.toggle('is-flagged', flagged);
    if (flagBtn) {
      flagBtn.setAttribute('aria-pressed', String(flagged));
      flagBtn.className = flagged ? 'selected' : 'secondary';
      flagBtn.textContent = flagged
        ? 'Đã gắn cờ: Hay nhầm / Cần xem trước thi'
        : 'Đánh dấu: Hay nhầm / Cần xem trước thi';
    }
    if (statusEl) statusEl.innerHTML = flagged ? badge('Hay nhầm / Cần xem trước thi', 'warn') : '';
    if (metaEl) {
      metaEl.textContent = saved?.updatedAt
        ? 'Cập nhật · ' + date(saved.updatedAt)
        : 'Lưu cục bộ theo tài khoản của bạn';
    }
    if (countEl) countEl.textContent = (field?.value.length || 0) + '/' + MAX_NOTE_LENGTH + ' ký tự';
    let clearBtn = panel.querySelector('[data-study-clear]');
    if (note && !clearBtn && actionsEl) {
      actionsEl.insertAdjacentHTML('beforeend', button('Xóa ghi chú', 'data-study-clear'));
      clearBtn = panel.querySelector('[data-study-clear]');
      bindClear(clearBtn);
    } else if (!note && clearBtn) {
      clearBtn.remove();
    }
  };

  const bindClear = (btn) => {
    if (!btn) return;
    btn.onclick = () => {
      if (field) field.value = '';
      const flagged = flagBtn?.getAttribute('aria-pressed') === 'true';
      const saved = saveStudyNote(userId, { ...meta, note: '', flagged });
      syncUi(saved);
      feedback('Đã xóa ghi chú cá nhân.');
    };
  };

  bindClear(panel.querySelector('[data-study-clear]'));

  field?.addEventListener('input', () => {
    if (countEl) countEl.textContent = field.value.length + '/' + MAX_NOTE_LENGTH + ' ký tự';
  });

  flagBtn?.addEventListener('click', () => {
    const nextFlag = flagBtn.getAttribute('aria-pressed') !== 'true';
    const saved = saveStudyNote(userId, { ...meta, note: field?.value || '', flagged: nextFlag });
    syncUi(saved);
    feedback(nextFlag ? 'Đã thêm vào Sổ tay ôn thi (Hay nhầm / Cần xem trước thi).' : 'Đã bỏ dấu cần xem trước thi.');
  });

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const flagged = flagBtn?.getAttribute('aria-pressed') === 'true';
    const saved = saveStudyNote(userId, { ...meta, note: field?.value || '', flagged });
    if (field) field.value = saved?.note || '';
    syncUi(saved);
    feedback(saved?.note ? 'Đã lưu ghi chú vào Sổ tay ôn thi.' : 'Đã cập nhật Sổ tay ôn thi.');
  });
}

function noteOpenHref(entry) {
  if (entry.kind === 'textbook') {
    return href('student-system-view', { view: 'textbook', section: entry.targetId });
  }
  return href('student-organ-model', { system: entry.systemId || 'circulatory', organ: entry.targetId });
}

export function renderExamNotebookSection(userId, systems) {
  const entries = listStudyNotes(userId);
  const flaggedCount = entries.filter((entry) => entry.flagged).length;
  const noteCount = entries.filter((entry) => entry.note).length;
  const summaryText = entries.length
    ? flaggedCount + ' mục cần xem trước thi · ' + noteCount + ' ghi chú cá nhân'
    : 'Đánh dấu cơ quan hay nhầm hoặc ghi chú ngắn ngay trên bài cơ quan (S03) và giáo trình (S02).';
  return '<section class="panel exam-notebook-panel" id="exam-notebook" data-exam-notebook>' +
    '<div class="section-heading"><div><h2>Sổ tay ôn thi</h2><small data-notebook-summary>' + esc(summaryText) + '</small></div>' +
    '<div class="actions">' + link('student-system-view', 'Mở giáo trình', { view: 'textbook' }) + '</div></div>' +
    '<div class="exam-notebook-controls">' +
    select('Lọc theo hệ cơ quan', 'notebookSystem', option('', 'Tất cả hệ') + options(systems, '') + option('__general__', 'Chung / Giáo trình')) +
    '<div class="segmented" role="group" aria-label="Lọc sổ tay ôn thi">' +
    button('Tất cả', 'data-notebook-filter="all" aria-pressed="true"', 'selected') +
    button('Hay nhầm / Cần xem trước thi', 'data-notebook-filter="flagged" aria-pressed="false"', 'secondary') +
    button('Có ghi chú', 'data-notebook-filter="noted" aria-pressed="false"', 'secondary') +
    '</div></div>' +
    '<div class="exam-notebook-list" data-notebook-list></div></section>';
}

export function bindExamNotebookSection(root, userId, systems) {
  const container = root.querySelector('[data-exam-notebook]');
  if (!container || !userId) return;
  const systemSelect = container.querySelector('[name=notebookSystem]');
  const filterButtons = [...container.querySelectorAll('[data-notebook-filter]')];
  const listEl = container.querySelector('[data-notebook-list]');
  const summaryEl = container.querySelector('[data-notebook-summary]');
  const systemById = new Map(systems.map((entry) => [entry.id, entry.nameVi]));
  let activeFilter = 'all';

  const paintList = () => {
    const all = listStudyNotes(userId);
    const flaggedCount = all.filter((entry) => entry.flagged).length;
    const noteCount = all.filter((entry) => entry.note).length;
    if (summaryEl) {
      summaryEl.textContent = all.length
        ? flaggedCount + ' mục cần xem trước thi · ' + noteCount + ' ghi chú cá nhân'
        : 'Đánh dấu cơ quan hay nhầm hoặc ghi chú ngắn ngay trên bài cơ quan (S03) và giáo trình (S02).';
    }
    const chosenSystem = systemSelect?.value || '';
    const filtered = all.filter((entry) => {
      if (activeFilter === 'flagged' && !entry.flagged) return false;
      if (activeFilter === 'noted' && !entry.note) return false;
      if (!chosenSystem) return true;
      const entrySystems = Array.isArray(entry.systemIds) && entry.systemIds.length
        ? entry.systemIds
        : (entry.systemId ? [entry.systemId] : []);
      if (chosenSystem === '__general__') return !entrySystems.length;
      return entrySystems.includes(chosenSystem);
    });
    if (!filtered.length) {
      listEl.innerHTML = empty(all.length
        ? 'Không có mục nào khớp bộ lọc hiện tại.'
        : 'Sổ tay ôn thi đang trống. Hãy mở bài cơ quan hoặc giáo trình để thêm ghi chú hoặc gắn cờ cần xem trước thi.');
      return;
    }
    listEl.innerHTML = filtered.map((entry) => {
      const entrySystems = (Array.isArray(entry.systemIds) && entry.systemIds.length ? entry.systemIds : [entry.systemId])
        .map((id) => systemById.get(id)).filter(Boolean);
      const openLabel = entry.kind === 'textbook' ? 'Mở trang giáo trình' : 'Mở bài cơ quan';
      return '<article class="preview-item exam-notebook-item">' +
        '<div class="exam-notebook-badges">' +
        badge(entry.kind === 'textbook' ? 'Giáo trình' : 'Bài cơ quan', 'info') +
        (entrySystems.length ? badge(entrySystems.join(' · '), '') : '') +
        (entry.flagged ? badge('Hay nhầm / Cần xem trước thi', 'warn') : '') +
        '</div>' +
        '<div class="exam-notebook-body"><h3>' + esc(entry.title) + '</h3>' +
        (entry.note ? '<p class="body-copy">' + esc(entry.note) + '</p>' : '<p class="muted">Đã gắn cờ để ưu tiên ôn trước kỳ thi.</p>') +
        '<small>Cập nhật · ' + esc(date(entry.updatedAt)) + '</small></div>' +
        '<div class="actions">' +
        '<a class="button primary" href="' + esc(noteOpenHref(entry)) + '">' + esc(openLabel) + '</a>' +
        (entry.flagged ? button('Bỏ gắn cờ', 'data-notebook-unflag="' + esc(entry.id) + '"') : '') +
        button('Xóa mục', 'data-notebook-remove="' + esc(entry.id) + '"') +
        '</div></article>';
    }).join('');

    listEl.querySelectorAll('[data-notebook-unflag]').forEach((btn) => {
      btn.onclick = () => {
        const target = all.find((item) => item.id === btn.dataset.notebookUnflag);
        if (!target) return;
        saveStudyNote(userId, { ...target, flagged: false });
        paintList();
        feedback('Đã bỏ dấu cần xem trước thi.');
      };
    });
    listEl.querySelectorAll('[data-notebook-remove]').forEach((btn) => {
      btn.onclick = () => {
        removeStudyNote(userId, btn.dataset.notebookRemove);
        paintList();
        feedback('Đã xóa mục khỏi Sổ tay ôn thi.');
      };
    });
  };

  systemSelect?.addEventListener('change', paintList);
  filterButtons.forEach((btn) => {
    btn.onclick = () => {
      activeFilter = btn.dataset.notebookFilter || 'all';
      filterButtons.forEach((item) => {
        const selected = item === btn;
        item.setAttribute('aria-pressed', String(selected));
        item.className = selected ? 'selected' : 'secondary';
      });
      paintList();
    };
  });
  paintList();
}

function shuffleList(entries) {
  const copy = [...entries];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function readMockList(userId) {
  if (!userId) return [];
  const store = readStore(MOCK_EXAMS_KEY);
  return Array.isArray(store[userId]) ? store[userId] : [];
}

function writeMockList(userId, entries) {
  if (!userId) return;
  const store = readStore(MOCK_EXAMS_KEY);
  store[userId] = entries.slice(0, MAX_MOCK_HISTORY);
  writeStore(MOCK_EXAMS_KEY, store);
}

export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (!mins) return secs + ' giây';
  return secs ? mins + ' phút ' + secs + ' giây' : mins + ' phút';
}

export function listMockExams(userId) {
  const list = readMockList(userId);
  let changed = false;
  const nowMs = Date.now();
  const normalized = list.map((exam) => {
    if (exam?.status === 'open' && Number(exam.expiresAt) <= nowMs) {
      changed = true;
      return finalizeMockExam(exam, true);
    }
    return exam;
  }).filter(Boolean).sort((left, right) =>
    String(right.submittedAt || right.startedAt || '').localeCompare(String(left.submittedAt || left.startedAt || '')));
  if (changed) writeMockList(userId, normalized);
  return normalized;
}

export function getMockExam(userId, id) {
  if (!userId || !id) return null;
  return listMockExams(userId).find((entry) => entry.id === id) || null;
}

function finalizeMockExam(exam, autoSubmitted = false) {
  if (!exam || exam.status === 'submitted') return exam;
  const questions = Array.isArray(exam.questions) ? exam.questions : [];
  const answers = exam.answers && typeof exam.answers === 'object' ? exam.answers : {};
  const correct = questions.filter((question) => answers[question.id] === question.correctOptionId).length;
  const startedMs = Date.parse(exam.startedAt) || Date.now();
  const maxSeconds = Number(exam.durationMinutes || 10) * 60;
  const elapsedSeconds = autoSubmitted
    ? maxSeconds
    : Math.min(maxSeconds, Math.max(0, Math.round((Date.now() - startedMs) / 1000)));
  const timestamp = now();
  return {
    ...exam,
    status: 'submitted',
    autoSubmitted: Boolean(autoSubmitted),
    submittedAt: timestamp,
    updatedAt: timestamp,
    result: { correct, total: questions.length, elapsedSeconds }
  };
}

export function createMockExam(userId, { systemIds, systemNames, questionCount, durationMinutes, pool }) {
  const chosenSystems = [...new Set((Array.isArray(systemIds) ? systemIds : []).filter(Boolean))];
  check(chosenSystems.length > 0, 422, 'Chọn ít nhất một hệ cơ quan để tạo đề thi thử.');
  const allowedCounts = [10, 15, 20];
  const count = allowedCounts.includes(Number(questionCount)) ? Number(questionCount) : 10;
  const minutes = allowedCounts.includes(Number(durationMinutes)) ? Number(durationMinutes) : 10;
  const candidates = (Array.isArray(pool) ? pool : []).filter((entry) => chosenSystems.includes(entry.systemId));
  check(candidates.length > 0, 422, 'Không có câu hỏi đã xuất bản nào trong các hệ cơ quan đã chọn.');
  const selected = shuffleList(candidates).slice(0, Math.min(count, candidates.length)).map((question) => ({
    ...question,
    options: shuffleList(question.options).map((item, idx) => ({
      ...item,
      displayLetter: String.fromCharCode(65 + idx)
    }))
  }));
  const startedAt = now();
  const labelSystems = (Array.isArray(systemNames) && systemNames.length)
    ? (systemNames.length <= 2 ? systemNames.join(', ') : systemNames.slice(0, 2).join(', ') + ' +' + (systemNames.length - 2))
    : chosenSystems.length + ' hệ cơ quan';
  const exam = {
    id: 'mock.' + newId(),
    mode: 'mock',
    studentId: userId,
    title: 'Thi thử tổng hợp · ' + labelSystems,
    systemIds: chosenSystems,
    systemNames: Array.isArray(systemNames) ? systemNames : [],
    requestedCount: count,
    durationMinutes: minutes,
    startedAt,
    updatedAt: startedAt,
    expiresAt: Date.now() + minutes * 60_000,
    submittedAt: null,
    autoSubmitted: false,
    status: 'open',
    index: 0,
    answers: {},
    questions: selected,
    result: null
  };
  const existing = listMockExams(userId);
  writeMockList(userId, [exam, ...existing]);
  return exam;
}

export function updateMockExam(userId, id, index, questionId, optionId) {
  const list = readMockList(userId);
  const pos = list.findIndex((entry) => entry?.id === id);
  check(pos >= 0, 404, 'Không tìm thấy lượt thi thử.');
  const exam = { ...list[pos], answers: { ...(list[pos].answers || {}) } };
  check(exam.status === 'open', 409, 'Bài thi thử đã nộp.');
  check(Number.isInteger(index) && index >= 0 && index < exam.questions.length, 422, 'Câu hỏi không hợp lệ.');
  if (questionId) {
    const question = exam.questions.find((item) => item.id === questionId);
    check(question?.options.some((item) => item.id === optionId), 422, 'Phương án không hợp lệ.');
    exam.answers[questionId] = optionId;
  }
  exam.index = index;
  exam.updatedAt = now();
  list[pos] = exam;
  writeMockList(userId, list);
  return exam;
}

export function submitMockExam(userId, id, autoSubmitted = false) {
  const list = readMockList(userId);
  const pos = list.findIndex((entry) => entry?.id === id);
  check(pos >= 0, 404, 'Không tìm thấy lượt thi thử.');
  if (list[pos].status === 'submitted') return list[pos];
  const finalized = finalizeMockExam(list[pos], autoSubmitted);
  list[pos] = finalized;
  writeMockList(userId, list);
  return finalized;
}

function organCompareRecord(data, organId, source) {
  const organ = (data?.organs || []).find((entry) => entry.id === organId);
  const lesson = (data?.lessons || []).find((entry) => entry.organId === organId);
  if (!organ || !lesson) return null;
  const systemById = new Map((data?.systems || []).map((entry) => [entry.id, entry.nameVi]));
  const systemIds = [...new Set([
    ...(Array.isArray(organ.systemIds) ? organ.systemIds : []),
    lesson.systemId || ''
  ].filter(Boolean))];
  const primarySystemId = lesson.systemId || systemIds[0] || 'circulatory';
  const systemNames = systemIds.map((id) => systemById.get(id)).filter(Boolean);
  const isPublishedLesson = !String(lesson.id || '').startsWith('fallback.lesson.');
  return {
    organId: organ.id,
    nameVi: lesson.title || organ.nameVi,
    scientificName: lesson.scientificName || organ.ta2?.latin || 'Chưa cập nhật',
    primarySystemId,
    systemNames: systemNames.length ? systemNames : ['Chưa phân hệ'],
    location: lesson.location || 'Đang cập nhật',
    anatomy: lesson.anatomy || lesson.descriptionVi || organ.descriptionVi || 'Đang cập nhật',
    functionText: lesson.function || 'Đang cập nhật',
    isPublishedLesson,
    href: href('student-organ-model', { system: primarySystemId, organ: organ.id, source })
  };
}

function buildCompareOptions(records, selectedId) {
  const published = records.filter((entry) => entry.isPublishedLesson);
  const catalog = records.filter((entry) => !entry.isPublishedLesson);
  const renderGroup = (label, items) => items.length
    ? '<optgroup label="' + esc(label) + '">' + items.map((entry) =>
        option(entry.organId, entry.nameVi + ' (' + entry.systemNames[0] + ')', selectedId)).join('') + '</optgroup>'
    : '';
  return renderGroup('Học liệu đã xuất bản', published) + renderGroup('Cơ quan công khai khác', catalog);
}

export function openOrganCompareDialog(data, initialOrganId = '', { source } = {}) {
  const seen = new Set();
  const records = (data?.lessons || [])
    .map((lesson) => organCompareRecord(data, lesson.organId, source))
    .filter((entry) => {
      if (!entry || seen.has(entry.organId)) return false;
      seen.add(entry.organId);
      return true;
    })
    .sort((left, right) => {
      if (left.isPublishedLesson !== right.isPublishedLesson) return Number(right.isPublishedLesson) - Number(left.isPublishedLesson);
      return left.nameVi.localeCompare(right.nameVi, 'vi');
    });

  if (records.length < 2) {
    dialog('So sánh 2 cơ quan', empty('Cần ít nhất 2 cơ quan đã xuất bản để so sánh song song.'));
    return;
  }

  const defaultFirst = records.some((entry) => entry.organId === initialOrganId)
    ? initialOrganId
    : records[0].organId;
  const defaultSecond = (records.find((entry) => entry.organId !== defaultFirst) || records[0]).organId;

  const body = '<p class="muted">Chọn 2 cơ quan bất kỳ để đối chiếu trực quan song song các thông tin giải phẫu và mở nhanh bài học S03.</p>' +
    '<div class="compare-picker">' +
    select('Cơ quan 1', 'compareFirst', buildCompareOptions(records, defaultFirst)) +
    select('Cơ quan 2', 'compareSecond', buildCompareOptions(records, defaultSecond)) +
    button('Đổi vị trí', 'data-compare-swap') +
    '</div>' +
    '<div class="compare-result" data-compare-result></div>';

  const modal = dialog('So sánh nhanh 2 cơ quan', body);
  modal.classList.add('compare-dialog');

  const firstSelect = modal.querySelector('[name=compareFirst]');
  const secondSelect = modal.querySelector('[name=compareSecond]');
  const swapBtn = modal.querySelector('[data-compare-swap]');
  const resultEl = modal.querySelector('[data-compare-result]');
  const byId = new Map(records.map((entry) => [entry.organId, entry]));

  const renderTable = () => {
    const left = byId.get(firstSelect?.value);
    const right = byId.get(secondSelect?.value);
    if (!left || !right) {
      resultEl.innerHTML = empty('Không tải được thông tin cơ quan để đối chiếu.');
      return;
    }
    const sameWarning = left.organId === right.organId
      ? '<p class="notice">Bạn đang chọn cùng một cơ quan. Hãy chọn thêm một cơ quan khác để đối chiếu song song.</p>'
      : '';
    const rows = [
      ['Tên khoa học', '<em>' + esc(left.scientificName) + '</em>', '<em>' + esc(right.scientificName) + '</em>'],
      ['Hệ cơ quan', left.systemNames.map((name) => badge(name, 'info')).join(' '), right.systemNames.map((name) => badge(name, 'info')).join(' ')],
      ['Vị trí giải phẫu', '<span class="body-copy">' + esc(left.location) + '</span>', '<span class="body-copy">' + esc(right.location) + '</span>'],
      ['Cấu tạo', '<span class="body-copy">' + esc(left.anatomy) + '</span>', '<span class="body-copy">' + esc(right.anatomy) + '</span>'],
      ['Chức năng', '<span class="body-copy">' + esc(left.functionText) + '</span>', '<span class="body-copy">' + esc(right.functionText) + '</span>'],
      ['Học liệu chi tiết (S03)',
        '<a class="button primary" href="' + esc(left.href) + '">Mở S03 · ' + esc(left.nameVi) + '</a>',
        '<a class="button primary" href="' + esc(right.href) + '">Mở S03 · ' + esc(right.nameVi) + '</a>']
    ];
    resultEl.innerHTML = sameWarning +
      '<div class="compare-table-wrap"><table class="compare-table">' +
      '<thead><tr><th scope="col">Tiêu chí</th>' +
      '<th scope="col">' + esc(left.nameVi) + (left.isPublishedLesson ? ' ' + badge('Đã xuất bản', 'good') : '') + '</th>' +
      '<th scope="col">' + esc(right.nameVi) + (right.isPublishedLesson ? ' ' + badge('Đã xuất bản', 'good') : '') + '</th></tr></thead>' +
      '<tbody>' + rows.map(([criterion, colA, colB]) =>
        '<tr><th scope="row">' + esc(criterion) + '</th>' +
        '<td data-organ="' + esc(left.nameVi) + '">' + colA + '</td>' +
        '<td data-organ="' + esc(right.nameVi) + '">' + colB + '</td></tr>'
      ).join('') + '</tbody></table></div>';
  };

  firstSelect?.addEventListener('change', renderTable);
  secondSelect?.addEventListener('change', renderTable);
  swapBtn?.addEventListener('click', () => {
    if (!firstSelect || !secondSelect) return;
    const prev = firstSelect.value;
    firstSelect.value = secondSelect.value;
    secondSelect.value = prev;
    renderTable();
  });
  renderTable();
}
