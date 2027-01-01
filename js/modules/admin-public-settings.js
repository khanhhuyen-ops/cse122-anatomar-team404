import { badge, button, dialog, empty, esc, field, link } from "./role-ui.js";
import { callAdmin, readAdminRows } from "../services/cloud-admin-service.js";
import { loadCuratedMediaUrl } from "../services/cloud-atlas-service.js";
import { listResources } from "../services/resource-service.js";
import { renderLessonMedia } from "./lesson-media.js";

const mediaTypes = { model: "glb", svg: "image", image: "image", pdf: "pdf", video: "video" };
const mediaLabels = { model: "Mô hình 3D", svg: "Sơ đồ", image: "Ảnh", pdf: "Tài liệu", video: "Video" };

function publicCards(group, entries, saved, ordered) {
  const rank = new Map(saved.map((id, index) => [id, index + 1]));
  const listed = [...entries].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
  return listed.map((entry, index) => {
    const selected = rank.has(entry.id);
    return '<article class="admin-setting-card"><div class="admin-setting-card-main">' +
      '<label class="check"><input type="checkbox" name="' + group + '" value="' + esc(entry.id) + '"' +
      (selected ? ' checked' : '') + '> <strong>' + esc(entry.label) + '</strong></label><small>' +
      esc(entry.detail) + '</small></div>' +
      (ordered ? '<div class="admin-order">' +
        field("Thứ tự", "displayOrder", rank.get(entry.id) || index + saved.length + 1, "number",
          'min="1" step="1" required data-setting-order aria-label="' + esc("Thứ tự " + entry.label) + '"' +
          (selected ? '' : ' disabled')) + '</div>'
        : button("Xem chi tiết", 'data-setting-asset="' + esc(entry.id) + '"')) +
      '<span data-setting-state>' + badge(selected ? "Đang công khai" : "Chưa chọn", selected ? "good" : "muted") +
      '</span></article>';
  }).join("");
}

async function showPublicAsset(asset, registered) {
  const detail = dialog(asset.title, '<section class="stack" data-public-asset>' +
    '<p>' + esc(asset.alt_text || "") + '</p><p>' +
    esc([asset.author, asset.license].filter(Boolean).join(" · ")) + '</p></section>' +
    '<div class="actions">' + link("admin-model-library", "Mở thư viện", { catalog: asset.id }) + '</div>');
  const preview = detail.querySelector("[data-public-asset]");
  const resource = registered.find((entry) => entry.legacy_model_id === asset.id);
  if (resource) {
    await renderLessonMedia(preview, { ...resource, alt: asset.alt_text }, () => detail.open);
    return;
  }
  if (!asset.r2_key) return;
  try {
    const direct = await loadCuratedMediaUrl(asset.id);
    if (!detail.open) return;
    await renderLessonMedia(preview, { title: asset.title, resource_type: mediaTypes[asset.kind],
      direct, alt: asset.alt_text, meshName: asset.mesh_name, source_url: asset.source_url,
      author: asset.author, license: asset.license }, () => detail.open);
  } catch (error) {
    if (detail.open) preview.insertAdjacentHTML("beforeend", '<p role="alert">' + esc(error.message) + '</p>');
  }
}

export async function publicSettings(root, refresh) {
  const [settings, systems, organs, assets, resources] = await Promise.all([
    readAdminRows("public_settings", { id: "eq.default", select: "*" }),
    readAdminRows("body_systems", { archived_at: "is.null", select: "id,name_vi,is_public", order: "display_order.asc,id.asc" }),
    readAdminRows("organs", { select: "id,name_vi,system_ids,system_id", order: "name_vi.asc,id.asc" }),
    readAdminRows("organ_models", { status: "eq.ready", public_use_allowed: "eq.true",
      select: "id,title,kind,organ_id,license,author,alt_text,mesh_name,r2_key,source_url", order: "title.asc,id.asc" }),
    listResources(),
  ]);
  const current = settings[0];
  if (!current) throw new Error("Thiếu cấu hình công khai mặc định.");
  const saved = {
    systems: current.featured_system_ids,
    organs: current.featured_organ_ids,
    assets: current.featured_asset_ids,
  };
  const systemNames = new Map(systems.map((item) => [item.id, item.name_vi]));
  const organNames = new Map(organs.map((item) => [item.id, item.name_vi]));
  const organsOf = (organ) => new Set([organ.system_id, ...organ.system_ids]);
  const systemCards = systems.map((item) => {
    const related = new Set(organs.filter((organ) => organsOf(organ).has(item.id)).map(({ id }) => id));
    return { id: item.id, label: item.name_vi, detail: related.size + ' cơ quan · ' +
      assets.filter((entry) => related.has(entry.organ_id)).length + ' tài nguyên công khai' };
  });
  const organCards = organs.map((item) => ({
    id: item.id, label: item.name_vi,
    detail: [...organsOf(item)].map((system) => systemNames.get(system)).filter(Boolean).join(", ") || "Chưa gắn hệ",
  }));
  const assetCards = assets.map((item) => ({ id: item.id, label: item.title,
    detail: [mediaLabels[item.kind], organNames.get(item.organ_id), item.license].filter(Boolean).join(" · ") }));
  const groups = [
    ["Hệ cơ quan công khai ở trang Khách", "Chọn hệ và thứ tự hiển thị.", "systems", systemCards, true],
    ["Cơ quan mẫu có thể xem thử", "Chọn cơ quan và thứ tự trong danh sách mẫu.", "organs", organCards, true],
    ["Mô hình, sơ đồ và tài liệu mẫu công khai", "Chọn tài nguyên sẵn sàng và được phép công khai.", "assets", assetCards, false],
  ];
  root.innerHTML = '<form class="panel stack" data-public-settings>' +
    '<output class="admin-settings-summary" data-settings-summary aria-live="polite"></output>' +
    groups.map(([heading, help, key, entries, ordered]) =>
      '<fieldset><legend>' + esc(heading) + '</legend><p class="admin-settings-help">' + esc(help) + '</p>' +
      (publicCards(key, entries, saved[key], ordered) || empty("Chưa có mục đủ điều kiện.")) + '</fieldset>').join("") +
    '<div class="admin-settings-actions"><p role="status" data-settings-save-status></p><div class="actions">' +
    '<button type="submit" class="primary">Lưu cấu hình</button><button type="reset">Đặt lại</button>' +
    link("visitor-systems-overview", "Xem trang Khách") + '</div></div></form>';
  const form = root.querySelector("form");
  const summaries = form.querySelector("[data-settings-summary]");
  const status = form.querySelector("[data-settings-save-status]");
  const cards = Array.from(form.querySelectorAll(".admin-setting-card"), (card) => ({
    selection: card.querySelector('input[type="checkbox"]'),
    rank: card.querySelector("[data-setting-order]"),
    badge: card.querySelector("[data-setting-state]"),
  }));
  const read = (group) => cards.filter(({ selection }) => selection.name === group && selection.checked)
    .sort((a,b) => (a.rank?.valueAsNumber ?? 0) - (b.rank?.valueAsNumber ?? 0))
    .map(({ selection }) => selection.value);
  const selection = () => ({ systems: read("systems"), organs: read("organs"), assets: read("assets") });
  function summary(values) {
    return '<span><strong>' + values.systems.length + '</strong> hệ</span>' +
      '<span><strong>' + values.organs.length + '</strong> cơ quan mẫu</span>' +
      '<span><strong>' + values.assets.length + '</strong> tài nguyên mẫu</span>';
  }
  function reflect() {
    const currentValues = selection();
    summaries.innerHTML = summary(currentValues);
    status.textContent = JSON.stringify(currentValues) !== JSON.stringify(saved)
      ? "Có thay đổi chưa lưu." : "Cấu hình đang dùng đã được tải.";
    for (const { selection, rank, badge: state } of cards) {
      if (rank) rank.disabled = !selection.checked;
      const wasSelected = saved[selection.name].includes(selection.value);
      const changed = selection.checked !== wasSelected;
      const message = changed ? selection.checked ? "Sẽ công khai khi lưu" : "Sẽ ẩn khi lưu"
        : selection.checked ? "Đang công khai" : "Chưa chọn";
      state.innerHTML = badge(message, changed ? "warn" : selection.checked ? "good" : "muted");
    }
  }
  form.addEventListener("input", reflect);
  form.onreset = () => setTimeout(reflect);
  root.querySelectorAll("[data-setting-asset]").forEach((control) => {
    control.onclick = () => showPublicAsset(assets.find((asset) => asset.id === control.dataset.settingAsset), resources);
  });
  form.onsubmit = (event) => {
    event.preventDefault();
    const next = selection();
    dialog("Xác nhận cấu hình công khai", '<div class="admin-settings-summary">' + summary(next) + '</div>',
      async () => {
        await callAdmin("cloud_admin_site_settings", {
          p_systems: next.systems, p_organs: next.organs, p_assets: next.assets,
          p_previous_update: current.updated_at,
        });
        return async () => {
          await refresh();
          const refreshedStatus = document.querySelector("[data-settings-save-status]");
          if (refreshedStatus) refreshedStatus.textContent = "Đã lưu cấu hình công khai.";
        };
      }, "Xác nhận lưu");
  };
  reflect();
}
