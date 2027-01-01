import { interfaceIcon } from './icons.js';
import { textbook, textbookSections } from './textbook.js';
import { askAnatomyRag, MAX_QUESTION_LENGTH, ragSourceUrl } from './rag-api.js';

const STORAGE_PREFIX = 'anatomar.rag.chat.v1:';
const MAX_STORED_MESSAGES = 40;

const INSUFFICIENT_EVIDENCE_MESSAGE =
  'Hiện tại chưa tìm thấy đủ thông tin trong giáo trình để trả lời chính xác câu hỏi này.';
const UNAVAILABLE_MESSAGE =
  'Trợ lý giải phẫu hiện chưa khả dụng. Vui lòng thử lại sau.';

const SUGGESTED_QUESTIONS = [
  'Tim có cấu tạo như thế nào?',
  'Phổi có chức năng gì?',
  'Trình bày cấu tạo của thận.',
  'Hệ thần kinh gồm những thành phần nào?'
];

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

function escapeHtml(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
}

function botGlyph() {
  return (
    '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
    '<path d="M8 10h2l1.2-2.4L13 12.4 14.2 10H16"/>' +
    '</svg>'
  );
}

function sendGlyph() {
  return (
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M22 2 11 13"/>' +
    '<path d="m22 2-7 20-4-9-9-4Z"/>' +
    '</svg>'
  );
}

function copyGlyph() {
  return (
    '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>' +
    '<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>' +
    '</svg>'
  );
}

function externalLinkGlyph() {
  return (
    '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M15 3h6v6"/>' +
    '<path d="M10 14 21 3"/>' +
    '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' +
    '</svg>'
  );
}

export function buildTextbookPdfUrl(pdfPage) {
  const page = Number(pdfPage);
  if (!Number.isInteger(page) || page < 1 || page > textbook.pages) {
    return null;
  }
  const chapter = textbookSections.find(({ pdfFrom, pdfTo }) => page >= pdfFrom && page <= pdfTo);
  const url = new URL('../../pages/student-system-view.html', import.meta.url);
  url.search = new URLSearchParams({ view: 'textbook', ...(chapter ? { section: chapter.id } : {}), pdfPage: String(page) });
  return url.href;
}

function formatInlineMarkdown(escapedText, messageId, validCitationIds) {
  let html = escapedText.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  if (validCitationIds && validCitationIds.size > 0) {
    html = html.replace(/\[(\d+)\]/g, (match, numStr) => {
      const num = Number.parseInt(numStr, 10);
      if (!validCitationIds.has(num)) return match;
      return (
        `<button type="button" class="rag-cite-ref" data-cite-jump="${escapeHtml(messageId)}:${num}" ` +
        `aria-label="Xem nguồn tham khảo số ${num}">[${num}]</button>`
      );
    });
  }

  return html;
}

export function renderSafeMarkdown(rawText, messageId = '', validCitationIds = new Set()) {
  const escaped = escapeHtml(rawText).replace(/\r\n?/g, '\n').trim();
  if (!escaped) return '';

  const lines = escaped.split('\n');
  const blocks = [];
  let paragraphLines = [];
  let listType = null;
  let listItems = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    const content = paragraphLines
      .map((line) => formatInlineMarkdown(line, messageId, validCitationIds))
      .join('<br>');
    blocks.push(`<p>${content}</p>`);
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const tag = listType === 'ol' ? 'ol' : 'ul';
    const itemsHtml = listItems
      .map((item) => `<li>${formatInlineMarkdown(item, messageId, validCitationIds)}</li>`)
      .join('');
    blocks.push(`<${tag}>${itemsHtml}</${tag}>`);
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const level = headingMatch[1].length;
      const tag = level === 1 ? 'h3' : 'h4';
      blocks.push(`<${tag} class="rag-md-heading">${formatInlineMarkdown(headingMatch[2], messageId, validCitationIds)}</${tag}>`);
      continue;
    }

    const ulMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      listItems.push(ulMatch[1]);
      continue;
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(olMatch[1]);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushList();

  return blocks.join('');
}

function deduplicateSources(sources) {
  if (!Array.isArray(sources) || !sources.length) return [];
  const seenContent = new Set();
  const seenIds = new Set();
  const result = [];

  for (const source of sources) {
    if (!source || typeof source !== 'object') continue;
    const id = Number(source.citation_id);
    if (!Number.isInteger(id) || id < 1 || seenIds.has(id)) continue;

    const fingerprint = `${source.source_url || source.pdf_page || ''}|${source.chapter || ''}|${(source.excerpt || '').slice(0, 120)}`;
    if (seenContent.has(fingerprint)) continue;

    seenIds.add(id);
    seenContent.add(fingerprint);
    result.push(source);
  }

  return result.sort((a, b) => a.citation_id - b.citation_id);
}

function formatPageRange(singlePage, pageArray) {
  const valid = Array.isArray(pageArray)
    ? pageArray.filter((n) => Number.isInteger(n) && n > 0)
    : [];

  if (valid.length >= 2) {
    const first = valid[0];
    const last = valid[valid.length - 1];
    if (first !== last) return `${first}–${last}`;
  }
  if (Number.isInteger(singlePage) && singlePage > 0) {
    return String(singlePage);
  }
  return null;
}

const SESSION_STORAGE_KEY = 'anatomar.session.v1';

function getSessionStamp() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return 'none';
    const parsed = JSON.parse(raw);
    return typeof parsed?.createdAt === 'string' && parsed.createdAt ? parsed.createdAt : 'active';
  } catch {
    return 'active';
  }
}

function storageKey(userId) {
  return `${STORAGE_PREFIX}${userId}:${getSessionStamp()}`;
}

function pruneStaleSessionHistory(currentKey) {
  try {
    const toDelete = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX) && key !== currentKey) {
        toDelete.push(key);
      }
    }
    for (const key of toDelete) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }
}

function loadHistory(userId) {
  if (!userId) return [];
  try {
    const key = storageKey(userId);
    pruneStaleSessionHistory(key);
    const raw = sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.role === 'string')
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function saveHistory(userId, messages) {
  if (!userId) return;
  try {
    const persistable = messages
      .filter((msg) => msg.kind !== 'loading')
      .slice(-MAX_STORED_MESSAGES);
    if (!persistable.length) {
      sessionStorage.removeItem(storageKey(userId));
    } else {
      sessionStorage.setItem(storageKey(userId), JSON.stringify(persistable));
    }
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

export function clearRagChatSession(userId) {
  try {
    const prefix = userId ? `${STORAGE_PREFIX}${userId}:` : STORAGE_PREFIX;
    const legacyKey = userId ? `${STORAGE_PREFIX}${userId}` : null;
    const toDelete = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && (key.startsWith(prefix) || (legacyKey && key === legacyKey))) {
        toDelete.push(key);
      }
    }
    for (const key of toDelete) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }

  if (activeInstance && (!userId || activeInstance.userId === userId)) {
    activeInstance.resetConversation(false);
  }
}

function errorContentFor(error) {
  const type = error?.type || 'server_error';
  let hint = '';

  if (type === 'rate_limit') {
    hint = 'Bạn đang gửi câu hỏi quá nhanh. Vui lòng đợi một lát rồi thử lại.';
  } else if (type === 'timeout') {
    hint = 'Yêu cầu quá thời gian chờ. Vui lòng thử lại hoặc rút gọn câu hỏi.';
  } else if (type === 'offline') {
    hint = 'Không thể kết nối tới dịch vụ hỏi đáp. Vui lòng kiểm tra kết nối hoặc thử lại sau.';
  } else if (type === 'invalid_response') {
    hint = 'Dữ liệu phản hồi không hợp lệ. Vui lòng thử lại sau.';
  }

  return {
    message: UNAVAILABLE_MESSAGE,
    hint
  };
}

let activeInstance = null;

function createChatbotInstance(user) {
  const userId = String(user.id || 'student');
  let isOpen = false;
  let isLoading = false;
  let messages = loadHistory(userId);
  let activeController = null;
  let messageSeq = Date.now();

  const root = document.createElement('div');
  root.className = 'rag-chatbot';
  root.dataset.ragChatbot = 'true';
  root.innerHTML =
    '<div class="rag-sr-only" role="status" aria-live="polite" data-rag-live></div>' +
    '<section id="rag-chat-panel" class="rag-panel" role="dialog" aria-modal="false" ' +
    'aria-labelledby="rag-chat-title" aria-describedby="rag-chat-subtitle" hidden>' +
      '<header class="rag-header">' +
        '<div class="rag-header-brand">' +
          '<span class="rag-bot-badge" aria-hidden="true">' + botGlyph() + '</span>' +
          '<div class="rag-header-text">' +
            '<h2 id="rag-chat-title">Trợ lý giải phẫu</h2>' +
            '<p id="rag-chat-subtitle">Hỏi đáp dựa trên giáo trình</p>' +
          '</div>' +
        '</div>' +
        '<div class="rag-header-actions">' +
          '<button type="button" class="rag-icon-btn rag-new-btn" data-rag-new ' +
          'aria-label="Cuộc trò chuyện mới" title="Cuộc trò chuyện mới">' +
            interfaceIcon('rotate-ccw') +
            '<span class="rag-btn-label">Mới</span>' +
          '</button>' +
          '<button type="button" class="rag-icon-btn" data-rag-close ' +
          'aria-label="Đóng trợ lý giải phẫu" title="Đóng (Esc)">' +
            interfaceIcon('x') +
          '</button>' +
        '</div>' +
      '</header>' +
      '<div class="rag-messages" data-rag-messages role="log" aria-live="polite" aria-relevant="additions text" tabindex="0"></div>' +
      '<form class="rag-input-form" data-rag-form novalidate>' +
        '<div class="rag-input-wrap">' +
          '<textarea class="rag-textarea" data-rag-input rows="1" maxlength="' + MAX_QUESTION_LENGTH + '" ' +
          'placeholder="Đặt câu hỏi về giải phẫu người..." aria-label="Nhập câu hỏi giải phẫu"></textarea>' +
          '<button type="submit" class="rag-send-btn primary" data-rag-send aria-label="Gửi câu hỏi" title="Gửi câu hỏi (Enter)">' +
            sendGlyph() +
          '</button>' +
        '</div>' +
        '<div class="rag-input-meta">' +
          '<span class="rag-input-hint">Enter để gửi · Shift+Enter xuống dòng</span>' +
          '<span class="rag-char-count" data-rag-count aria-live="off">0/' + MAX_QUESTION_LENGTH + '</span>' +
        '</div>' +
      '</form>' +
    '</section>' +
    '<button type="button" class="rag-fab primary" data-rag-fab ' +
    'aria-label="Hỏi đáp giải phẫu" aria-expanded="false" aria-controls="rag-chat-panel" ' +
    'title="Hỏi đáp giải phẫu">' +
      '<span class="rag-fab-icon" aria-hidden="true">' + botGlyph() + '</span>' +
      '<span class="rag-fab-tooltip" aria-hidden="true">Hỏi đáp giải phẫu</span>' +
    '</button>';

  document.body.append(root);

  const liveRegion = root.querySelector('[data-rag-live]');
  const panel = root.querySelector('#rag-chat-panel');
  const messagesEl = root.querySelector('[data-rag-messages]');
  const form = root.querySelector('[data-rag-form]');
  const input = root.querySelector('[data-rag-input]');
  const sendBtn = root.querySelector('[data-rag-send]');
  const charCount = root.querySelector('[data-rag-count]');
  const fab = root.querySelector('[data-rag-fab]');
  const newBtn = root.querySelector('[data-rag-new]');
  const closeBtn = root.querySelector('[data-rag-close]');

  function announce(text) {
    if (!liveRegion) return;
    liveRegion.textContent = '';
    requestAnimationFrame(() => {
      liveRegion.textContent = text;
    });
  }

  function isNearBottom() {
    const threshold = 96;
    return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight <= threshold;
  }

  function scrollToBottom(force = false) {
    if (force || isNearBottom()) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  }

  function syncTextareaHeight() {
    input.style.height = 'auto';
    const nextHeight = Math.min(input.scrollHeight, 120);
    input.style.height = `${Math.max(44, nextHeight)}px`;
  }

  function updateInputControls() {
    const len = input.value.length;
    const trimmed = input.value.trim();
    charCount.textContent = `${len}/${MAX_QUESTION_LENGTH}`;
    charCount.classList.toggle('is-near-limit', len >= MAX_QUESTION_LENGTH - 50);
    sendBtn.disabled = isLoading || !trimmed;
    newBtn.disabled = messages.length === 0 && !isLoading;
  }

  function renderCitationsHtml(msg) {
    const sources = deduplicateSources(msg.sources);
    if (!sources.length) return '';

    const cards = sources.map((source) => {
      const pdfRange = formatPageRange(source.pdf_page, source.pdf_pages);
      const printedRange = formatPageRange(source.printed_page, source.printed_pages);
      const pdfUrl = source.pdf_page ? buildTextbookPdfUrl(source.pdf_page) : null;
      const webSourceUrl = !pdfUrl ? ragSourceUrl(source.source_url) : null;
      const linkUrl = pdfUrl || webSourceUrl;
      const linkLabel = pdfUrl ? 'Xem trang giáo trình' : 'Xem mục giải phẫu';

      const pageMetaParts = [];
      if (printedRange) {
        pageMetaParts.push(`Trang in ${escapeHtml(printedRange)}`);
      }
      if (pdfRange) {
        pageMetaParts.push(`Trang PDF ${escapeHtml(pdfRange)}`);
      }

      return (
        `<article class="rag-citation-card" id="rag-cite-${escapeHtml(msg.id)}-${source.citation_id}" data-citation-id="${source.citation_id}">` +
          '<div class="rag-citation-head">' +
            `<span class="rag-citation-badge">[${source.citation_id}]</span>` +
            '<div class="rag-citation-meta">' +
              `<strong class="rag-citation-doc">${escapeHtml(source.document_title)}</strong>` +
              (source.chapter ? `<span class="rag-citation-chapter">${escapeHtml(source.chapter)}</span>` : '') +
              (pageMetaParts.length ? `<span class="rag-citation-pages">${pageMetaParts.join(' · ')}</span>` : '') +
            '</div>' +
          '</div>' +
          (source.excerpt ? `<blockquote class="rag-citation-excerpt">${escapeHtml(source.excerpt)}</blockquote>` : '') +
          (linkUrl
            ? `<a class="rag-pdf-link" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">` +
              `${interfaceIcon('book-open')}<span>${linkLabel}</span>${externalLinkGlyph()}</a>`
            : '') +
        '</article>'
      );
    }).join('');

    return (
      '<section class="rag-sources" aria-label="Nguồn tham khảo">' +
        '<h3 class="rag-sources-title">Nguồn tham khảo</h3>' +
        `<div class="rag-sources-list">${cards}</div>` +
      '</section>'
    );
  }

  function renderMessageHtml(msg) {
    if (msg.role === 'user') {
      return (
        '<div class="rag-msg rag-msg-user">' +
          `<div class="rag-bubble rag-bubble-user">${escapeHtml(msg.text).replace(/\n/g, '<br>')}</div>` +
        '</div>'
      );
    }

    if (msg.kind === 'loading') {
      return (
        '<div class="rag-msg rag-msg-ai" data-rag-loading="true">' +
          '<div class="rag-bubble rag-bubble-ai rag-bubble-loading" role="status">' +
            '<span class="rag-loading-dots" aria-hidden="true"><span></span><span></span><span></span></span>' +
            '<span>Đang tìm kiếm giáo trình và tạo câu trả lời…</span>' +
          '</div>' +
        '</div>'
      );
    }

    if (msg.kind === 'insufficient_evidence') {
      return (
        '<div class="rag-msg rag-msg-ai">' +
          '<div class="rag-bubble rag-bubble-ai rag-bubble-warn">' +
            `<p>${escapeHtml(msg.text || INSUFFICIENT_EVIDENCE_MESSAGE)}</p>` +
          '</div>' +
        '</div>'
      );
    }

    if (msg.kind === 'error') {
      return (
        '<div class="rag-msg rag-msg-ai">' +
          '<div class="rag-bubble rag-bubble-ai rag-bubble-error" role="alert">' +
            `<p class="rag-error-title">${escapeHtml(msg.text || UNAVAILABLE_MESSAGE)}</p>` +
            (msg.hint ? `<p class="rag-error-hint">${escapeHtml(msg.hint)}</p>` : '') +
            (msg.retryQuestion
              ? `<div class="rag-msg-actions"><button type="button" class="rag-action-btn" data-rag-retry="${escapeHtml(msg.id)}">` +
                `${interfaceIcon('rotate-ccw')}<span>Thử lại</span></button></div>`
              : '') +
          '</div>' +
        '</div>'
      );
    }

    const validCitationIds = new Set(
      deduplicateSources(msg.sources).map((source) => source.citation_id)
    );
    const bodyHtml = renderSafeMarkdown(msg.text, msg.id, validCitationIds);
    const sourcesHtml = renderCitationsHtml(msg);

    return (
      '<div class="rag-msg rag-msg-ai">' +
        '<div class="rag-bubble rag-bubble-ai">' +
          `<div class="rag-answer-body">${bodyHtml}</div>` +
          '<div class="rag-msg-actions">' +
            `<button type="button" class="rag-action-btn" data-rag-copy="${escapeHtml(msg.id)}" aria-label="Sao chép câu trả lời">` +
              `${copyGlyph()}<span>Sao chép</span>` +
            '</button>' +
          '</div>' +
          sourcesHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderEmptyStateHtml() {
    const chips = SUGGESTED_QUESTIONS.map((question) => (
      `<button type="button" class="rag-suggestion" data-rag-suggestion="${escapeHtml(question)}">${escapeHtml(question)}</button>`
    )).join('');

    return (
      '<div class="rag-empty">' +
        '<div class="rag-empty-icon" aria-hidden="true">' + interfaceIcon('book-open') + '</div>' +
        '<p class="rag-empty-greeting">Xin chào! Bạn muốn tìm hiểu kiến thức giải phẫu nào?</p>' +
        '<p class="rag-empty-note">Mọi câu trả lời đều dựa trên giáo trình Giải phẫu người kèm số trang trích dẫn.</p>' +
        '<div class="rag-suggestions" role="group" aria-label="Câu hỏi gợi ý">' +
          chips +
        '</div>' +
      '</div>'
    );
  }

  function renderMessages(forceScroll = false) {
    const shouldStick = forceScroll || isNearBottom();
    if (!messages.length) {
      messagesEl.innerHTML = renderEmptyStateHtml();
    } else {
      messagesEl.innerHTML = messages.map(renderMessageHtml).join('');
    }
    updateInputControls();
    if (shouldStick) {
      requestAnimationFrame(() => scrollToBottom(true));
    }
  }

  function setOpen(nextOpen, { restoreFocus = false } = {}) {
    isOpen = Boolean(nextOpen);
    panel.hidden = !isOpen;
    root.classList.toggle('is-open', isOpen);
    fab.setAttribute('aria-expanded', String(isOpen));

    if (isOpen) {
      requestAnimationFrame(() => {
        scrollToBottom(true);
        input.focus();
      });
    } else if (restoreFocus && fab.isConnected) {
      fab.focus();
    }
  }

  function resetConversation(shouldAnnounce = true) {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    isLoading = false;
    messages = [];
    saveHistory(userId, messages);
    renderMessages(true);
    if (shouldAnnounce) {
      announce('Đã bắt đầu cuộc trò chuyện mới.');
      if (isOpen) input.focus();
    }
  }

  async function copyAnswer(msgId, buttonEl) {
    const target = messages.find((item) => item.id === msgId);
    if (!target || !target.text) return;

    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(target.text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const helper = document.createElement('textarea');
        helper.value = target.text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.append(helper);
        helper.select();
        copied = document.execCommand('copy');
        helper.remove();
      } catch {
        copied = false;
      }
    }

    if (copied && buttonEl) {
      const label = buttonEl.querySelector('span');
      if (label) label.textContent = 'Đã sao chép';
      buttonEl.classList.add('is-copied');
      announce('Đã sao chép câu trả lời.');
      setTimeout(() => {
        if (label && buttonEl.isConnected) label.textContent = 'Sao chép';
        buttonEl.classList.remove('is-copied');
      }, 2000);
    }
  }

  function jumpToCitation(jumpKey) {
    const [msgId, citeNum] = String(jumpKey).split(':');
    if (!msgId || !citeNum) return;
    const card = panel.querySelector(`#rag-cite-${CSS.escape(msgId)}-${CSS.escape(citeNum)}`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card.classList.remove('is-highlighted');
    void card.offsetWidth;
    card.classList.add('is-highlighted');
    setTimeout(() => card.classList.remove('is-highlighted'), 1600);
  }

  async function submitQuestion(rawQuestion, { fromInput = false } = {}) {
    if (isLoading) return;
    const question = String(rawQuestion ?? '').trim();
    if (!question) return;
    if (question.length > MAX_QUESTION_LENGTH) return;

    const userMsg = {
      id: `u-${++messageSeq}`,
      role: 'user',
      text: question
    };
    const loadingMsg = {
      id: `l-${++messageSeq}`,
      role: 'assistant',
      kind: 'loading'
    };

    const priorHistory = messages
      .filter((item) => item.role === 'user' || (item.role === 'assistant' && item.kind === 'answer'))
      .slice(-4)
      .map((item) => ({ role: item.role, content: String(item.text || '').slice(0, MAX_QUESTION_LENGTH) }));

    isLoading = true;
    messages = [...messages, userMsg, loadingMsg];
    if (fromInput) {
      input.value = '';
      syncTextareaHeight();
    }
    renderMessages(true);
    announce('Đang tìm kiếm giáo trình và tạo câu trả lời.');

    activeController = new AbortController();
    const controller = activeController;

    try {
      const result = await askAnatomyRag(question, { signal: controller.signal, history: priorHistory });
      if (controller !== activeController) return;

      const aiMsg = result.status === 'insufficient_evidence'
        ? {
            id: `a-${++messageSeq}`,
            role: 'assistant',
            kind: 'insufficient_evidence',
            text: INSUFFICIENT_EVIDENCE_MESSAGE,
            sources: []
          }
        : {
            id: `a-${++messageSeq}`,
            role: 'assistant',
            kind: 'answer',
            text: result.answer,
            sources: result.sources
          };

      messages = messages.filter((item) => item.id !== loadingMsg.id).concat(aiMsg);
      saveHistory(userId, messages);
      announce(
        result.status === 'insufficient_evidence'
          ? INSUFFICIENT_EVIDENCE_MESSAGE
          : 'Đã nhận câu trả lời từ trợ lý giải phẫu.'
      );
    } catch (error) {
      if (controller !== activeController || error?.type === 'aborted') {
        messages = messages.filter((item) => item.id !== loadingMsg.id);
        return;
      }

      const { message, hint } = errorContentFor(error);
      const errorMsg = {
        id: `e-${++messageSeq}`,
        role: 'assistant',
        kind: 'error',
        text: message,
        hint,
        retryQuestion: question
      };

      messages = messages.filter((item) => item.id !== loadingMsg.id).concat(errorMsg);
      saveHistory(userId, messages);

      // Preserve user input on failed request so they can edit or resend immediately.
      if (fromInput && !input.value.trim()) {
        input.value = question;
        syncTextareaHeight();
      }
      announce(message);
    } finally {
      if (controller === activeController) {
        activeController = null;
        isLoading = false;
        renderMessages(true);
      }
    }
  }

  fab.addEventListener('click', () => {
    setOpen(!isOpen, { restoreFocus: isOpen });
  });

  closeBtn.addEventListener('click', () => {
    setOpen(false, { restoreFocus: true });
  });

  newBtn.addEventListener('click', () => {
    resetConversation(true);
  });

  input.addEventListener('input', () => {
    syncTextareaHeight();
    updateInputControls();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!isLoading && input.value.trim()) {
        submitQuestion(input.value, { fromInput: true });
      }
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!isLoading && input.value.trim()) {
      submitQuestion(input.value, { fromInput: true });
    }
  });

  messagesEl.addEventListener('click', (event) => {
    const suggestionBtn = event.target.closest('[data-rag-suggestion]');
    if (suggestionBtn) {
      const question = suggestionBtn.getAttribute('data-rag-suggestion');
      if (question) submitQuestion(question, { fromInput: false });
      return;
    }

    const copyBtn = event.target.closest('[data-rag-copy]');
    if (copyBtn) {
      copyAnswer(copyBtn.getAttribute('data-rag-copy'), copyBtn);
      return;
    }

    const retryBtn = event.target.closest('[data-rag-retry]');
    if (retryBtn) {
      const msgId = retryBtn.getAttribute('data-rag-retry');
      const target = messages.find((item) => item.id === msgId);
      if (target?.retryQuestion) {
        submitQuestion(target.retryQuestion, { fromInput: false });
      }
      return;
    }

    const citeBtn = event.target.closest('[data-cite-jump]');
    if (citeBtn) {
      jumpToCitation(citeBtn.getAttribute('data-cite-jump'));
    }
  });

  const onDocumentKeydown = (event) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
    }
  };
  document.addEventListener('keydown', onDocumentKeydown);

  renderMessages(false);
  syncTextareaHeight();

  return {
    userId,
    resetConversation,
    destroy() {
      if (activeController) {
        activeController.abort();
        activeController = null;
      }
      document.removeEventListener('keydown', onDocumentKeydown);
      root.remove();
    }
  };
}

export function mountRagChatbot(user) {
  if (!user || user.role !== 'student') {
    unmountRagChatbot();
    return;
  }

  const userId = String(user.id || 'student');
  if (activeInstance && activeInstance.userId === userId) {
    return;
  }

  unmountRagChatbot();
  activeInstance = createChatbotInstance(user);
}

export function unmountRagChatbot() {
  if (!activeInstance) return;
  activeInstance.destroy();
  activeInstance = null;
}
