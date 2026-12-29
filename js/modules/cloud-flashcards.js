import { badge, button, dialog, empty, esc, field, filterText, formError, heading, link, option, options, run, select, textarea, value } from "./role-ui.js";
import { classroomConfigured, classroomSignIn, classroomSignOut, classroomState, hasClassroomSession } from "../services/classroom-service.js";
import { getCloudFlashcards, rateCloudFlashcard, saveCloudFlashcards } from "../services/cloud-flashcards-service.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";

const status = { draft: "Bản nháp", pending: "Chờ duyệt", published: "Đã xuất bản", rejected: "Bị từ chối" };
const day = 24 * 60 * 60 * 1000;
const due = (group, card) => !group.ratedAt[card.id] ||
  Date.now() >= Date.parse(group.ratedAt[card.id]) + (group.ratings[card.id] === true ? 3 : 1) * day;

function studyDeck(group, cards, refresh) {
  const modal = dialog(group.title, '<section class="stack" data-flash-study></section>');
  const main = modal.querySelector("[data-flash-study]");
  let index = 0;
  let revealed = false;
  let saving = false;
  modal.addEventListener("cancel", (event) => { if (saving) event.preventDefault(); });
  modal.addEventListener("close", refresh, { once: true });

  function render() {
    const card = cards[index];
    if (!card) {
      main.innerHTML = '<p role="status">Đã ôn ' + index + '/' + cards.length + ' thẻ.</p>';
      return;
    }
    main.innerHTML = '<p class="muted">Thẻ ' + (index + 1) + '/' + cards.length + '</p><h3>' +
      esc(card.front) + '</h3>' +
      (revealed ? '<p>' + esc(card.back) + '</p>' +
        (card.source ? '<p class="media-credit">' + esc(card.source) + '</p>' : '') +
        '<div class="actions">' + button("Đã thuộc", "data-known", "primary") +
        button("Cần ôn lại", "data-repeat") + '</div>' : button("Lật thẻ", "data-reveal", "primary"));
    const flip = main.querySelector("[data-reveal]");
    if (flip) {
      flip.onclick = () => {
        revealed = true;
        render();
        main.querySelector("[data-known]").focus();
      };
      return;
    }
    const known = main.querySelector("[data-known]");
    const repeat = main.querySelector("[data-repeat]");
    const close = modal.querySelector("[data-close]");
    async function save(control, answer) {
      if (saving) return;
      saving = true;
      const other = answer ? repeat : known;
      close.disabled = other.disabled = true;
      let next;
      try {
        next = await run(control, () => rateCloudFlashcard(group, card, answer), modal.querySelector(".form-message"));
      } finally {
        close.disabled = other.disabled = false;
        saving = false;
      }
      if (!next) return;
      group.ratings = next.ratings;
      group.ratedAt = next.ratedAt;
      index += 1;
      revealed = false;
      render();
      (main.querySelector("[data-reveal]") || close).focus();
    }
    known.onclick = () => save(known, true);
    repeat.onclick = () => save(repeat, false);
  }
  render();
}

function renderStudent(root, decks, refresh) {
  root.innerHTML = field("Tìm bộ thẻ", "search", "", "search") +
    select("Chế độ ôn", "mode", option("all", "Tất cả thẻ") + option("due", "Chỉ thẻ đến hạn")) +
    '<div class="stack" data-decks></div>';
  const search = root.querySelector("[name=search]");
  const mode = root.querySelector("[name=mode]");
  const list = root.querySelector("[data-decks]");
  function renderList() {
    const query = filterText(search.value);
    list.innerHTML = decks.map((deck, index) => {
      const cards = deck.cards || [];
      const pending = cards.filter((card) => due(deck, card));
      if (!filterText(deck.title + " " + (deck.system || "")).includes(query) ||
          !(mode.value === "due" ? pending.length : cards.length)) return "";
      const known = cards.filter((card) => deck.ratings[card.id] === true).length;
      return '<article class="panel cloud-resource-card"><h3>' + esc(deck.title) + '</h3><p>' +
        esc(deck.system || "Tổng hợp") + ' · ' + known + '/' + cards.length + ' thẻ đã thuộc · ' +
        pending.length + ' đến hạn</p>' + button("Ôn thẻ", 'data-study="' + index + '"', "primary") + '</article>';
    }).join("") || empty("Không có bộ thẻ phù hợp.");
    list.querySelectorAll("[data-study]").forEach((control) => {
      control.onclick = () => {
        const deck = decks[Number(control.dataset.study)];
        const cards = mode.value === "due" ? deck.cards.filter((card) => due(deck, card)) : deck.cards;
        studyDeck(deck, cards, refresh);
      };
    });
  }
  search.addEventListener("input", renderList);
  mode.addEventListener("change", renderList);
  renderList();
}

function editDeck(deck, systems, refresh) {
  const modal = dialog(deck ? "Sửa bộ thẻ" : "Tạo bộ thẻ",
    field("Tên bộ thẻ", "title", deck?.title, "text", 'required minlength="2" maxlength="160"') +
    select("Hệ cơ quan", "system", option("", "Tổng hợp") + options(systems, deck?.systemId)) +
    '<div class="stack" data-card-editors></div>' + button("Thêm thẻ", "data-add-card") +
    select("Trạng thái lưu", "state", option("draft", "Lưu bản nháp") + option("pending", "Gửi duyệt")),
  async (form) => {
    const cards = [...form.querySelectorAll("[data-card-editor]")].map((item) => ({
      front: item.querySelector("[name=front]").value.trim(),
      back: item.querySelector("[name=back]").value.trim(),
    }));
    await saveCloudFlashcards(deck, value(form, "title"), value(form, "system"), cards, value(form, "state") === "pending");
    return refresh;
  }, "Lưu bộ thẻ");
  const list = modal.querySelector("[data-card-editors]");
  const add = modal.querySelector("[data-add-card]");
  function reindex() {
    [...list.children].forEach((item, index) => {
      item.querySelector("legend").textContent = "Thẻ " + (index + 1);
      item.querySelector("[data-remove]").disabled = list.children.length === 1;
    });
    add.disabled = list.children.length >= 100;
  }
  function append(card = {}) {
    const item = document.createElement("fieldset");
    item.className = "panel stack";
    item.dataset.cardEditor = "";
    item.innerHTML = "<legend></legend>" + textarea("Mặt trước", "front", card.front, 'required maxlength="400" rows="2"') +
      textarea("Mặt sau", "back", card.back, 'required maxlength="1000" rows="2"') + button("Xóa thẻ này", "data-remove");
    item.querySelector("[data-remove]").onclick = () => {
      item.remove();
      reindex();
      add.focus();
    };
    list.append(item);
    reindex();
    return item;
  }
  (deck?.cards?.length ? deck.cards : [{}]).forEach(append);
  add.onclick = () => append().querySelector("[name=front]").focus();
}

function renderTeacher(root, decks, systems, refresh) {
  root.innerHTML = '<div class="actions">' + button("Tạo bộ thẻ", "data-create", "primary") + '</div>' +
    (decks.map((deck, index) => '<article class="panel cloud-resource-card"><h3>' + esc(deck.title) +
      '</h3><p>' + badge(status[deck.state] || deck.state) + ' · ' + (deck.cards?.length || 0) + ' thẻ</p>' +
      (deck.reviewReason ? '<p>' + esc(deck.reviewReason) + '</p>' : '') +
      (deck.state === "pending" ? '' : button("Sửa bộ thẻ", 'data-edit="' + index + '"')) + '</article>').join("") ||
      empty("Bạn chưa có bộ thẻ Cloud."));
  root.querySelector("[data-create]").onclick = () => editDeck(null, systems, refresh);
  root.querySelectorAll("[data-edit]").forEach((control) => {
    control.onclick = () => editDeck(decks[Number(control.dataset.edit)], systems, refresh);
  });
}

export async function mountCloudFlashcards(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const teacher = page.startsWith("teacher-");
  const back = link(page, "Về bản mô phỏng", { source: "demo" });

  async function refresh() {
    const title = teacher ? "Soạn thẻ ghi nhớ Cloud" : "Ôn thẻ ghi nhớ Cloud";
    if (!classroomConfigured()) {
      root.innerHTML = heading("Chưa cấu hình Supabase", "", back);
      return;
    }
    if (!hasClassroomSession()) {
      root.innerHTML = '<section class="panel cloud-resource-auth">' + heading(title, "Đăng nhập bằng tài khoản Supabase.") +
        '<form class="stack">' + field("Email", "email", "", "email", 'required autocomplete="username"') +
        field("Mật khẩu", "password", "", "password", 'required autocomplete="current-password"') + formError +
        '<div class="actions"><button class="primary" type="submit">Đăng nhập</button>' + back + '</div></form></section>';
      const form = root.querySelector("form");
      form.onsubmit = (event) => {
        event.preventDefault();
        run(event.submitter, async () => {
          await classroomSignIn(value(form, "email"), form.elements.password.value);
          form.elements.password.value = "";
          await refresh();
        }, form.querySelector(".form-message"));
      };
      return;
    }
    root.innerHTML = '<p role="status">Đang tải bộ thẻ…</p>';
    try {
      const { profile } = await classroomState();
      const logout = '<div class="actions">' + back + button("Đăng xuất Cloud", "data-logout") + '</div>';
      if (profile.role !== (teacher ? "teacher" : "student")) {
        root.innerHTML = heading("Bạn không có quyền mở trang này", "Hãy dùng tài khoản đúng vai trò.", logout);
      } else {
        const [decks, catalog] = await Promise.all([getCloudFlashcards(), teacher ? publicAnatomy() : null]);
        root.innerHTML = heading(title, "", logout) + '<div class="stack" data-cards></div>';
        const cards = root.querySelector("[data-cards]");
        if (teacher) renderTeacher(cards, decks, catalog.systems, refresh);
        else renderStudent(cards, decks, refresh);
      }
      root.querySelector("[data-logout]").onclick = async () => {
        await classroomSignOut();
        await refresh();
      };
    } catch (error) {
      if (error.status === 401) {
        await classroomSignOut();
        await refresh();
        return;
      }
      root.innerHTML = heading("Chưa tải được thẻ ghi nhớ", error.message, back + button("Thử lại", "data-retry"));
      root.querySelector("[data-retry]").onclick = refresh;
    }
  }
  await refresh();
}
