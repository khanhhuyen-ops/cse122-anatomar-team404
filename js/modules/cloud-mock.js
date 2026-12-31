import { button, dialog, esc, feedback, formError, option, run, select, value } from "./role-ui.js";
import { loadCloudMock, saveCloudMock, startCloudMock } from "../services/cloud-study-service.js";

export async function mountCloudMock(root) {
  let exam;
  let updating = false;
  let ticker;

  function pause() { window.clearInterval(ticker); }

  function render() {
    pause();
    if (!root.isConnected) return;
    if (exam?.status !== "open") {
      const result = exam?.result;
      root.innerHTML = '<h2>Thi thử có bấm giờ</h2>' + (result
        ? '<p>Lượt gần nhất · ' + esc(result.correct) + '/' + esc(result.total) + ' câu đúng · ' +
          esc(result.score) + '%</p><details><summary>Xem đáp án và giải thích</summary><ol>' +
          result.details.map((item) => {
            const choices = new Map(item.question.options.map((answer) => [answer.id, answer.label]));
            return '<li><strong>' + esc(item.question.promptVi) + '</strong><p>Bạn chọn ' +
              esc(choices.get(item.selected) || "bỏ trống") + ' · Đáp án ' +
              esc(choices.get(item.correct)) + '</p><p>' + esc(item.explanation || "") + '</p></li>';
          }).join("") + '</ol></details>'
        : '<p>Đề thi dùng câu hỏi chữ đã xuất bản. Tiến độ được lưu trong tài khoản Cloud.</p>') +
        '<form class="stack">' +
        select("Số câu tối đa", "count", [5, 10, 15, 20].map((n) => option(String(n), String(n), "10")).join("")) +
        select("Thời gian", "minutes", [5, 10, 15, 20, 30].map((n) =>
          option(String(n), n + " phút", "10")).join("")) + formError +
        '<button type="submit" class="primary">Bắt đầu thi thử</button></form>';
      const form = root.querySelector("form");
      form.onsubmit = (event) => {
        event.preventDefault();
        run(event.submitter, async () => {
          exam = await startCloudMock(Number(value(form, "count")), Number(value(form, "minutes")));
          render();
        }, form.querySelector(".form-message"));
      };
      return;
    }

    const question = exam.questions[exam.index];
    const selected = exam.answers[question.id];
    root.innerHTML = '<h2>Thi thử có bấm giờ</h2><p><span data-countdown></span> · Câu ' +
      (exam.index + 1) + '/' + exam.questions.length + '</p><form class="stack"><fieldset><legend>' +
      esc(question.promptVi) + '</legend>' + question.options.map((choice) =>
        '<label><input type="radio" name="answer" value="' + esc(choice.id) + '"' +
        (choice.id === selected ? ' checked' : '') + '> ' + esc(choice.label) + '</label>').join("") +
      '</fieldset><p data-mock-status aria-live="polite"></p><div class="actions">' +
      button("Câu trước", "data-prev" + (exam.index === 0 ? " disabled" : "")) +
      button("Câu tiếp", "data-next" + (exam.index === exam.questions.length - 1 ? " disabled" : "")) +
      button("Nộp thi thử", "data-finish", "primary") + '</div></form>';
    const form = root.querySelector("form");
    form.onsubmit = (event) => event.preventDefault();
    const clock = root.querySelector("[data-countdown]");
    const status = root.querySelector("[data-mock-status]");

    async function persist(index, answer = null, finish = false) {
      if (updating) return false;
      updating = true;
      try {
        exam = await saveCloudMock(exam.id, index, answer ? question.id : null, answer, finish);
      } finally {
        updating = false;
      }
      return true;
    }

    form.onchange = async (event) => {
      const input = event.target;
      if (input.name !== "answer" || !input.checked || updating) return;
      const group = form.querySelector("fieldset");
      group.disabled = true;
      status.textContent = "Đang lưu đáp án…";
      try {
        await persist(exam.index, input.value);
        if (exam.status === "submitted") render();
        else status.textContent = "Đã lưu đáp án.";
      } catch (error) {
        const old = [...form.elements.answer].find((item) => item.value === selected);
        if (old) old.checked = true;
        else input.checked = false;
        status.textContent = error.message;
      } finally {
        group.disabled = false;
      }
    };
    for (const [selector, delta] of [["[data-prev]", -1], ["[data-next]", 1]]) {
      const control = form.querySelector(selector);
      control.onclick = () => run(control, async () => {
        if (await persist(exam.index + delta)) render();
      });
    }
    form.querySelector("[data-finish]").onclick = () => {
      if (updating) return;
      dialog("Nộp đề thi thử", "<p>Kết quả được lưu vào lịch sử thi thử.</p>", async () => {
        await persist(exam.index, null, true);
        return render;
      }, "Nộp bài");
    };

    async function tick() {
      if (!root.isConnected) { pause(); return; }
      const seconds = Math.max(0, Math.ceil((Date.parse(exam.expiresAt) - Date.now()) / 1000));
      clock.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      if (seconds || updating) return;
      pause();
      try {
        if (await persist(exam.index)) render();
      } catch (error) {
        feedback(error.message, true);
      }
    }
    ticker = window.setInterval(() => void tick(), 1000);
    void tick();
  }

  try {
    exam = await loadCloudMock();
    render();
  } catch (error) {
    if (!root.isConnected) return;
    root.innerHTML = '<h2>Thi thử có bấm giờ</h2><p role="alert">' + esc(error.message) + '</p>' +
      button("Thử tải lại", "data-retry-mock");
    root.querySelector("[data-retry-mock]").onclick = () => mountCloudMock(root);
  }
}
