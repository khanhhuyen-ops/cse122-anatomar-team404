import { check } from '../api.js';
import { contentPages, handleSuggestion, mediaTypes, proposalLabels, teacherProposals } from './role-content.js';
import { table } from './assignment-pages.js';
import * as ui from './role-ui.js';
import { answerLessonQuestion, teacherLessonQuestions, toggleLessonQuestionFaq } from './lesson-questions.js';

const { heading, esc, link, button, badge, empty, date, params, select, option, options, value, textarea, dialog } = ui;

export async function proposals(root, user, paint) {
  const [data, questions] = await Promise.all([teacherProposals(), teacherLessonQuestions()]);
  const selected = params.get('proposal');
  const status = params.get('status');
  const entry = data.entries.find((row) => row.id === selected);
  check(!selected || entry, 404, 'Không tìm thấy đề xuất được giao.');
  if (!entry) {
    const rows = data.entries.filter((row) => !status || row.stage === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    root.innerHTML = heading('Đề xuất học liệu', '') + '<form class="filters">' +
      select('Trạng thái', 'status', option('', 'Tất cả') + Object.entries(proposalLabels)
        .map(([key, label]) => option(key, label, status)).join('')) + '<button>Áp dụng</button></form>' +
      '<section class="panel">' + (rows.length ? table(['Cơ quan hoặc hệ', 'Người gửi', 'Lớp', 'Ngày gửi', 'Trạng thái', ''], rows.map((row) => [
        esc(row.requestedName), esc(row.sender || 'Tài khoản đã gỡ'), esc(row.classes.join(', ') || '—'), esc(date(row.createdAt)),
        badge(proposalLabels[row.stage]), link('teacher-proposals', 'Mở đề xuất', { proposal: row.id })
      ])) : empty('Chưa có đề xuất phù hợp.')) + '</section>' + discussion(questions);
    root.querySelectorAll('[data-reply-lesson]').forEach((control) => {
      const question = questions.find((row) => row.id === control.dataset.replyLesson);
      control.onclick = () => dialog('Trả lời sinh viên', '<p class="body-copy">' + esc(question.text) + '</p>' +
        textarea('Phản hồi', 'response', '', 'required minlength="3" maxlength="1500" rows="4"') +
        select('Học liệu đính kèm', 'related', option('', 'Không đính kèm') + options(question.materials, '', 'title')) +
        '<label class="check"><input type="checkbox" name="isFaq" value="1"> Ghim thành Hỏi đáp chung (FAQ) cho lớp này</label>',
      async (form) => {
        const isFaq = Boolean(form.querySelector('[name=isFaq]')?.checked);
        await answerLessonQuestion(question.id, value(form, 'response'), value(form, 'related'), isFaq);
        return async () => { await paint(); ui.feedback(isFaq ? 'Đã gửi phản hồi và ghim thành FAQ cho lớp.' : 'Đã gửi phản hồi.'); };
      }, 'Gửi phản hồi');
    });
    root.querySelectorAll('[data-toggle-faq]').forEach((control) => {
      control.onclick = () => ui.run(control, async () => {
        const nextFaq = control.dataset.faqNext === 'true';
        await toggleLessonQuestionFaq(control.dataset.toggleFaq, nextFaq);
        await paint();
        ui.feedback(nextFaq ? 'Đã ghim câu hỏi thành FAQ của lớp.' : 'Đã bỏ ghim FAQ.');
      });
    });
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
    return;
  }
  const system = data.systems.find((system) => system.id === entry.systemId);
  const kind = entry.topicType === 'system' ? 'visual' : 'organ';
  const actionable = entry.assigneeId === user.id && ['pending', 'accepted'].includes(entry.status);
  const matches = data.materials.filter((material) => material.type === kind &&
    (material.working || material.published)?.systemId === entry.systemId &&
    (kind === 'visual' || material.organId === entry.organId)).map((material) => ({
      ...material, title: (material.working || material.published).title
    }));
  const target = matches.find((row) => row.id === entry.targetContentId);
  const editor = contentPages[kind];
  root.innerHTML = link('teacher-proposals', 'Về đề xuất') +
    heading(entry.requestedName, system?.nameVi, badge(proposalLabels[entry.stage])) +
    '<section class="panel"><h2>Nội dung đề xuất</h2><dl class="facts">' +
    [['Người gửi', entry.sender || 'Tài khoản đã gỡ'], ['Lớp', entry.classes.join(', ') || 'Chưa xác định'],
      ['Ngày gửi', date(entry.createdAt)], ['Loại học liệu', mediaTypes[entry.kind] || 'Sơ đồ']].map(([label, text]) =>
      '<div><dt>' + label + '</dt><dd>' + esc(text) + '</dd></div>').join('') + '</dl><p class="body-copy">' + esc(entry.note) + '</p>' +
    (entry.responseVi ? '<h3>Phản hồi</h3><p class="body-copy">' + esc(entry.responseVi) + '</p>' : '') +
    '<div class="actions">' + (target ? link(editor, 'Mở học liệu liên kết', { edit: target.id }) : '') +
    (actionable && entry.status === 'pending' ? button('Tiếp nhận', 'data-proposal-action="accept"', 'primary') +
      button('Từ chối', 'data-proposal-action="reject"') : '') +
    (actionable && entry.status === 'accepted' ? link(editor, 'Biên soạn học liệu', {
      edit: target?.id, proposal: entry.id, diagram: kind === 'visual' && !target ? '1' : '', system: entry.systemId,
      organ: entry.organId
    }, 'primary') + (matches.length ? button('Liên kết học liệu', 'data-proposal-action="link"') : '') : '') +
    (actionable ? button('Chuyển quản trị viên', 'data-proposal-action="transfer"') : '') + '</div></section>';
  root.querySelectorAll('[data-proposal-action]').forEach((control) => {
    const action = control.dataset.proposalAction;
    control.onclick = () => dialog(control.textContent, (action === 'link' ? select('Học liệu', 'target',
      options(matches, target?.id, 'title'), 'required') : '') +
      textarea(action === 'reject' ? 'Lý do từ chối' : 'Phản hồi cho người gửi', 'response', entry.responseVi,
        'rows="3"' + (action === 'reject' ? ' required' : '')), async (form) => {
      await handleSuggestion(entry.id, action, { targetContentId: value(form, 'target'), responseVi: value(form, 'response') });
      return async () => { await paint(); ui.feedback('Đã cập nhật đề xuất.'); };
    }, 'Xác nhận');
  });
}

function discussion(questions) {
  return '<section class="panel"><h2>Hỏi đáp bài cơ quan</h2>' + (questions.length ? questions.map((entry) =>
    '<article class="preview-item" id="question-' + esc(entry.id) + '"><h3>' + esc(entry.title) + '</h3><small>' +
    esc([entry.studentName, entry.className, 'Bản ' + (entry.versionNumber || '—'), date(entry.createdAt)].join(' · ')) +
    '</small><p class="body-copy">' + esc(entry.text) + '</p>' +
    (entry.answeredAt ? '<div class="question-badges">' + badge('Đã trả lời', 'good') +
      (entry.isFaq ? badge('Đã ghim FAQ', 'info') : '') +
      (!entry.active ? badge('Lớp đã lưu trữ', 'muted') : '') + '</div>' +
      '<p class="body-copy">' + esc(entry.answer) + '</p>' +
      (entry.active ? '<div class="actions">' + button(entry.isFaq ? 'Bỏ ghim FAQ' : 'Ghim thành FAQ',
        'data-toggle-faq="' + esc(entry.id) + '" data-faq-next="' + (!entry.isFaq) + '"') + '</div>' : '') :
      entry.active ? button('Trả lời', 'data-reply-lesson="' + esc(entry.id) + '"') : badge('Lớp đã lưu trữ', 'muted')) +
    '</article>').join('') : empty('Chưa có câu hỏi từ sinh viên.')) + '</section>';
}
