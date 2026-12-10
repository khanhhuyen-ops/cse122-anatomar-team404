import { badge, button, esc, feedback, filterText } from './role-ui.js';

const OPTION_IDS = ['A', 'B', 'C', 'D'];
const UTF8_BOM = '\uFEFF';

const KIND_META = {
  quiz: {
    noun: 'câu hỏi',
    title: 'Nhập câu hỏi trắc nghiệm hàng loạt (CSV / JSON)',
    filePrefix: 'mau-cau-hoi-trac-nghiem-anatomar',
    columnsHint: 'Cột CSV: promptVi, optionA, optionB, optionC, optionD, correctAnswer (A/B/C/D, 1–4 hoặc nội dung), explanationVi, organId (tùy chọn).',
    csvHeaders: ['promptVi', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanationVi', 'organId'],
    sampleRows: [
      {
        promptVi: 'Buồng tim nào có thành cơ dày nhất để bơm máu giàu oxy vào động mạch chủ?',
        optionA: 'Tâm nhĩ phải',
        optionB: 'Tâm thất phải',
        optionC: 'Tâm nhĩ trái',
        optionD: 'Tâm thất trái',
        correctAnswer: 'D',
        explanationVi: 'Tâm thất trái bơm máu đi toàn bộ vòng tuần hoàn lớn, nên thành cơ dày gấp khoảng ba lần tâm thất phải.',
        organId: 'organ.heart'
      },
      {
        promptVi: 'Van nào nằm giữa tâm nhĩ trái và tâm thất trái giúp ngăn máu chảy ngược?',
        optionA: 'Van ba lá',
        optionB: 'Van hai lá',
        optionC: 'Van động mạch phổi',
        optionD: 'Van động mạch chủ',
        correctAnswer: 'B',
        explanationVi: 'Van nhĩ-thất trái (van hai lá) đóng lại khi tâm thất trái co bóp, ngăn máu trào ngược về tâm nhĩ trái.',
        organId: 'organ.heart'
      },
      {
        promptVi: 'Mạch máu nào dẫn máu giàu oxy trực tiếp rời khỏi tâm thất trái đi nuôi cơ thể?',
        optionA: 'Động mạch chủ',
        optionB: 'Tĩnh mạch chủ trên',
        optionC: 'Động mạch phổi',
        optionD: 'Tĩnh mạch phổi',
        correctAnswer: 'A',
        explanationVi: 'Động mạch chủ xuất phát từ tâm thất trái, phân nhánh cung cấp máu giàu oxy cho các mô và cơ quan.',
        organId: ''
      }
    ]
  },
  flash: {
    noun: 'thẻ ghi nhớ',
    title: 'Nhập thẻ ghi nhớ hàng loạt (CSV / JSON)',
    filePrefix: 'mau-the-ghi-nho-anatomar',
    columnsHint: 'Cột CSV: front (mặt trước), back (mặt sau), organId (mã cơ quan, tùy chọn).',
    csvHeaders: ['front', 'back', 'organId'],
    sampleRows: [
      {
        front: 'Tâm thất trái có chức năng chính là gì?',
        back: 'Bơm máu giàu oxy qua van động mạch chủ vào động mạch chủ để đi nuôi toàn bộ cơ thể.',
        organId: 'organ.heart'
      },
      {
        front: 'Van hai lá (van nhĩ-thất trái) nằm ở vị trí nào?',
        back: 'Nằm giữa tâm nhĩ trái và tâm thất trái, chỉ cho máu chảy một chiều từ nhĩ trái xuống thất trái.',
        organId: 'organ.heart'
      },
      {
        front: 'Vách liên thất ngăn cách hai buồng tim nào?',
        back: 'Ngăn cách tâm thất phải và tâm thất trái, giữ máu giàu oxy không trộn lẫn với máu nghèo oxy.',
        organId: ''
      }
    ]
  }
};

export function normalizeImportKind(kind) {
  const key = String(kind ?? '').trim().toLowerCase();
  if (key === 'quiz' || key === 'questions') return 'quiz';
  if (key === 'flash' || key === 'flashcard' || key === 'flashcards' || key === 'cards') return 'flash';
  throw new Error('Loại dữ liệu nhập không hợp lệ (chỉ hỗ trợ "quiz" hoặc "flash").');
}

function normalizeKey(name) {
  return filterText(String(name ?? '').replace(/^\uFEFF/, ''))
    .replace(/[^a-z0-9]+/g, '');
}

function pickField(record, aliases) {
  if (!record || typeof record !== 'object') return '';
  const map = new Map();
  for (const [k, v] of Object.entries(record)) {
    const nk = normalizeKey(k);
    if (!map.has(nk)) map.set(nk, v);
  }
  for (const alias of aliases) {
    const nk = normalizeKey(alias);
    if (map.has(nk)) {
      const val = map.get(nk);
      if (val !== undefined && val !== null) return val;
    }
  }
  return '';
}

function asTrimmedText(value) {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

export function escapeCsvCell(value) {
  const text = String(value ?? '');
  if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

export function buildSampleCsv(kind) {
  const normalized = normalizeImportKind(kind);
  const meta = KIND_META[normalized];
  const lines = [
    meta.csvHeaders.map(escapeCsvCell).join(','),
    ...meta.sampleRows.map((row) => meta.csvHeaders.map((header) => escapeCsvCell(row[header] ?? '')).join(','))
  ];
  return UTF8_BOM + lines.join('\r\n') + '\r\n';
}

export function buildSampleJson(kind) {
  const normalized = normalizeImportKind(kind);
  const meta = KIND_META[normalized];
  if (normalized === 'quiz') {
    return JSON.stringify({
      questions: meta.sampleRows.map((row) => ({
        organId: row.organId,
        promptVi: row.promptVi,
        options: [
          { id: 'A', label: row.optionA },
          { id: 'B', label: row.optionB },
          { id: 'C', label: row.optionC },
          { id: 'D', label: row.optionD }
        ],
        correctOptionId: row.correctAnswer,
        explanationVi: row.explanationVi
      }))
    }, null, 2) + '\n';
  }
  return JSON.stringify({
    cards: meta.sampleRows.map((row) => ({
      organId: row.organId,
      front: row.front,
      back: row.back
    }))
  }, null, 2) + '\n';
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSampleCsv(kind) {
  const normalized = normalizeImportKind(kind);
  const meta = KIND_META[normalized];
  triggerDownload(meta.filePrefix + '.csv', buildSampleCsv(normalized), 'text/csv;charset=utf-8');
}

export function downloadSampleJson(kind) {
  const normalized = normalizeImportKind(kind);
  const meta = KIND_META[normalized];
  triggerDownload(meta.filePrefix + '.json', buildSampleJson(normalized), 'application/json;charset=utf-8');
}

/**
 * RFC-4180 compliant CSV parser with UTF-8 BOM stripping, quoted fields,
 * escaped double quotes (""), embedded newlines, CRLF/LF/CR handling,
 * blank-line skipping, and accurate 1-based physical line tracking.
 */
export function parseCsv(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '');
  if (!source.trim()) {
    return { headers: [], rows: [], error: 'Tệp CSV trống, không có dữ liệu để nhập.' };
  }

  const records = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;
  let atCellStart = true;
  let closedQuote = false;
  let rowError = '';

  function finishRow() {
    row.push(cell);
    if (rowError || row.some((value) => value.trim())) records.push({ lineNumber: rowStartLine, cells: row, error: rowError });
    row = [];
    cell = '';
    atCellStart = true;
    closedQuote = false;
    rowError = '';
  }

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
          closedQuote = true;
        }
      } else {
        if (ch === '\r') {
          cell += '\n';
          if (source[i + 1] === '\n') i++;
          line++;
        } else {
          if (ch === '\n') line++;
          cell += ch;
        }
      }
      continue;
    }

    if (atCellStart && ch === '"') {
      inQuotes = true;
      atCellStart = false;
      continue;
    }
    if (ch === ',') {
      row.push(cell);
      cell = '';
      atCellStart = true;
      closedQuote = false;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      finishRow();
      line++;
      rowStartLine = line;
      continue;
    }
    if (closedQuote || ch === '"') rowError = 'Dấu ngoặc kép trong ô CSV chưa đúng định dạng';
    cell += ch;
    atCellStart = false;
  }

  if (inQuotes) {
    return {
      headers: [],
      rows: [],
      error: 'Dòng ' + rowStartLine + ': Dấu ngoặc kép (") chưa được đóng đúng chuẩn CSV.'
    };
  }

  finishRow();

  if (!records.length) {
    return { headers: [], rows: [], error: 'Tệp CSV trống, không có dữ liệu để nhập.' };
  }

  const headers = records[0].cells.map((header) => header.replace(/^\uFEFF/, '').trim());
  const names = headers.map(normalizeKey).filter(Boolean);
  if (records[0].error || !names.length || new Set(names).size !== names.length) {
    return { headers: [], rows: [], error: 'Dòng tiêu đề CSV không hợp lệ.' };
  }

  const rows = records.slice(1).map((record) => ({
    lineNumber: record.lineNumber,
    raw: Object.fromEntries(headers.flatMap((header, index) => header ? [[header, record.cells[index] ?? '']] : [])),
    error: record.error || (record.cells.slice(headers.length).some((cell) => cell.trim()) ? 'Số ô vượt quá số cột của tệp CSV' : '')
  }));

  if (!rows.length) {
    return { headers, rows: [], error: 'Tệp CSV chỉ có dòng tiêu đề, chưa có dòng dữ liệu nào.' };
  }

  return { headers, rows, error: '' };
}

export function parseJsonImport(text, kind) {
  const normalized = normalizeImportKind(kind);
  const source = String(text ?? '').replace(/^\uFEFF/, '').trim();
  if (!source) {
    return { rows: [], error: 'Tệp JSON trống, không có dữ liệu để nhập.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    return { rows: [], error: 'Tệp JSON không hợp lệ: ' + (err?.message || 'lỗi cú pháp') + '.' };
  }

  let list = null;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const keys = normalized === 'quiz'
      ? ['questions', 'cauHoi', 'items', 'data']
      : ['cards', 'flashcards', 'the', 'items', 'data'];
    const found = pickField(parsed, keys);
    if (Array.isArray(found)) list = found;
  }

  if (!Array.isArray(list)) {
    const expected = normalized === 'quiz'
      ? 'mảng JSON ([...]) hoặc đối tượng có trường "questions"'
      : 'mảng JSON ([...]) hoặc đối tượng có trường "cards"';
    return { rows: [], error: 'Cấu trúc JSON không đúng. Cần ' + expected + '.' };
  }

  if (!list.length) {
    return { rows: [], error: 'Danh sách dữ liệu trong tệp JSON đang trống.' };
  }

  return {
    rows: list.map((item, index) => ({ lineNumber: index + 1, raw: item })),
    error: ''
  };
}

function organBelongsToSystem(organ, systemId) {
  if (!organ || organ.archivedAt) return false;
  if (!systemId) return true;
  if (Array.isArray(organ.memberships)) {
    return organ.memberships.some((entry) =>
      entry.systemId === systemId && ['primary', 'functional'].includes(entry.role));
  }
  return organ.systemId === systemId;
}

function resolveOrganId(rawOrgan, organs, systemId, rowErrors) {
  const input = asTrimmedText(rawOrgan);
  if (!input) return '';
  if (!Array.isArray(organs) || !organs.length) return input;

  const exactId = organs.find((organ) => organ.id === input && !organ.archivedAt);
  if (exactId) {
    if (systemId && !organBelongsToSystem(exactId, systemId)) {
      rowErrors.push('Mã cơ quan «' + input + '» không thuộc hệ cơ quan đang chọn');
      return input;
    }
    return exactId.id;
  }

  const needle = filterText(input);
  const byName = organs.find((organ) =>
    !organ.archivedAt && (
      filterText(organ.nameVi || '') === needle ||
      filterText(organ.ta2?.latin || '') === needle
    ));
  if (byName) {
    if (systemId && !organBelongsToSystem(byName, systemId)) {
      rowErrors.push('Cơ quan «' + input + '» không thuộc hệ cơ quan đang chọn');
      return byName.id;
    }
    return byName.id;
  }

  rowErrors.push('Không tìm thấy cơ quan «' + input + '» trong danh mục');
  return input;
}

function extractQuizOptions(raw, rowErrors) {
  const rawOptions = pickField(raw, ['options', 'choices', 'phuongAn', 'cacPhuongAn', 'answers']);
  if (Array.isArray(rawOptions)) {
    if (rawOptions.length !== OPTION_IDS.length) rowErrors.push('Danh sách phương án phải có đúng 4 mục');
    const byId = new Map();
    rawOptions.slice(0, OPTION_IDS.length).forEach((item, index) => {
      if (typeof item === 'string' || typeof item === 'number') {
        const id = OPTION_IDS[index];
        if (byId.has(id)) rowErrors.push('Trùng mã phương án ' + id);
        byId.set(id, { id, label: asTrimmedText(item), regionId: '' });
      } else if (item && typeof item === 'object') {
        const rawId = asTrimmedText(pickField(item, ['id', 'key', 'letter', 'ma'])).toUpperCase();
        const id = rawId || OPTION_IDS[index];
        if (!OPTION_IDS.includes(id) || byId.has(id)) {
          rowErrors.push('Mã phương án ' + id + ' không hợp lệ hoặc bị trùng');
          return;
        }
        byId.set(id, {
          id,
          label: asTrimmedText(pickField(item, ['label', 'text', 'value', 'noiDung', 'ten'])),
          regionId: asTrimmedText(pickField(item, ['regionId', 'region', 'vung', 'maVung']))
        });
      }
    });
    return OPTION_IDS.map((id) => byId.get(id) || { id, label: '', regionId: '' });
  }

  return OPTION_IDS.map((id) => {
    const lower = id.toLowerCase();
    const label = asTrimmedText(pickField(raw, [
      'option' + id, 'choice' + id, 'answer' + id, 'phuongAn' + id, 'dapAn' + id,
      'phuong an ' + lower, 'dap an ' + lower, lower
    ]));
    const regionId = asTrimmedText(pickField(raw, [
      'region' + id, 'regionId' + id, 'vung' + id, 'vung ' + lower
    ]));
    return { id, label, regionId };
  });
}

function resolveCorrectOptionId(rawAnswer, options) {
  const text = asTrimmedText(rawAnswer);
  if (!text) return '';
  const upper = text.toUpperCase();
  if (OPTION_IDS.includes(upper)) return upper;

  const letterMatch = upper.match(/^(?:PHUONG\s*AN\s*|DAP\s*AN\s*|OPTION\s*)?([ABCD])(?:[.):\s]|$)/);
  if (letterMatch && OPTION_IDS.includes(letterMatch[1])) return letterMatch[1];

  if (/^[1-4]$/.test(text)) return OPTION_IDS[Number(text) - 1];

  const lower = text.toLowerCase();
  const matchedByLabel = options.find((opt) => opt.label && opt.label.toLowerCase() === lower);
  if (matchedByLabel) return matchedByLabel.id;

  return '';
}

function validateQuizRow(raw, options = {}) {
  const rowErrors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      data: null,
      errors: ['Định dạng mục không hợp lệ (cần đối tượng dữ liệu)']
    };
  }

  const rawKind = asTrimmedText(pickField(raw, ['kind', 'type', 'kieu', 'kieuCauHoi', 'loai'])).toLowerCase();
  const questionKind = rawKind === 'svg' ? 'svg' : rawKind === 'model3d' ? 'model3d' : 'choice';

  if (questionKind === 'model3d') {
    rowErrors.push('Dùng trình soạn để chọn cấu trúc cho câu hỏi định vị 3D');
  } else if (rawKind && !['choice', 'svg'].includes(rawKind)) {
    rowErrors.push('Kiểu câu hỏi phải là «choice» hoặc «svg»');
  }

  const promptVi = asTrimmedText(pickField(raw, [
    'promptVi', 'prompt', 'question', 'cauHoi', 'cau hoi', 'noiDung', 'noi dung', 'noi dung cau hoi'
  ]));
  const explanationVi = asTrimmedText(pickField(raw, [
    'explanationVi', 'explanation', 'giaiThich', 'giai thich', 'giaiThichDapAn', 'giai thich dap an'
  ]));
  const rawCorrect = pickField(raw, [
    'correctOptionId', 'correctAnswer', 'correct', 'answer', 'dapAnDung', 'dap an dung', 'dapAn', 'dap an'
  ]);
  const rawOrgan = pickField(raw, ['organId', 'organ', 'coQuan', 'co quan', 'maCoQuan', 'ma co quan']);

  const extractedOptions = extractQuizOptions(raw, rowErrors);
  const nonEmptyOptions = extractedOptions.filter((opt) => opt.label);
  const missingLetters = extractedOptions.filter((opt) => !opt.label).map((opt) => opt.id);

  if (!promptVi) {
    rowErrors.push('Thiếu nội dung câu hỏi');
  }

  if (nonEmptyOptions.length < 2) {
    rowErrors.push('Cần đủ 4 phương án A, B, C, D (hiện có ' + nonEmptyOptions.length + ' phương án)');
  } else if (missingLetters.length > 0) {
    rowErrors.push('Thiếu phương án ' + missingLetters.join(', ') + ' (cần đủ 4 phương án A, B, C, D)');
  } else {
    const distinct = new Set(extractedOptions.map((opt) => opt.label.toLowerCase()));
    if (distinct.size < 4) {
      rowErrors.push('Các phương án A, B, C, D không được trùng nhau');
    }
  }

  const correctOptionId = resolveCorrectOptionId(rawCorrect, extractedOptions);
  if (!asTrimmedText(rawCorrect)) {
    rowErrors.push('Thiếu đáp án đúng (cần A, B, C hoặc D)');
  } else if (!correctOptionId) {
    rowErrors.push('Đáp án đúng phải là A, B, C, D (hoặc 1–4, hoặc khớp nội dung phương án)');
  }

  if (!explanationVi) {
    rowErrors.push('Thiếu giải thích đáp án');
  }

  let organId = resolveOrganId(rawOrgan, options.organs, options.systemId, rowErrors);

  const normalizedOptions = extractedOptions.map((opt) => (
    questionKind === 'svg'
      ? { id: opt.id, label: opt.label, regionId: opt.regionId }
      : { id: opt.id, label: opt.label }
  ));

  if (questionKind === 'svg') {
    const regions = normalizedOptions.map((opt) => opt.regionId);
    const missingRegions = normalizedOptions.filter((opt) => !opt.regionId).map((opt) => opt.id);
    if (missingRegions.length) {
      rowErrors.push('Câu hỏi định vị SVG thiếu mã vùng cho phương án ' + missingRegions.join(', '));
    } else if (new Set(regions).size < 4) {
      rowErrors.push('Câu hỏi định vị SVG cần 4 vùng khác nhau');
    } else if (options.svgRegionIds instanceof Set) {
      const invalidRegions = regions.filter((id) => !options.svgRegionIds.has(id) ||
        options.organs && !options.organs.some((organ) => !organ.archivedAt && organ.id === id));
      if (invalidRegions.length) {
        rowErrors.push('Mã vùng SVG không hợp lệ: ' + invalidRegions.join(', '));
      }
    }
    const correctRegion = normalizedOptions.find((opt) => opt.id === correctOptionId)?.regionId || '';
    if (correctRegion) {
      organId = resolveOrganId(correctRegion, options.organs, options.systemId, rowErrors);
    }
  }

  const draftItem = {
    organId,
    kind: questionKind === 'svg' ? 'svg' : 'choice',
    promptVi,
    explanationVi,
    correctOptionId,
    options: normalizedOptions
  };

  return { data: draftItem, errors: rowErrors };
}

function validateFlashcardRow(raw, options = {}) {
  const rowErrors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      data: null,
      errors: ['Định dạng mục không hợp lệ (cần đối tượng dữ liệu)']
    };
  }

  const front = asTrimmedText(pickField(raw, [
    'front', 'question', 'term', 'matTruoc', 'mat truoc', 'cauHoi', 'cau hoi', 'khaiNiem', 'khai niem'
  ]));
  const back = asTrimmedText(pickField(raw, [
    'back', 'answer', 'definition', 'matSau', 'mat sau', 'dapAn', 'dap an', 'dinhNghia', 'dinh nghia', 'giaiThich', 'giai thich'
  ]));
  const rawOrgan = pickField(raw, ['organId', 'organ', 'coQuan', 'co quan', 'maCoQuan', 'ma co quan']);

  if (!front) rowErrors.push('Thiếu nội dung mặt trước');
  if (!back) rowErrors.push('Thiếu nội dung mặt sau');

  const organId = resolveOrganId(rawOrgan, options.organs, options.systemId, rowErrors);

  return {
    data: { organId, front, back },
    errors: rowErrors
  };
}

function detectFormat(text, fileName = '', format = 'auto') {
  if (format === 'csv' || format === 'json') return format;
  const lower = String(fileName ?? '').trim().toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.csv')) return 'csv';
  const trimmed = String(text ?? '').replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
  return 'csv';
}

export function parseAndValidateImport(kind, text, options = {}) {
  const normalizedKind = normalizeImportKind(kind);
  const format = detectFormat(text, options.fileName, options.format);
  const parsed = format === 'json' ? parseJsonImport(text, normalizedKind) : parseCsv(text);

  if (parsed.error) {
    return {
      kind: normalizedKind,
      format,
      fileError: parsed.error,
      validRows: [],
      errors: [parsed.error],
      rows: []
    };
  }

  if (format === 'csv') {
    const normalizedHeaders = new Set((parsed.headers || []).map(normalizeKey));
    const expectedAny = normalizedKind === 'quiz'
      ? ['promptvi', 'prompt', 'question', 'cauhoi', 'noidung', 'noidungcauhoi', 'optiona', 'a']
      : ['front', 'mattruoc', 'question', 'term', 'back', 'matsau', 'answer', 'definition'];
    if (!expectedAny.some((key) => normalizedHeaders.has(key))) {
      const fileError = 'Tiêu đề cột CSV không khớp định dạng ' + KIND_META[normalizedKind].noun + '. ' + KIND_META[normalizedKind].columnsHint;
      return {
        kind: normalizedKind,
        format,
        fileError,
        validRows: [],
        errors: [fileError],
        rows: []
      };
    }
  }

  const validator = normalizedKind === 'quiz' ? validateQuizRow : validateFlashcardRow;
  const labelPrefix = format === 'csv' ? 'Dòng' : 'Mục';

  const rows = [];
  const validRows = [];
  const allErrors = [];

  for (const item of parsed.rows) {
    const { data, errors: rowErrors } = item.error ? { data: null, errors: [item.error] } : validator(item.raw, options);
    const sourceLabel = labelPrefix + ' ' + item.lineNumber;
    const messages = rowErrors.map((msg) => sourceLabel + ': ' + msg);
    const status = rowErrors.length === 0 ? 'valid' : 'error';

    rows.push({
      lineNumber: item.lineNumber,
      sourceLabel,
      raw: item.raw,
      data,
      status,
      errors: rowErrors,
      messages
    });

    if (status === 'valid') {
      validRows.push(data);
    } else {
      allErrors.push(...messages);
    }
  }

  return {
    kind: normalizedKind,
    format,
    fileError: '',
    validRows,
    errors: allErrors,
    rows
  };
}

function summarizeOptions(options = []) {
  return options.map((opt) => opt.id + ': ' + (opt.label || '—')).join(' · ');
}

function renderPreviewTable(kind, result) {
  if (!result || !result.rows.length) return '';
  if (kind === 'quiz') {
    const body = result.rows.map((row) => {
      const item = row.data || {};
      const statusBadge = row.status === 'valid'
        ? badge('Hợp lệ', 'good')
        : badge('Lỗi', 'bad');
      const detail = row.status === 'valid'
        ? '<small>' + esc(item.explanationVi || '') + (item.organId ? ' · ' + esc(item.organId) : '') + '</small>'
        : '<div class="form-message import-row-error">' +
          row.errors.map((err) => '<div>' + esc(err) + '</div>').join('') + '</div>';
      return '<tr>' +
        '<th scope="row">' + esc(row.sourceLabel) + '</th>' +
        '<td>' + statusBadge + '</td>' +
        '<td>' + esc(item.promptVi || '—') + '</td>' +
        '<td><small>' + esc(summarizeOptions(item.options)) + '</small></td>' +
        '<td>' + (item.correctOptionId ? badge(item.correctOptionId, 'info') : '—') + '</td>' +
        '<td>' + detail + '</td>' +
        '</tr>';
    }).join('');
    return '<div class="teaching-table" tabindex="0" role="region" aria-label="Xem trước câu hỏi nhập">' +
      '<table><thead><tr>' +
      '<th scope="col">Vị trí</th>' +
      '<th scope="col">Trạng thái</th>' +
      '<th scope="col">Câu hỏi</th>' +
      '<th scope="col">Phương án A–D</th>' +
      '<th scope="col">Đáp án</th>' +
      '<th scope="col">Chi tiết / Lỗi</th>' +
      '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  const body = result.rows.map((row) => {
    const item = row.data || {};
    const statusBadge = row.status === 'valid'
      ? badge('Hợp lệ', 'good')
      : badge('Lỗi', 'bad');
    const detail = row.status === 'valid'
      ? '<small>Sẵn sàng thêm vào bản nháp</small>'
      : '<div class="form-message import-row-error">' +
        row.errors.map((err) => '<div>' + esc(err) + '</div>').join('') + '</div>';
    return '<tr>' +
      '<th scope="row">' + esc(row.sourceLabel) + '</th>' +
      '<td>' + statusBadge + '</td>' +
      '<td>' + esc(item.front || '—') + '</td>' +
      '<td>' + esc(item.back || '—') + '</td>' +
      '<td>' + esc(item.organId || '—') + '</td>' +
      '<td>' + detail + '</td>' +
      '</tr>';
  }).join('');

  return '<div class="teaching-table" tabindex="0" role="region" aria-label="Xem trước thẻ nhập">' +
    '<table><thead><tr>' +
    '<th scope="col">Vị trí</th>' +
    '<th scope="col">Trạng thái</th>' +
    '<th scope="col">Mặt trước</th>' +
    '<th scope="col">Mặt sau</th>' +
    '<th scope="col">Cơ quan</th>' +
    '<th scope="col">Chi tiết / Lỗi</th>' +
    '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function buildPanelMarkup(kind, existingCount) {
  const meta = KIND_META[kind];
  const existingNote = existingCount > 0
    ? ' Bản đang soạn có ' + existingCount + ' ' + meta.noun + '. Các mục hợp lệ sẽ được thêm vào cuối danh sách.'
    : '';
  return '<p class="muted">' + esc(meta.columnsHint + existingNote) + '</p>' +
    '<div class="actions import-samples">' +
    button('Tải tệp mẫu (.csv)', 'data-download-csv') +
    button('Tải tệp mẫu (.json)', 'data-download-json') +
    '</div>' +
    '<label>Chọn tệp dữ liệu (.csv hoặc .json)' +
    '<input type="file" name="importFile" accept=".csv,.json,text/csv,application/json">' +
    '</label>' +
    '<p class="form-message" role="alert" data-import-error hidden></p>' +
    '<div data-import-summary class="actions" hidden></div>' +
    '<p class="muted" role="status" aria-live="polite" data-import-status></p>' +
    '<div data-import-preview></div>' +
    '<div class="actions">' + button('Đóng', 'data-import-close') +
    button('Thêm vào bản nháp', 'data-import-confirm disabled', 'primary') + '</div>';
}

function bindImportWorkspace(container, kind, options, onClose) {
  const meta = KIND_META[kind];
  let currentResult = null;
  let fileRead = 0;

  const fileInput = container.querySelector('[name=importFile]');
  const errorBox = container.querySelector('[data-import-error]');
  const summaryBox = container.querySelector('[data-import-summary]');
  const statusBox = container.querySelector('[data-import-status]');
  const previewBox = container.querySelector('[data-import-preview]');
  const confirmBtn = container.querySelector('[data-import-confirm]');
  const closeBtn = container.querySelector('[data-import-close]');

  container.querySelector('[data-download-csv]').onclick = () => {
    downloadSampleCsv(kind);
    statusBox.textContent = 'Đã tải tệp mẫu CSV (UTF-8 cho Excel).';
  };
  container.querySelector('[data-download-json]').onclick = () => {
    downloadSampleJson(kind);
    statusBox.textContent = 'Đã tải tệp mẫu JSON.';
  };

  function updateView(result) {
    currentResult = result;
    errorBox.hidden = true;
    errorBox.textContent = '';

    if (!result || result.fileError) {
      errorBox.textContent = result?.fileError || '';
      errorBox.hidden = !errorBox.textContent;
      summaryBox.hidden = true;
      summaryBox.innerHTML = '';
      previewBox.innerHTML = '';
      statusBox.textContent = '';
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Thêm vào bản nháp';
      return;
    }

    const total = result.rows.length;
    const validCount = result.validRows.length;
    const errorCount = total - validCount;

    summaryBox.innerHTML =
      badge('Tổng số dòng: ' + total) +
      badge('Hợp lệ: ' + validCount, validCount ? 'good' : '') +
      badge('Lỗi: ' + errorCount, errorCount ? 'bad' : '');
    summaryBox.hidden = false;

    statusBox.textContent = 'Đã kiểm tra ' + total + ' dòng: ' + validCount + ' hợp lệ, ' + errorCount + ' lỗi.' +
      (errorCount ? ' Chỉ các dòng hợp lệ được thêm vào bản nháp.' : '');

    previewBox.innerHTML = renderPreviewTable(kind, result);
    confirmBtn.disabled = validCount === 0;
    confirmBtn.textContent = 'Thêm ' + validCount + ' ' + meta.noun + ' hợp lệ vào bản nháp';
  }

  fileInput.onchange = async () => {
    const requestId = ++fileRead;
    const file = fileInput.files?.[0];
    updateView(null);
    if (!file) return;
    statusBox.textContent = 'Đang đọc và kiểm tra tệp «' + file.name + '»…';
    try {
      const text = await file.text();
      if (requestId !== fileRead || !container.open) return;
      const result = parseAndValidateImport(kind, text, {
        fileName: file.name,
        organs: options.organs,
        systemId: options.systemId,
        svgRegionIds: options.svgRegionIds
      });
      updateView(result);
    } catch {
      if (requestId !== fileRead || !container.open) return;
      updateView({ fileError: 'Không thể đọc tệp đã chọn. Hãy chọn tệp CSV hoặc JSON khác.' });
    }
  };

  confirmBtn.onclick = () => {
    if (!currentResult || !currentResult.validRows.length) return;
    confirmBtn.disabled = true;
    try {
      const payload = currentResult.validRows;
      const focus = options.onImport(payload);
      feedback('Đã thêm ' + payload.length + ' ' + meta.noun + ' vào bản đang soạn.');
      onClose(focus);
    } catch (err) {
      errorBox.textContent = err?.message || 'Không thể thêm dữ liệu vào bản nháp.';
      errorBox.hidden = false;
      confirmBtn.disabled = false;
    }
  };

  closeBtn.onclick = () => onClose();
}

export function openBulkImportDialog(kind, options = {}) {
  const normalizedKind = normalizeImportKind(kind);
  const meta = KIND_META[normalizedKind];
  const previous = document.activeElement;
  const modal = document.createElement('dialog');
  const titleId = 'bulk-import-title-' + Date.now();
  modal.className = 'bulk-import-dialog';
  modal.setAttribute('aria-labelledby', titleId);
  modal.innerHTML = '<div><h2 id="' + titleId + '">' + esc(meta.title) + '</h2>' +
    buildPanelMarkup(normalizedKind, options.existingCount) + '</div>';

  document.body.append(modal);
  let focusAfterClose;
  modal.addEventListener('close', () => {
    modal.remove();
    if (focusAfterClose) focusAfterClose();
    else if (previous?.isConnected) previous.focus();
  });

  bindImportWorkspace(modal, normalizedKind, options, (focus) => {
    focusAfterClose = focus;
    modal.close();
  });
  modal.showModal();
  modal.querySelector('[data-download-csv]')?.focus();
  return modal;
}
