import { getCloudAccessToken } from '../services/auth-service.js';

const PUBLISHED_ORIGIN = 'https://vtkh.cloud';
const PUBLISHED_RAG_API_URL = 'https://zqxwkgvnrnyigdegsqsn.supabase.co/functions/v1/rag-api';
const STORAGE_API_URL_KEY = 'anatomar.rag.apiUrl';
const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const DEFAULT_LOCAL_API_URL = 'http://127.0.0.1:8000';
const DEFAULT_ASK_TIMEOUT_MS = 30000;
const DEFAULT_HEALTH_TIMEOUT_MS = 5000;
export const MAX_QUESTION_LENGTH = 500;

export class RagApiError extends Error {
  constructor(type, message, options = {}) {
    super(message);
    this.name = 'RagApiError';
    this.type = type;
    this.status = options.status ?? null;
    this.retryAfter = options.retryAfter ?? null;
    this.cause = options.cause ?? null;
  }
}

function normalizeBaseUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

function configuredRagBaseUrl() {
  return normalizeBaseUrl(globalThis.window?.ANATOMAR_RAG_API_URL) ||
    (globalThis.location?.origin === PUBLISHED_ORIGIN ? PUBLISHED_RAG_API_URL : '');
}

export function getHostedRagApiBaseUrl() {
  const base = configuredRagBaseUrl();
  try {
    const url = new URL(base);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) {
      return base;
    }
  } catch {
    // An absent or invalid deployment URL cannot receive a Cloud session.
  }
  return '';
}

export function getRagApiBaseUrl() {
  const configured = configuredRagBaseUrl();
  if (configured) return configured;

  try {
    if (typeof localStorage !== 'undefined') {
      const fromStorage = normalizeBaseUrl(localStorage.getItem(STORAGE_API_URL_KEY));
      if (fromStorage) return fromStorage;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }

  if (typeof location !== 'undefined') {
    if (LOCAL_DEV_HOSTS.has(location.hostname) || location.protocol === 'file:') {
      return DEFAULT_LOCAL_API_URL;
    }
  }

  return '';
}

function buildEndpoint(path) {
  const base = getRagApiBaseUrl();
  return base ? `${base}${path}` : path;
}

function createTimeoutSignal(timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup() {
      clearTimeout(timerId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };
}

function parsePositiveInt(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = Number.parseInt(value.trim(), 10);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function parsePositiveIntArray(value) {
  if (!Array.isArray(value)) return [];
  const unique = [];
  const seen = new Set();
  for (const item of value) {
    const parsed = parsePositiveInt(item);
    if (parsed !== null && !seen.has(parsed)) {
      seen.add(parsed);
      unique.push(parsed);
    }
  }
  return unique.sort((a, b) => a - b);
}

export function ragSourceUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    // Older sources can contain PDF page numbers only.
  }
  return null;
}

function validateSource(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const citationId = parsePositiveInt(raw.citation_id) ?? (index + 1);
  const pdfPages = parsePositiveIntArray(raw.pdf_pages);
  const pdfPage = parsePositiveInt(raw.pdf_page) ?? pdfPages[0] ?? null;
  const url = ragSourceUrl(raw.source_url);

  if (pdfPage === null && !url) {
    return null;
  }

  const printedPages = parsePositiveIntArray(raw.printed_pages);
  const printedPage = parsePositiveInt(raw.printed_page) ?? printedPages[0] ?? null;

  const documentTitle = typeof raw.document_title === 'string' && raw.document_title.trim()
    ? raw.document_title.trim()
    : 'Giải phẫu người';

  const chapter = typeof raw.chapter === 'string' && raw.chapter.trim()
    ? raw.chapter.trim()
    : null;

  const excerpt = typeof raw.excerpt === 'string'
    ? raw.excerpt.trim()
    : '';

  const chunkId = typeof raw.chunk_id === 'string' && raw.chunk_id.trim()
    ? raw.chunk_id.trim()
    : null;

  const score = typeof raw.score === 'number' && Number.isFinite(raw.score)
    ? raw.score
    : null;

  return {
    citation_id: citationId,
    chunk_id: chunkId,
    document_id: typeof raw.document_id === 'string' ? raw.document_id : null,
    document_title: documentTitle,
    source_url: url,
    chapter,
    pdf_page: pdfPage,
    pdf_pages: pdfPages.length ? pdfPages : (pdfPage !== null ? [pdfPage] : []),
    printed_page: printedPage,
    printed_pages: printedPages.length ? printedPages : (printedPage !== null ? [printedPage] : []),
    excerpt,
    score
  };
}

function validateAskResponse(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new RagApiError('invalid_response', 'Phản hồi từ máy chủ không hợp lệ.');
  }

  const rawAnswer = typeof payload.answer === 'string' ? payload.answer.trim() : '';
  const rawStatus = typeof payload.status === 'string' ? payload.status.trim() : '';

  let status;
  if (rawStatus === 'answered' || rawStatus === 'insufficient_evidence') {
    status = rawStatus;
  } else if (typeof payload.sufficient_evidence === 'boolean') {
    status = payload.sufficient_evidence ? 'answered' : 'insufficient_evidence';
  } else if (rawAnswer) {
    status = 'answered';
  } else {
    throw new RagApiError('invalid_response', 'Phản hồi thiếu trạng thái hoặc nội dung câu trả lời.');
  }

  if (status === 'answered' && !rawAnswer) {
    throw new RagApiError('invalid_response', 'Phản hồi không chứa nội dung câu trả lời.');
  }

  if (payload.sources !== undefined && !Array.isArray(payload.sources)) {
    throw new RagApiError('invalid_response', 'Danh sách nguồn tham khảo không hợp lệ.');
  }

  const rawSources = Array.isArray(payload.sources) ? payload.sources : [];
  const sources = [];
  for (let i = 0; i < rawSources.length; i += 1) {
    const validated = validateSource(rawSources[i], i);
    if (validated) {
      sources.push(validated);
    }
  }

  sources.sort((a, b) => a.citation_id - b.citation_id);

  const latencyMs = typeof payload.latency_ms === 'number' && Number.isFinite(payload.latency_ms)
    ? payload.latency_ms
    : null;

  return {
    status,
    answer: rawAnswer,
    sources,
    latencyMs
  };
}

export async function askAnatomyRag(question, { signal, timeoutMs = DEFAULT_ASK_TIMEOUT_MS, history, mode = 'demo' } = {}) {
  const trimmed = typeof question === 'string' ? question.trim() : '';
  if (!trimmed) {
    throw new RagApiError('invalid_request', 'Vui lòng nhập câu hỏi.');
  }
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    throw new RagApiError('invalid_request', `Câu hỏi không được vượt quá ${MAX_QUESTION_LENGTH} ký tự.`);
  }

  const base = getRagApiBaseUrl();
  const hosted = base && base === getHostedRagApiBaseUrl();
  const cloudSession = hosted && mode === 'cloud';
  const accessToken = cloudSession ? getCloudAccessToken() : null;
  if (cloudSession && !accessToken) {
    throw new RagApiError('invalid_session', 'Vui lòng đăng nhập lại Bản Cloud để hỏi trợ lý giải phẫu.', { status: 401 });
  }

  const timer = createTimeoutSignal(timeoutMs, signal);

  try {
    let response;
    try {
      const body = { question: trimmed };
      if (hosted) body.mode = mode;
      if (Array.isArray(history) && history.length) {
        const cleanHistory = history
          .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content.trim())
          .slice(-6)
          .map((t) => ({ role: t.role, content: t.content.trim().slice(0, MAX_QUESTION_LENGTH) }));
        if (cleanHistory.length) body.history = cleanHistory;
      }
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      response = await fetch(`${base}/api/rag/ask`, {
        method: 'POST',
        headers,
        redirect: accessToken ? 'error' : 'follow',
        body: JSON.stringify(body),
        signal: timer.signal
      });
    } catch (error) {
      if (timer.didTimeout()) {
        throw new RagApiError('timeout', 'Yêu cầu quá thời gian chờ.', { cause: error });
      }
      if (signal?.aborted || error?.name === 'AbortError') {
        throw new RagApiError('aborted', 'Yêu cầu đã bị hủy.', { cause: error });
      }
      throw new RagApiError('offline', 'Không thể kết nối đến máy chủ trợ lý giải phẫu.', { cause: error });
    }

    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      throw new RagApiError('rate_limit', 'Quá nhiều yêu cầu trong thời gian ngắn.', {
        status: 429,
        retryAfter
      });
    }

    if (response.status === 408 || response.status === 504) {
      throw new RagApiError('timeout', 'Máy chủ phản hồi quá thời gian chờ.', {
        status: response.status
      });
    }

    if (!response.ok) {
      let detail = '';
      try {
        const errBody = await response.json();
        if (errBody && typeof errBody.detail === 'string') {
          detail = errBody.detail.trim();
        }
      } catch {
        // Ignore unparseable error body.
      }
      throw new RagApiError('server_error', detail || 'Máy chủ trợ lý giải phẫu gặp sự cố.', {
        status: response.status
      });
    }

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new RagApiError('invalid_response', 'Không thể đọc dữ liệu JSON từ máy chủ.', {
        status: response.status,
        cause: error
      });
    }

    return validateAskResponse(payload);
  } finally {
    timer.cleanup();
  }
}

export async function checkRagHealth({ signal, timeoutMs = DEFAULT_HEALTH_TIMEOUT_MS } = {}) {
  const timer = createTimeoutSignal(timeoutMs, signal);

  try {
    const response = await fetch(buildEndpoint('/api/rag/health'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: timer.signal
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 'unhealthy',
        httpStatus: response.status
      };
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, status: 'invalid_response', httpStatus: response.status };
    }

    if (!payload || typeof payload !== 'object') {
      return { ok: false, status: 'invalid_response', httpStatus: response.status };
    }

    return {
      ok: payload.status === 'ok' || payload.status === 'healthy' || payload.ready === true,
      status: typeof payload.status === 'string' ? payload.status : 'unknown',
      indexReady: Boolean(payload.index_loaded ?? payload.index_ready ?? payload.ready ?? false),
      documentCount: typeof payload.document_count === 'number' ? payload.document_count : null,
      chunkCount: typeof payload.chunk_count === 'number' ? payload.chunk_count : null
    };
  } catch (error) {
    if (timer.didTimeout()) {
      return { ok: false, status: 'timeout' };
    }
    if (signal?.aborted || error?.name === 'AbortError') {
      return { ok: false, status: 'aborted' };
    }
    return { ok: false, status: 'offline' };
  } finally {
    timer.cleanup();
  }
}
