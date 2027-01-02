import { badge, button, dialog, empty, esc, field, filterText, formError, heading, redirectToRoleLogin, link, option, options, run, select, textarea, value } from "./role-ui.js";
import { assignmentBanner, assignmentReference } from "./assignment-pages.js";
import { cloudAssignmentItem, openAssignedDeck, rateAssignedCard } from "../services/cloud-assignment-service.js";
import { classroomSignOut } from "../services/classroom-service.js";
import { getCloudFlashcards, rateCloudFlashcard, saveCloudFlashcards } from "../services/cloud-flashcards-service.js";
import { ApiError } from "../services/http-client.js";
import { openBulkImportDialog } from "./teacher-import.js";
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
        next = await run(control, () => group.assignmentId ? rateAssignedCard(group, card.id, answer) : rateCloudFlashcard(group, card, answer), modal.querySelector(".form-message"));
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
  root.innerHTML = '<div class="filters">' + field("Tìm bộ thẻ", "search", "", "search") +
    select("Chế độ ôn", "mode", option("all", "Tất cả thẻ") + option("due", "Chỉ thẻ đến hạn")) +
    '</div><div class="grid three" data-decks></div>';
  const search = root.querySelector("[name=search]");
  const mode = root.querySelector("[name=mode]");
  const query = new URLSearchParams(location.search);
  if (query.get("focus") === "due") mode.value = "due";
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
  const selected = decks.findIndex((deck) => deck.id === query.get("group"));
  if (selected >= 0) root.querySelector('[data-study="' + selected + '"]')?.focus();
}

function readEditorCards(form) {
  return [...form.querySelectorAll("[data-card-editor]")].map((item) => ({
    id: item.dataset.cardId,
    front: item.querySelector("[name=front]").value.trim(),
    back: item.querySelector("[name=back]").value.trim(),
    organId: item.querySelector("[name=organ]").value || null,
  }));
}

function editDeck(deck, { systems, organs }, refresh) {
  const modal = dialog(deck ? "Sửa bộ thẻ" : "Tạo bộ thẻ",
    field("Tên bộ thẻ", "title", deck?.title, "text", 'required minlength="2" maxlength="160"') +
    select("Hệ cơ quan", "system", option("", "Tổng hợp") + options(systems, deck?.systemId)) +
    '<div class="stack" data-card-editors></div><div class="actions">' + button("Thêm thẻ", "data-add-card") +
    button("Nhập hàng loạt (CSV / JSON)", "data-import-cards") + button("Xem trước", "data-preview-cards") + '</div>' +
    select("Trạng thái lưu", "state", option("draft", "Lưu bản nháp") + option("pending", "Gửi duyệt")),
  async (form) => {
    await saveCloudFlashcards(deck, value(form, "title"), value(form, "system"), readEditorCards(form),
      value(form, "state") === "pending");
    return refresh;
  }, "Lưu bộ thẻ");
  const list = modal.querySelector("[data-card-editors]");
  const add = modal.querySelector("[data-add-card]");
  modal.querySelector("[data-preview-cards]").onclick = () => {
    const form = modal.querySelector("form");
    dialog(value(form, "title") || "Xem trước bộ thẻ", readEditorCards(form).map(({ front, back }, index) =>
      '<section class="preview-item"><h3>Thẻ ' + (index + 1) + '</h3><dl class="facts">' +
      '<dt>Mặt trước</dt><dd class="body-copy">' + esc(front || "Chưa nhập") + '</dd><dt>Mặt sau</dt>' +
      '<dd class="body-copy">' + esc(back || "Chưa nhập") + '</dd></dl></section>').join(""));
  };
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
    item.dataset.cardId = card.id || crypto.randomUUID();
    item.innerHTML = "<legend></legend>" + textarea("Mặt trước", "front", card.front, 'required maxlength="400" rows="2"') +
      textarea("Mặt sau", "back", card.back, 'required maxlength="1000" rows="2"') +
      select("Cơ quan liên quan", "organ", option("", "Chưa liên kết") + options(organs, card.organId)) +
      button("Xóa thẻ này", "data-remove");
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
  modal.querySelector("[data-import-cards]").onclick = () => openBulkImportDialog("flash", {
    existingCount: list.childElementCount, organs, systemId: modal.querySelector("[name=system]").value,
    onImport(items) {
      const blank = list.childElementCount === 1 &&
        ![...list.firstElementChild.querySelectorAll("textarea, select")].some((field) => field.value.trim());
      if (list.childElementCount - Number(blank) + items.length > 100) {
        throw new ApiError("Mỗi bộ thẻ tối đa 100 thẻ.", { status: 422 });
      }
      if (blank) list.firstElementChild.remove();
      const added = items.map(append);
      return () => added[0]?.querySelector("[name=front]").focus();
    },
  });
}

function renderTeacher(root, decks, anatomy, refresh, initialEdit) {
  root.innerHTML = '<div class="actions">' + button("Tạo bộ thẻ", "data-create", "primary") + '</div>' +
    (decks.map((deck, index) => '<article class="panel cloud-resource-card"><h3>' + esc(deck.title) +
      '</h3><p>' + badge(status[deck.state] || deck.state) + ' · ' + (deck.cards?.length || 0) + ' thẻ</p>' +
      (deck.reviewReason ? '<p>' + esc(deck.reviewReason) + '</p>' : '') +
      (deck.state === "pending" ? '' : button("Sửa bộ thẻ", 'data-edit="' + index + '"')) + '</article>').join("") ||
      empty("Bạn chưa có bộ thẻ ghi nhớ."));
  root.querySelector("[data-create]").onclick = () => editDeck(null, anatomy, refresh);
  const requested = decks.find((deck) => deck.id === initialEdit && deck.state !== "pending");
  if (requested) editDeck(requested, anatomy, refresh);
  root.querySelectorAll("[data-edit]").forEach((control) => {
    control.onclick = () => editDeck(decks[Number(control.dataset.edit)], anatomy, refresh);
  });
}

export async function mountCloudFlashcards(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const teacher = page.startsWith("teacher-");
  const reference = teacher ? null : assignmentReference();
  let initialEdit = new URLSearchParams(location.search).get("edit");
  const back = teacher ? link("teacher-library", "Về kho học liệu") : "";

  async function refresh() {
    root.innerHTML = '<p role="status">Đang tải bộ thẻ…</p>';
    try {
      const [decks, catalog, task] = reference
        ? await Promise.all([openAssignedDeck(reference).then((deck) => [deck]), null, cloudAssignmentItem(reference)])
        : await Promise.all([getCloudFlashcards(), teacher ? publicAnatomy() : null, null]);
      const title = teacher ? "Soạn thẻ ghi nhớ" : "Ôn thẻ ghi nhớ";
      root.innerHTML = heading(title, "", back) + (task ? assignmentBanner(task) : "") + '<div class="stack" data-cards></div>';
      const cards = root.querySelector("[data-cards]");
      if (teacher) {
        renderTeacher(cards, decks, catalog, refresh, initialEdit);
        initialEdit = null;
      }
      else renderStudent(cards, decks, refresh);
    } catch (error) {
      if (error.status === 401) {
        await classroomSignOut();
        redirectToRoleLogin();
        return;
      }
      root.innerHTML = heading("Chưa tải được thẻ ghi nhớ", error.message, back + button("Thử lại", "data-retry"));
      root.querySelector("[data-retry]").onclick = refresh;
    }
  }
  await refresh();
}
