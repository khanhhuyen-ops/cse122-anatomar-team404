import { getSession as getCloudProfile } from "../services/auth-service.js";
import { mountCloudOrganStudy } from "./cloud-study.js";
import { field, textarea, select, option, link, button, date, heading, redirectToRoleLogin, badge, esc, dialog, run, feedback } from "./role-ui.js";
import {
  resourceSignOut, resourceManager,
  listResources, listOrganModelCatalog, libraryLockedResources, resourceRelations, saveResource, deleteResource,
  saveLibraryMetadata, setResourceArchived, setCatalogArchived,
  retryResourceCleanup, readUploadedHeartPart,
} from "../services/resource-service.js";

import { openLessonMedia, renderLessonMedia } from "./lesson-media.js";
import { atlasPublicSettings, loadCuratedMediaUrl } from "../services/cloud-atlas-service.js";
import { cloudOrganMemory } from "../services/classroom-service.js";

const types = { glb: "Mô hình GLB", usdz: "Mô hình USDZ", pdf: "Tài liệu PDF", image: "Ảnh", video: "Video MP4" };
const catalogTypes = { ...types, svg: "Sơ đồ SVG" };
const editableStates = { draft: "Bản nháp", published: "Đã xuất bản" };
const states = { ...editableStates, archived: "Đã lưu trữ" };
const catalogStates = { ...states, ready: "Sẵn sàng", pending: "Chờ duyệt", rejected: "Đã từ chối" };
const rightsStates = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận" };
const formats = { glb: ".glb", usdz: ".usdz", pdf: ".pdf", image: ".png,.jpg,.jpeg,.webp", video: ".mp4" };
const stateColor = { draft: "warn", published: "good", archived: "muted", ready: "good", pending: "warn", rejected: "muted" };
const choices = (all, selected) => Object.entries(all).map(([key, label]) => option(key, label, selected)).join("");
const related = (all, selected) => option("", "Chưa liên kết", selected) +
  all.map((row) => option(row.id, row.name_vi, selected)).join("");

function catalogResources(entries, catalog, query, relations, scopedResource) {
  const aliases = new Map(catalog.map((entry) => [entry.id, entry]));
  const registered = entries.map((entry) => {
    const model = aliases.get(entry.legacy_model_id);
    return { ...entry, catalog: model, rights_status: entry.rights_status ?? model?.rights_status,
      alt_text: entry.alt_text ?? model?.alt_text, license_url: entry.license_url ?? model?.license_url,
      changes: entry.changes ?? model?.changes, mesh_name: entry.mesh_name ?? model?.mesh_name };
  });
  if (scopedResource) return registered;
  const linked = new Set(entries.map((entry) => entry.legacy_model_id));
  const organId = query.get("organ");
  const systemId = query.get("system");
  const organSystems = new Map(relations.organs.map((organ) => [organ.id, organ.system_id]));
  const additional = catalog.filter((entry) => !linked.has(entry.id) &&
    (organId ? entry.organ_id === organId : !systemId || organSystems.get(entry.organ_id) === systemId));
  return registered.concat(additional.map((entry) => ({
    id: entry.id, title: entry.title, description: entry.alt_text, author: entry.author,
    organ_id: entry.organ_id, system_id: organSystems.get(entry.organ_id),
    resource_type: entry.kind === "model" ? (/\.usdz$/i.test(entry.path) ? "usdz" : "glb") : entry.kind,
    status: entry.status, source_url: entry.source_url, license: entry.license,
    rights_status: entry.rights_status, alt_text: entry.alt_text, license_url: entry.license_url,
    changes: entry.changes, mesh_name: entry.mesh_name,
    updated_at: entry.updated_at, catalog: entry, catalogOnly: true,
  })));
}

function sourceAnchor(value, label) {
  const url = value ? URL.parse(value) : null;
  return url?.protocol === "https:" && !url.username && !url.password
    ? '<a href="' + esc(url.href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : "";
}

function needsRightsReview(entry) {
  return entry.rights_status !== "confirmed" ||
    [entry.file_url || entry.catalog?.path, entry.source_url, entry.author, entry.license,
      entry.alt_text || entry.description].some((value) => !value?.trim());
}

function showMetadata(entry, relations) {
  const model = entry.catalog;
  const rows = [
    ["Mã tài nguyên", entry.id], ["Mã danh mục", model?.id], ["Loại", catalogTypes[entry.resource_type]],
    ["Trạng thái", catalogStates[entry.status]], ["Tác giả / đơn vị", entry.author],
    ["Giấy phép", entry.license], ["Mô tả thay thế", entry.alt_text || entry.description],
    ["Điều chỉnh tài nguyên", entry.changes], ["Tên mesh", entry.mesh_name],
    ["Quyền sử dụng công khai", model ? (model.public_use_allowed ? "Được phép" : "Không được phép") : ""],
    ["Xác nhận quyền", rightsStates[entry.rights_status] || rightsStates.pending],
    ["Cơ quan", relations.organs.find((organ) => organ.id === entry.organ_id)?.name_vi],
    ["Hệ cơ quan", relations.systems.find((system) => system.id === entry.system_id)?.name_vi],
    ["Cập nhật gần nhất", entry.updated_at ? date(entry.updated_at) : ""],
  ];
  const sources = sourceAnchor(entry.source_url, "Nguồn học liệu") + ' ' +
    sourceAnchor(entry.license_url, "Điều kiện sử dụng") + ' ' +
    (entry.catalogOnly && !model.r2_key && model.status === "ready" ? sourceAnchor(model.path, "Mở tài liệu ở trang nguồn") : "");
  const modal = dialog("Chi tiết " + entry.title,
    '<dl class="admin-detail-list">' + rows.filter(([, value]) => value).map(([name, value]) =>
      '<div><dt>' + esc(name) + '</dt><dd>' + esc(value) + '</dd></div>').join("") + '</dl>' +
    (sources.trim() ? '<div class="actions">' + sources + '</div>' : ''));
  modal.classList.add("admin-detail-dialog");
}

function editLibraryMetadata(entry, relations, locked, refresh) {
  const model = entry.catalog;
  const fixedLicense = locked || (entry.catalogOnly && (model.library_public_verified || model.r2_key));
  const visibility = model ? '<label class="check"><input type="checkbox" name="publicUseAllowed"' +
    (model.public_use_allowed ? ' checked' : '') + (model.library_public_verified ? '' : ' disabled') +
    '> Được phép dùng công khai</label>' : '';
  dialog("Cập nhật tài nguyên", '<div class="stack">' +
    field("Tên tài nguyên", "title", entry.title, "text", 'required maxlength="140"') +
    (entry.catalogOnly ? '' : textarea("Mô tả", "description", entry.description, 'rows="2" maxlength="2000"')) +
    '<div class="grid two">' +
    select("Cơ quan liên kết", "organId", related(relations.organs, entry.organ_id)) +
    (entry.catalogOnly ? '' : select("Hệ cơ quan", "systemId", related(relations.systems, entry.system_id))) +
    field("URL nguồn HTTPS", "sourceUrl", entry.source_url, "url", 'maxlength="500"') +
    field("Tác giả / đơn vị tạo", "author", entry.author, "text", 'maxlength="150"') +
    field("Điều kiện giấy phép", "license", entry.license || model?.license, "text",
      'maxlength="150"' + (fixedLicense ? ' readonly aria-describedby="library-license-note"' : '')) +
    field("URL giấy phép HTTPS", "licenseUrl", entry.license_url, "url", 'maxlength="500"') +
    '</div>' +
    (fixedLicense ? '<p id="library-license-note" class="muted">Giấy phép của tệp đã duyệt được cập nhật theo quy trình phát hành.</p>' : '') +
    textarea("Mô tả thay thế", "altText", entry.alt_text || entry.description, 'rows="2" maxlength="2000"') +
    textarea("Ghi chú xử lý nguồn", "changes", entry.changes, 'rows="2" maxlength="1000"') +
    (["glb", "usdz"].includes(entry.resource_type) ? field("Tên mesh", "meshName", entry.mesh_name, "text", 'maxlength="150"') : '') +
    select("Tình trạng xác nhận nguồn và giấy phép", "rightsStatus", choices(rightsStates, entry.rights_status || "pending")) +
    visibility + '</div>', async (form) => {
    const fields = Object.fromEntries(new FormData(form));
    fields.publicUseAllowed = Boolean(form.elements.publicUseAllowed?.checked);
    fields.meshName ??= entry.mesh_name || "";
    await saveLibraryMetadata(entry, fields);
    return () => refresh("Đã lưu metadata tài nguyên.");
  }, "Lưu tài nguyên");
}

async function previewCatalog(entry) {
  const modal = dialog("Xem tài nguyên", '<div data-catalog-preview><p role="status">Đang tải tài nguyên…</p></div>');
  const region = modal.querySelector("[data-catalog-preview]");
  try {
    const direct = await loadCuratedMediaUrl(entry.catalog.id);
    if (!modal.open) return;
    await renderLessonMedia(region, { ...entry, direct, meshName: entry.catalog.mesh_name,
      resource_type: entry.resource_type === "svg" ? "image" : entry.resource_type }, () => modal.open);
  } catch (error) {
    if (modal.open) region.textContent = error.message || "Tệp chưa khả dụng.";
  }
}

function edit(entry, relations, query, refresh, adminLibrary) {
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
    select("Trạng thái", "status", choices(adminLibrary ? editableStates : states, entry?.status || "draft")) +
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



export async function mountMemory(control, organ) {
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
  const requested = query.get("resource");
  const adminLibrary = page === "admin-model-library";
  const resourceId = adminLibrary && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requested || "")
    ? requested : null;
  const catalogId = adminLibrary && /^asset\.[a-z0-9._-]+$/i.test(query.get("catalog") || "") ? query.get("catalog") : null;
  const reader = page === "student-organ-model";
  const goBack = reader
    ? link("student-system-view", "Về sơ đồ cơ quan", { view: "svg", organ: query.get("organ"), system: query.get("system") })
    : page === "teacher-visual-builder" ? link("teacher-library", "Về kho học liệu") : "";

  async function refresh(message = "") {
    const filters = Object.fromEntries(
      Array.from(root.querySelectorAll(".filters [name]"), (field) =>
        [field.name, field.type === "checkbox" ? field.checked : field.value]),
    );
    root.innerHTML = '<p class="loading" role="status">Đang tải tài nguyên từ Supabase…</p>';
    try {
      const identity = reader ? null : await resourceManager();
      const isAdmin = identity?.role === "admin";
      if (adminLibrary && !isAdmin) {
        const error = new Error("Trang Quản trị yêu cầu tài khoản quản trị viên.");
        error.status = 403;
        throw error;
      }
      const [registered, relations, catalog, lockedFiles] = await Promise.all([
        listResources({ organ: query.get("organ"), system: query.get("system"), published: reader, ids: resourceId ? [resourceId] : null }),
        reader ? null : resourceRelations(),
        adminLibrary ? listOrganModelCatalog() : [],
        adminLibrary ? libraryLockedResources() : [],
      ]);
      const lockedResources = new Set(lockedFiles);
      let entries = adminLibrary ? catalogResources(registered, catalog, query, relations, resourceId) : registered;
      if (catalogId) entries = entries.filter((entry) => entry.catalog?.id === catalogId);
      if (reader && !query.has("organ") && !query.has("system")) {
        const settings = await atlasPublicSettings();
        const order = new Map((settings.featured_asset_ids || []).map((id, index) => [id, index]));
        entries.sort((first, second) => (order.get(first.legacy_model_id) ?? Infinity) -
          (order.get(second.legacy_model_id) ?? Infinity));
      }
      const actions = '<div class="actions">' + goBack +
        (reader ? '' : button("Thêm tài nguyên", "data-cloud-add", "primary") +
          button("Thử dọn tệp chờ", "data-cloud-cleanup")) + '</div>';
      const renderTitle = reader ? "Học liệu giải phẫu" : adminLibrary ? "Thư viện mô hình" : "Quản lý tài nguyên";
      const clearScope = resourceId || catalogId || query.get("organ") || query.get("system")
        ? link(page, "Xem tất cả tài nguyên", { source: "cloud" }) : '';
      const memory = reader && query.get("organ")
        ? '<div class="actions"><button type="button" class="secondary" data-cloud-memory hidden></button></div>' : '';
      const uploadedHeart = reader && query.get("organ") === "organ.heart"
        ? button("Xem van động mạch chủ", "data-uploaded-heart") : "";
      root.innerHTML = heading(renderTitle, "", actions) + clearScope + memory + uploadedHeart +
        '<div class="filters">' + field("Tìm tài nguyên", "search", filters.search || "", "search") +
        select("Loại tài nguyên", "kind", option("", "Tất cả các loại") + choices(adminLibrary ? catalogTypes : types, filters.kind)) +
        (reader ? '' : select("Trạng thái", "filterStatus", option("", "Tất cả trạng thái") +
          choices(adminLibrary ? catalogStates : states, filters.filterStatus))) +
        (adminLibrary ? '<label class="check"><input type="checkbox" name="pendingRights"' +
          ((filters.pendingRights ?? query.get("rights") === "pending") ? ' checked' : '') +
          '> Chờ xác nhận nguồn hoặc giấy phép</label>' : '') +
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
        const pendingRights = root.querySelector("[name=pendingRights]")?.checked;
        const shown = entries.filter((entry) => (!type || entry.resource_type === type) &&
          (!state || entry.status === state) &&
          (!pendingRights || needsRightsReview(entry)) &&
          `${entry.title} ${entry.description || ""} ${entry.author || ""} ${entry.catalog?.path || ""}`.toLocaleLowerCase("vi").includes(needle));
        list.innerHTML = shown.map((entry) => {
          const owns = identity && !entry.catalogOnly && (isAdmin || entry.created_by === identity.userId);
          const archived = entry.status === "archived";
          const isR2 = entry.storage_provider === "r2" || entry.organ_models?.r2_key || entry.catalog?.r2_key;
          const preview = !entry.catalogOnly || (isR2 && entry.catalog.status === "ready" && entry.catalog.public_use_allowed);
          const editAction = owns && (!adminLibrary || (!archived && !lockedResources.has(entry.id)))
            ? button(adminLibrary ? "Sửa tệp" : "Sửa", 'data-cloud-edit="' + esc(entry.id) + '"') : "";
          const lifecycleAction = adminLibrary
            ? button(archived ? "Khôi phục" : "Lưu trữ", 'data-cloud-archive="' + esc(entry.id) + '"',
              archived ? "secondary" : "danger-outline")
            : owns ? button("Xóa", 'data-cloud-delete="' + esc(entry.id) + '"', "danger-outline") : "";
          return '<article class="panel cloud-resource-card"><h2>' + esc(entry.title) + '</h2>' +
            (entry.description ? '<p>' + esc(entry.description) + '</p>' : '') + '<p>' +
            badge(catalogTypes[entry.resource_type] || entry.resource_type) + ' ' +
            badge(isR2 ? "R2" : entry.catalogOnly ? "Danh mục" : "Tệp mẫu") + ' ' +
            badge(catalogStates[entry.status], stateColor[entry.status]) +
            (adminLibrary && needsRightsReview(entry) ? ' ' + badge("Chờ xác nhận nguồn hoặc giấy phép", "warn") : '') +
            '</p><div class="actions">' +
            (preview ? button("Xem tài nguyên", 'data-cloud-preview="' + esc(entry.id) + '"') : '') +
            (adminLibrary ? button("Xem chi tiết", 'data-cloud-metadata="' + esc(entry.id) + '"') : '') +
            (adminLibrary ? button("Sửa metadata", 'data-cloud-library-edit="' + esc(entry.id) + '"') : '') +
            editAction + lifecycleAction +
            '</div></article>';
        }).join("") || '<p class="empty">Không có tài nguyên phù hợp.</p>';
      }
      root.querySelector(".filters").addEventListener("input", renderList);
      list.onclick = (event) => {
        const control = event.target.closest("button");
        if (!control) return;
        const id = control.dataset.cloudPreview || control.dataset.cloudMetadata || control.dataset.cloudLibraryEdit || control.dataset.cloudEdit ||
          control.dataset.cloudArchive || control.dataset.cloudDelete;
        const entry = entries.find((resource) => resource.id === id);
        if (!entry) return;
        if (control.dataset.cloudPreview) {
          if (entry.catalogOnly) void previewCatalog(entry);
          else openLessonMedia(entry, control);
        }
        if (control.dataset.cloudMetadata) showMetadata(entry, relations);
        if (control.dataset.cloudLibraryEdit) editLibraryMetadata(entry, relations, lockedResources.has(entry.id), refresh);
        if (control.dataset.cloudEdit) edit(entry, relations, query, refresh, adminLibrary);
        if (control.dataset.cloudArchive) {
          const archive = entry.status !== "archived";
          const action = archive ? "Lưu trữ" : "Khôi phục";
          const description = archive ? " Bạn có thể khôi phục tài nguyên sau." : "";
          dialog(action + " tài nguyên", '<p>' + action + ' «' + esc(entry.title) + '»?' + description + '</p>',
            async () => {
              if (entry.catalogOnly) await setCatalogArchived(entry, archive);
              else await setResourceArchived(entry, archive);
              return () => refresh(archive ? "Đã lưu trữ tài nguyên." : "Đã khôi phục tài nguyên.");
            }, action, archive);
        }
        if (control.dataset.cloudDelete) dialog("Xóa tài nguyên", '<p>Xóa «' + esc(entry.title) + '» khỏi thư viện tài nguyên?</p>',
          async () => {
            const result = await deleteResource(entry);
            return () => refresh(result.cleanup.pending ? "Đã xóa bản ghi. Tệp R2 đang chờ dọn." : "Đã xóa tài nguyên.");
          }, "Xóa", true);
      };
      root.querySelector("[data-cloud-add]")?.addEventListener("click", () => edit(null, relations, query, refresh, adminLibrary));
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
        redirectToRoleLogin();
      } else if (error.status === 403) {
        root.innerHTML = heading("Bạn không có quyền quản lý tài nguyên", error.message,
          '<div class="actions">' + goBack + button("Đổi tài khoản", "data-cloud-change-account") + '</div>');
        root.querySelector("[data-cloud-change-account]").onclick = async () => { await resourceSignOut(); await refresh(); };
      } else displayFailure(root, error, refresh);
    }
  }

  await refresh();
}
