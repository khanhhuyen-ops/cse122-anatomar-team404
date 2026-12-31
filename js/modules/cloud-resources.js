import { getSession as getCloudProfile } from "../services/auth-service.js";
import { mountCloudOrganStudy } from "./cloud-study.js";
import { field, textarea, select, option, link, button, heading, badge, esc, dialog, run, feedback } from "./role-ui.js";
import {
  resourcesConfigured, hasResourceSession, resourceSignIn, resourceSignOut, resourceManager,
  listResources, resourceRelations, resourceUrl, saveResource, deleteResource, retryResourceCleanup, readUploadedHeartPart,
} from "../services/resource-service.js";

import { arControls, bindCloudAr } from "./cloud-ar.js";
import { atlasPublicSettings } from "../services/cloud-atlas-service.js";
import { cloudOrganMemory } from "../services/classroom-service.js";

const types = { glb: "Mô hình GLB", usdz: "Mô hình USDZ", pdf: "Tài liệu PDF", image: "Ảnh", video: "Video MP4" };
const states = { draft: "Bản nháp", published: "Đã xuất bản", archived: "Đã lưu trữ" };
const formats = { glb: ".glb", usdz: ".usdz", pdf: ".pdf", image: ".png,.jpg,.jpeg,.webp", video: ".mp4" };
const stateColor = { draft: "warn", published: "good", archived: "muted" };
const choices = (all, selected) => Object.entries(all).map(([key, label]) => option(key, label, selected)).join("");
const related = (all, selected) => option("", "Chưa liên kết", selected) +
  all.map((row) => option(row.id, row.name_vi, selected)).join("");

function preview(entry, closeFocus) {
  const fixedTitle = esc(entry.title);
  const canPlay = ["glb", "video", "image"].includes(entry.resource_type);
  const modal = dialog("Xem tài nguyên", '<section data-resource-preview aria-busy="true"><h3>' + fixedTitle +
    '</h3><p>' + esc(entry.description) + '</p>' +
    [entry.author, entry.license, entry.source_url].filter(Boolean).map((line) => '<p class="muted">' + esc(line) + '</p>').join('') +
    '<img class="lesson-image" data-cloud-thumbnail alt="" hidden><div data-cloud-preview-content></div>' +
    '<p role="status" data-cloud-preview-status>Đang kiểm tra quyền truy cập…</p></section>');
  const body = modal.querySelector("[data-resource-preview]");
  const content = modal.querySelector("[data-cloud-preview-content]");
  const status = modal.querySelector("[data-cloud-preview-status]");
  const isCurrent = () => modal.open && modal.isConnected;
  modal.addEventListener("close", () => closeFocus?.focus(), { once: true });
  (async () => {
    try {
      if (entry.thumbnail_url && entry.resource_type !== "image") {
        const thumbnail = modal.querySelector("[data-cloud-thumbnail]");
        resourceUrl(entry, "thumbnail").then((url) => {
          if (!isCurrent()) return;
          thumbnail.addEventListener("load", () => { thumbnail.hidden = false; }, { once: true });
          thumbnail.src = url;
        }).catch(() => {});
      }
      const url = await resourceUrl(entry);
      if (!isCurrent()) return;
      const open = '<a class="button secondary" href="' + esc(url) +
        '" target="_blank" rel="noopener noreferrer">Mở hoặc tải tệp</a>';
      if (canPlay) {
        if (entry.resource_type === "glb") {
          content.innerHTML = '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage></div>' +
            '<div class="viewer-controls" data-organ-controls></div></div><div class="actions">' + open + arControls(entry) + '</div>';
          bindCloudAr(content, entry);
          const { mountOrganModel } = await import("./role-viewer.js");
          if (isCurrent()) await mountOrganModel(content, { url, title: entry.title }, { isCurrent });
        } else {
          content.innerHTML = entry.resource_type === "image"
            ? '<img class="lesson-image" src="' + esc(url) + '" alt="' + fixedTitle + '">'
            : '<video controls preload="metadata" class="lesson-image" src="' + esc(url) + '" aria-label="' + fixedTitle + '"></video>';
          content.insertAdjacentHTML("beforeend", '<div class="actions">' + open + '</div>');
          const media = content.querySelector("img, video");
          media.addEventListener("error", () => {
            status.hidden = false;
            status.textContent = "Không mở được bản xem trước. Hãy tải tệp hoặc mở lại tài nguyên.";
          }, { once: true });
        }
      } else content.innerHTML = open;
      if (isCurrent() && status.textContent.startsWith("Đang")) status.hidden = true;
    } catch (error) {
      if (isCurrent()) status.textContent = error.message || "Không xem được tài nguyên.";
    } finally {
      if (isCurrent()) body.removeAttribute("aria-busy");
    }
  })();
}

function edit(entry, relations, query, refresh) {
  const defaultOrgan = query.get("organ") ?? "";
  const defaultSystem = query.get("system") ?? "";
  const initialType = entry?.resource_type || "glb";
  const modal = dialog(entry ? "Sửa tài nguyên" : "Thêm tài nguyên", '<div class="stack">' +
    field("Tên tài nguyên", "title", entry?.title, "text", 'required maxlength="140"') +
    textarea("Mô tả", "description", entry?.description, 'rows="2" maxlength="2000"') +
    field("URL nguồn HTTPS", "sourceUrl", entry?.source_url, "url", 'maxlength="500"') +
    '<div class="grid two">' + field("Tác giả", "author", entry?.author, "text", 'maxlength="150"') +
    field("Điều kiện sử dụng", "license", entry?.license, "text", 'maxlength="150"') + '</div>' +
    '<div class="grid two">' +
    select("Loại tệp", "resourceType", choices(types, initialType)) +
    select("Trạng thái", "status", choices(states, entry?.status || "draft")) +
    select("Hệ cơ quan", "systemId", related(relations.systems, entry?.system_id ?? defaultSystem)) +
    select("Cơ quan", "organId", related(relations.organs, entry?.organ_id ?? defaultOrgan)) + '</div>' +
    '<label>' + (entry ? "Tệp thay thế" : "Tệp tài nguyên") + '<input type="file" name="file"' +
    (entry ? '' : ' required') + ' accept="' + formats[initialType] + '" aria-describedby="resource-file-help"></label>' +
    '<p id="resource-file-help" class="muted">Tối đa 150 MiB cho tệp tài nguyên và 10 MiB cho ảnh thu nhỏ.</p>' +
    '<label>Ảnh thu nhỏ<input type="file" name="thumbnail" accept=".png,.jpg,.jpeg,.webp"></label>' +
    (entry?.thumbnail_url ? '<label class="check"><input type="checkbox" name="removeThumbnail"> Gỡ ảnh hiện tại</label>' : '') +
    '<progress data-resource-progress aria-label="Tiến trình tải tệp" max="100" value="0" hidden></progress>' +
    '<p role="status" data-resource-upload-status hidden></p></div>', async (form) => {
    const fields = Object.fromEntries(new FormData(form));
    const file = form.elements.file.files[0];
    const thumbnail = form.elements.thumbnail.files[0];
    const cancel = modal.querySelector("[data-close]");
    const progress = form.querySelector("[data-resource-progress]");
    const status = form.querySelector("[data-resource-upload-status]");
    cancel.disabled = true;
    status.hidden = false;
    status.textContent = "Đang xác nhận dữ liệu…";
    try {
      const result = await saveResource(entry, { ...fields, file, thumbnail, removeThumbnail: fields.removeThumbnail === "on" },
        (loaded, total) => {
          const percent = Math.min(100, Math.floor(loaded / total * 100));
          progress.hidden = false;
          progress.value = percent;
          status.textContent = percent === 100 ? "Đang xác nhận tệp và lưu metadata…" : `Đang tải tệp… ${percent}%`;
        });
      return () => refresh(result.cleanup.pending ? "Đã lưu tài nguyên. Tệp cũ đang chờ dọn." : "Đã lưu tài nguyên trên Supabase.");
    } finally {
      cancel.disabled = false;
      status.hidden = true;
      progress.hidden = true;
    }
  }, "Lưu tài nguyên");
  const form = modal.querySelector("form");
  form.elements.resourceType.onchange = () => { form.elements.file.accept = formats[form.elements.resourceType.value]; };
  modal.addEventListener("cancel", (event) => {
    if (form.getAttribute("aria-busy") === "true") event.preventDefault();
  });
}

function displayFailure(root, error, reload) {
  root.innerHTML = '<section class="panel">' + heading("Chưa tải được tài nguyên",
    error.message || "Kết nối bị gián đoạn.", button("Thử lại", "data-cloud-retry")) + "</section>";
  root.querySelector("[data-cloud-retry]").onclick = reload;
}

function renderSignIn(root, goBack, ready) {
  root.innerHTML = '<section class="panel cloud-resource-auth">' + heading("Đăng nhập Supabase",
    "Dùng tài khoản đã được cấp quyền để mở tài nguyên trên Cloud.") +
    '<form class="stack">' + field("Email", "email", "", "email", 'required autocomplete="username"') +
    field("Mật khẩu", "password", "", "password", 'required autocomplete="current-password"') +
    '<p class="form-message" role="alert" hidden></p><div class="actions">' +
    '<button type="submit" class="primary">Đăng nhập</button>' + goBack + '</div></form></section>';
  const form = root.querySelector("form");
  form.onsubmit = (event) => {
    event.preventDefault();
    run(event.submitter, async () => {
      await resourceSignIn(form.elements.email.value.trim(), form.elements.password.value);
      form.elements.password.value = "";
      await ready();
    }, form.querySelector(".form-message"));
  };
}

async function mountMemory(control, organ) {
  try {
    let active = await cloudOrganMemory(organ);
    if (!control.isConnected) return;
    function reflect() {
      control.setAttribute("aria-pressed", String(active));
      control.textContent = active ? "Đã thuộc" : "Đánh dấu đã thuộc";
    }
    reflect();
    control.hidden = false;
    control.onclick = () => run(control, async () => {
      active = await cloudOrganMemory(organ, !active);
      reflect();
      feedback(active ? "Đã lưu tiến độ ghi nhớ." : "Đã bỏ đánh dấu cơ quan.");
    });
  } catch (error) {
    if (!control.isConnected || [403, 404].includes(error.status)) return;
    control.hidden = false;
    control.textContent = "Thử tải lại tiến độ";
    control.onclick = () => run(control, () => mountMemory(control, organ));
  }
}

export async function mountCloudResources(page) {
  const root = document.querySelector("#role-main");
  root.classList.add("cloud-resource-page");
  const query = new URLSearchParams(location.search);
  const reader = page === "student-organ-model";
  const goBack = link(page, "Về bản mô phỏng", {
    source: "demo", organ: query.get("organ"), system: query.get("system"),
  });

  async function refresh(message = "") {
    if (!resourcesConfigured()) {
      root.innerHTML = heading("Chưa cấu hình Supabase", "", goBack);
      return;
    }
    if (!hasResourceSession()) {
      renderSignIn(root, goBack, refresh);
      return;
    }
    root.innerHTML = '<p class="loading" role="status">Đang tải tài nguyên từ Supabase…</p>';
    try {
      const identity = reader ? null : await resourceManager();
      const isAdmin = identity?.role === "admin";
      if (page === "admin-model-library" && !isAdmin) {
        const error = new Error("Trang Quản trị yêu cầu tài khoản quản trị viên.");
        error.status = 403;
        throw error;
      }
      const [entries, relations] = await Promise.all([
        listResources({ organ: query.get("organ"), system: query.get("system"), published: reader }),
        reader ? null : resourceRelations(),
      ]);
      if (reader && !query.has("organ") && !query.has("system")) {
        const settings = await atlasPublicSettings();
        const order = new Map((settings.featured_asset_ids || []).map((id, index) => [id, index]));
        entries.sort((first, second) => (order.get(first.legacy_model_id) ?? Infinity) -
          (order.get(second.legacy_model_id) ?? Infinity));
      }
      const actions = '<div class="actions">' + goBack + button("Đăng xuất Cloud", "data-cloud-logout") +
        (reader ? '' : button("Thêm tài nguyên", "data-cloud-add", "primary") +
          button("Thử dọn tệp chờ", "data-cloud-cleanup")) + '</div>';
      const renderTitle = reader ? "Tài nguyên giải phẫu trên Cloud" : "Quản lý tài nguyên trên Cloud";
      const clearScope = query.get("organ") || query.get("system")
        ? link(page, "Xem tất cả tài nguyên", { source: "cloud" }) : '';
      const memory = reader && query.get("organ")
        ? '<div class="actions"><button type="button" class="secondary" data-cloud-memory hidden></button></div>' : '';
      const uploadedHeart = reader && query.get("organ") === "organ.heart"
        ? button("Xem van động mạch chủ", "data-uploaded-heart") : "";
      root.innerHTML = heading(renderTitle, "Supabase · Cloudflare R2", actions) + clearScope + memory + uploadedHeart +
        '<div class="filters">' + field("Tìm tài nguyên", "search", "", "search") +
        select("Loại tài nguyên", "kind", option("", "Tất cả các loại") + choices(types)) +
        (reader ? '' : select("Trạng thái", "filterStatus", option("", "Tất cả trạng thái") + choices(states))) +
        '</div><div class="stack" data-cloud-list></div>' +
        (reader && query.has("organ") ? '<div class="stack" data-cloud-organ-study></div>' : '');
      root.querySelector("[data-uploaded-heart]")?.addEventListener("click", (event) => run(event.currentTarget, async () => {
        const url = await readUploadedHeartPart();
        const modal = dialog("Van động mạch chủ",
          '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage></div>' +
          '<div class="viewer-controls" data-organ-controls></div></div>');
        const { mountOrganModel } = await import("./role-viewer.js");
        await mountOrganModel(modal, { url, title: "Van động mạch chủ" }, { isCurrent: () => modal.open });
      }));
      const memoryControl = root.querySelector("[data-cloud-memory]");
      if (memoryControl) void mountMemory(memoryControl, query.get("organ"));
      const study = root.querySelector("[data-cloud-organ-study]");
      if (study) void getCloudProfile().then((profile) => {
        if (study.isConnected && profile?.role === "student") mountCloudOrganStudy(study, profile.id, query.get("organ"));
      }).catch(() => {
        if (study.isConnected) study.textContent = "Chưa tải được ghi chú và hỏi đáp.";
      });
      const list = root.querySelector("[data-cloud-list]");
      function renderList() {
        const needle = root.querySelector("[name=search]").value.trim().toLocaleLowerCase("vi");
        const type = root.querySelector("[name=kind]").value;
        const state = root.querySelector("[name=filterStatus]")?.value;
        const shown = entries.filter((entry) => (!type || entry.resource_type === type) &&
          (!state || entry.status === state) && `${entry.title} ${entry.description}`.toLocaleLowerCase("vi").includes(needle));
        list.innerHTML = shown.map((entry) => {
          const owns = identity && (isAdmin || entry.created_by === identity.userId);
          return '<article class="panel cloud-resource-card"><h2>' + esc(entry.title) + '</h2>' +
            (entry.description ? '<p>' + esc(entry.description) + '</p>' : '') + '<p>' +
            badge(types[entry.resource_type] || entry.resource_type) + ' ' +
            badge(entry.storage_provider === "r2" || entry.organ_models?.r2_key ? "R2" : "Tệp mẫu") + ' ' +
            badge(states[entry.status], stateColor[entry.status]) + '</p><div class="actions">' +
            button("Xem tài nguyên", 'data-cloud-preview="' + esc(entry.id) + '"') +
            (owns ? button("Sửa", 'data-cloud-edit="' + esc(entry.id) + '"') +
              button("Xóa", 'data-cloud-delete="' + esc(entry.id) + '"', "danger-outline") : '') +
            '</div></article>';
        }).join("") || '<p class="empty">Không có tài nguyên phù hợp.</p>';
      }
      root.querySelector(".filters").addEventListener("input", renderList);
      list.onclick = (event) => {
        const control = event.target.closest("button");
        if (!control) return;
        const id = control.dataset.cloudPreview || control.dataset.cloudEdit || control.dataset.cloudDelete;
        const entry = entries.find((resource) => resource.id === id);
        if (!entry) return;
        if (control.dataset.cloudPreview) preview(entry, control);
        if (control.dataset.cloudEdit) edit(entry, relations, query, refresh);
        if (control.dataset.cloudDelete) dialog("Xóa tài nguyên", '<p>Xóa «' + esc(entry.title) + '» khỏi thư viện Cloud?</p>',
          async () => {
            const result = await deleteResource(entry);
            return () => refresh(result.cleanup.pending ? "Đã xóa bản ghi. Tệp R2 đang chờ dọn." : "Đã xóa tài nguyên.");
          }, "Xóa", true);
      };
      root.querySelector("[data-cloud-add]")?.addEventListener("click", () => edit(null, relations, query, refresh));
      root.querySelector("[data-cloud-logout]").onclick = async () => { await resourceSignOut(); feedback(""); await refresh(); };
      root.querySelector("[data-cloud-cleanup]")?.addEventListener("click", (event) => run(event.currentTarget, async () => {
        const result = await retryResourceCleanup();
        feedback(result.pending ? `Đã dọn ${result.removed} tệp. Còn ${result.pending} tệp chưa dọn được.` :
          `Đã dọn ${result.removed} tệp đủ điều kiện. Lượt tải còn hạn sẽ được dọn sau khi hết hạn.`);
      }));
      renderList();
      feedback(message);
    } catch (error) {
      if (error.status === 401) {
        await resourceSignOut();
        renderSignIn(root, goBack, refresh);
      } else if (error.status === 403) {
        root.innerHTML = heading("Bạn không có quyền quản lý tài nguyên", error.message,
          '<div class="actions">' + goBack + button("Đổi tài khoản Cloud", "data-cloud-change-account") + '</div>');
        root.querySelector("[data-cloud-change-account]").onclick = async () => { await resourceSignOut(); await refresh(); };
      } else displayFailure(root, error, refresh);
    }
  }

  await refresh();
}
