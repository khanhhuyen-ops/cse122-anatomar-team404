import {
  getPublicCatalog,
  getPublicSystemCatalog,
  getPublicSuggestion,
  submitPublicSuggestion,
} from "../api.js";
import { mountOrganModel } from "./role-viewer.js";
import { esc, filterText, icon } from "./role-ui.js";
import { cloudSource } from "./data-source.js";
import { isPublicSample, lookupVisitorSuggestion, publicSampleLink, publicSampleUrl, submitVisitorSuggestion } from "../services/visitor-cloud-service.js";
import { bodySystemIcon } from "./icons.js";
import { bindLessonVideos, isLessonVideo, lessonVideo, resourceCredit } from "./lesson-video.js";
import { publicOrganVideos, safeUrl } from "./role-content.js";

const page = document.body.dataset.page;
const cloud = cloudSource();
const labels = {
  pending: "Đang chờ xử lý",
  accepted: "Đã tiếp nhận",
  rejected: "Bị từ chối",
  fulfilled: "Đã có học liệu",
};
const previewModelRequests = new WeakMap();

function localAsset(path) {
  return /^assets\/(?:[\w-]+\/)*[\w.-]+$/i.test(path || "") ? `../${path}` : path;
}

function systemName(systems, id) {
  return systems.find((entry) => entry.id === id)?.nameVi || "Hệ cơ quan";
}

function belongsToSystem(organ, systemId) {
  return (organ.systemIds || [organ.systemId]).includes(systemId);
}

function featuredOrgans(catalog) {
  const organsById = new Map(catalog.organs.map((organ) => [organ.id, organ]));
  return catalog.featuredOrganIds.map((id) => organsById.get(id)).filter(Boolean);
}

function previewHref(systemId, organId) {
  return `visitor-organ-preview.html?system=${encodeURIComponent(systemId)}&amp;organ=${encodeURIComponent(organId)}`;
}

function systemDetailHref(systemId) {
  return `visitor-systems-overview.html?detail=${encodeURIComponent(systemId)}`;
}

function previewMedia(organ, catalog) {
  const version = catalog.publishedLessons.find((entry) => entry.organId === organ.id)?.version;
  const resources = version?.resources || [];
  const resourceAssets = resources.map((resource) => catalog.assets.find((entry) =>
    entry.id === resource.assetId)).filter(Boolean);
  const meshName = organ.id.split(".").at(-1);
  const featuredAssets = catalog.featuredAssets.filter((entry) =>
    entry.organId ? entry.organId === organ.id : entry.meshName === meshName);
  const isModel = (entry) => entry.kind === "model" && entry.path?.trim();
  const model = resourceAssets.find(isModel) || featuredAssets.find(isModel);
  const asset = model || resourceAssets.find((entry) => entry.kind !== "model") ||
    featuredAssets.find((entry) => entry.kind !== "model");
  const image = asset?.kind === "image" ? asset : resources.find((resource) => resource.kind === "image");
  return { version, asset, model, image };
}

function loadFailure(root, error, retry, headingTag = "h1") {
  root.innerHTML = `<section class="visitor-panel" role="alert">
    <${headingTag}>Chưa tải được dữ liệu</${headingTag}>
    <p>${esc(error.message || "Có lỗi khi tải nội dung.")}</p>
    <button class="button button-primary" type="button" data-retry>Thử lại</button>
  </section>`;
  root.querySelector("[data-retry]").addEventListener("click", retry);
}

function mountSystems(root, catalog) {
  const search = new URLSearchParams(location.search);
  const initialQuery = search.get("q") || "";
  const initialSystem = search.get("system") || "";
  let invalidInitialSystem = Boolean(initialSystem && !catalog.systems.some((system) => system.id === initialSystem));
  const systemOptions = catalog.systems.map((system) =>
    `<option value="${esc(system.id)}"${system.id === initialSystem ? " selected" : ""}>${esc(system.nameVi)}</option>`
  ).join("");
  const samples = featuredOrgans(catalog).map((organ) => ({ organ, model: previewMedia(organ, catalog).model }));
  const searchInput = root.querySelector("[name=search]");
  const systemSelect = root.querySelector("[name=system]");
  const results = root.querySelector("[data-system-results]");

  function render() {
    const searchText = searchInput.value.trim();
    const query = filterText(searchText);
    const selectedSystem = systemSelect.value;
    const visible = catalog.systems.filter((system) => {
      const organs = catalog.organs.filter((organ) => belongsToSystem(organ, system.id));
      const text = filterText(`${system.nameVi} ${system.nameEn} ${system.summary || ""} ${organs.map((organ) => organ.nameVi).join(" ")}`);
      return (!selectedSystem || selectedSystem === system.id) && (!query || text.includes(query));
    });
    const hasFilter = Boolean(searchText || selectedSystem || invalidInitialSystem);
    const emptyTitle = invalidInitialSystem
      ? "Hệ cơ quan không tồn tại hoặc chưa được công khai"
      : catalog.systems.length === 0 ? "Chưa có hệ cơ quan công khai" : "Không tìm thấy hệ phù hợp";
    const emptyText = invalidInitialSystem
      ? "Liên kết có thể đã cũ hoặc hệ cơ quan không còn được công khai."
      : catalog.systems.length === 0 ? "Danh mục hệ cơ quan công khai hiện chưa có nội dung."
        : "Thử từ khóa khác hoặc xóa bộ lọc để xem toàn bộ hệ cơ quan.";
    results.innerHTML = !invalidInitialSystem && visible.length
      ? visible.map((system) => {
        const systemSamples = samples.filter(({ organ }) => belongsToSystem(organ, system.id));
        const sample = systemSamples.find(({ model }) => model) || systemSamples[0];
        const allOrgans = catalog.organs.filter((organ) => belongsToSystem(organ, system.id));
        const modelCount = catalog.assets.filter((asset) => asset.kind === "model" &&
          allOrgans.some((organ) => organ.id === asset.organId)).length;
        return `<article class="visitor-system-card">
          <h2 class="with-icon">${bodySystemIcon(system.id)}${esc(system.nameVi)}</h2>
          ${system.summary ? `<p>${esc(system.summary)}</p>` : ""}
          <p class="visitor-meta">${allOrgans.length} cơ quan · ${modelCount} mô hình 3D công khai</p>
          <div class="visitor-card-actions">
            <a class="button button-primary" href="${systemDetailHref(system.id)}">Khám phá hệ</a>
            ${sample ? `<a class="button button-secondary" href="${previewHref(system.id, sample.organ.id)}">${sample.model ? "Xem mô hình mẫu" : "Xem mẫu"}</a>` : ""}
          </div>
        </article>`;
      }).join("")
      : `<div class="visitor-empty" role="status"><h2>${esc(emptyTitle)}</h2>
        <p>${esc(emptyText)}</p>
        ${hasFilter ? '<button class="button" type="button" data-clear>Xóa bộ lọc</button>' : ""}</div>`;
    results.querySelector("[data-clear]")?.addEventListener("click", () => {
      searchInput.value = "";
      systemSelect.value = "";
      invalidInitialSystem = false;
      render();
    });
    const url = new URL(location.href);
    query ? url.searchParams.set("q", searchText) : url.searchParams.delete("q");
    selectedSystem ? url.searchParams.set("system", selectedSystem) : url.searchParams.delete("system");
    history.replaceState(null, "", url);
  }

  searchInput.value = initialQuery;
  systemSelect.innerHTML = `<option value="">Tất cả hệ cơ quan</option>${systemOptions}`;
  searchInput.disabled = false;
  systemSelect.disabled = false;
  searchInput.oninput = () => {
    invalidInitialSystem = false;
    render();
  };
  systemSelect.onchange = () => {
    invalidInitialSystem = false;
    render();
  };
  render();
}

function mountSystemDetail(root, detail) {
  const { system, organs, subdivisions, assets, publishedLessons } = detail;
  if (!system) {
    root.innerHTML = `<section class="visitor-empty" role="status"><h1>Hệ cơ quan không khả dụng</h1>
      <p>Hệ này có thể đã bị lưu trữ hoặc không còn được công khai.</p>
      <a class="button button-primary" href="visitor-systems-overview.html">Về danh mục hệ cơ quan</a></section>`;
    return;
  }
  const featuredIds = new Set(featuredOrgans({ organs, featuredOrganIds: detail.featuredOrganIds || [] }).map((organ) => organ.id));
  const modelCount = assets.filter((asset) => asset.kind === "model").length;
  const organCards = organs.length ? organs.map((organ) => {
    const organAssets = assets.filter((asset) => asset.organId === organ.id);
    const lesson = publishedLessons.find((entry) => entry.organId === organ.id);
    const preview = featuredIds.has(organ.id) ? `<a class="text-link" href="${previewHref(system.id, organ.id)}">Xem mẫu</a>` : "";
    return `<article class="visitor-detail-card"><h3>${esc(organ.nameVi)}</h3>
      ${organ.descriptionVi || organ.summary ? `<p>${esc(organ.descriptionVi || organ.summary)}</p>` : ""}
      <p class="visitor-meta">${organAssets.filter((asset) => asset.kind === "model").length} mô hình công khai${lesson ? " · Có học liệu đã xuất bản" : ""}</p>
      ${preview}</article>`;
  }).join("") : `<p class="visitor-empty" role="status">Chưa có cơ quan công khai thuộc hệ này.</p>`;
  const resourceRows = assets.map((asset) => {
    const href = safeUrl(asset.publicLink || localAsset(asset.path || asset.url || ""), true);
    if (!href) return "";
    return `<li><a href="${esc(href)}" target="${/^https:\/\//i.test(href) ? "_blank" : "_self"}"${/^https:\/\//i.test(href) ? ' rel="noopener noreferrer"' : ""}>${esc(asset.title || asset.name || "Học liệu công khai")}</a><span>${esc(asset.kind || "Tài liệu")}</span></li>`;
  }).filter(Boolean).join("");
  const lessonRows = publishedLessons.map((lesson) => {
    const version = lesson.version || {};
    const source = safeUrl(version.sourceUrl);
    return `<article class="visitor-detail-card"><h3>${esc(version.title || lesson.title || "Học liệu đã xuất bản")}</h3>
      ${version.summary || version.description ? `<p>${esc(version.summary || version.description)}</p>` : ""}
      ${source ? `<a class="text-link" href="${esc(source)}" target="_blank" rel="noopener noreferrer">Mở nguồn học liệu</a>` : ""}
    </article>`;
  }).join("");
  const firstPreview = organs.find((organ) => featuredIds.has(organ.id));
  root.innerHTML = `<nav class="visitor-preview-top" aria-label="Điều hướng hệ cơ quan">
    <a href="visitor-systems-overview.html">← Tất cả hệ cơ quan</a>
    <a href="visitor-topic-suggestion.html?system=${encodeURIComponent(system.id)}">Đề xuất học liệu</a>
  </nav>
  <section class="visitor-heading"><p class="eyebrow">KHÁM PHÁ HỆ CƠ QUAN</p><h1>${esc(system.nameVi)}</h1>
    ${system.summary ? `<p>${esc(system.summary)}</p>` : `<p>Thông tin mô tả chi tiết đang được bổ sung.</p>`}
    <p class="visitor-meta">${organs.length} cơ quan · ${modelCount} mô hình 3D công khai · ${publishedLessons.length} học liệu đã xuất bản</p>
    ${firstPreview ? `<a class="button button-primary" href="${previewHref(system.id, firstPreview.id)}">Xem mẫu trực quan</a>` : ""}
  </section>
  ${subdivisions.length ? `<section class="visitor-panel visitor-detail-section"><h2>Phân nhóm</h2><ul>${subdivisions.map((entry) => `<li>${esc(entry.nameVi || entry.name || "")}</li>`).join("")}</ul></section>` : ""}
  <section class="visitor-detail-section"><h2>Cơ quan thuộc hệ</h2><div class="visitor-detail-grid">${organCards}</div></section>
  <section class="visitor-detail-section"><h2>Học liệu công khai</h2>
    ${lessonRows ? `<div class="visitor-detail-grid">${lessonRows}</div>` : `<p class="visitor-empty" role="status">Chưa có học liệu đã xuất bản cho hệ này.</p>`}
    ${resourceRows ? `<ul class="visitor-resource-list">${resourceRows}</ul>` : `<p class="visitor-note">Chưa có mô hình hoặc tài nguyên đính kèm được công khai.</p>`}
  </section>`;
}

async function mountPreview(root, catalog) {
  const modelRequest = Symbol("visitor-model-request");
  previewModelRequests.set(root, modelRequest);
  const params = new URLSearchParams(location.search);
  const requestedId = params.get("organ");
  const requestedSystem = params.get("system");
  const system = catalog.systems.find((entry) => entry.id === requestedSystem);
  const organs = featuredOrgans(catalog);
  const candidates = requestedSystem === null ? organs : organs.filter((entry) =>
    system && belongsToSystem(entry, system.id));
  const organ = requestedId === null ? candidates[0] : candidates.find((entry) => entry.id === requestedId);
  if (!organ) {
    const unavailable = requestedId !== null || (requestedSystem !== null && !system);
    const title = unavailable ? "Mẫu không khả dụng" : "Chưa có mô hình mẫu";
    let message = "Danh mục công khai chưa có cơ quan để xem trước.";
    if (unavailable) {
      message = "Không tìm thấy mẫu công khai phù hợp với liên kết này.";
    } else if (system) {
      message = `Chưa có cơ quan mẫu công khai cho ${system.nameVi}.`;
    }
    root.innerHTML = `<section class="visitor-panel"><h1>${title}</h1>
      <p>${esc(message)}</p>
      <a class="button button-primary" href="visitor-systems-overview.html">Về hệ cơ quan</a></section>`;
    return;
  }

  const primarySystemId = system?.id ?? (organ.systemIds || [organ.systemId])
    .find((id) => catalog.systems.some((entry) => entry.id === id));
  const { version, asset, model, image } = previewMedia(organ, catalog);
  const modelUrl = model && (cloud && isPublicSample(model.id)
    ? await publicSampleUrl(model.id) : localAsset(model.path));
  const mediaCredit = asset ? [
    typeof asset.author === "string" && asset.author.trim() ? esc(asset.author.trim()) : "",
    typeof asset.license === "string" && asset.license.trim() ? esc(asset.license.trim()) : "",
    safeUrl(asset.sourceUrl)
      ? `<a href="${esc(safeUrl(asset.sourceUrl))}" target="_blank" rel="noopener noreferrer">Nguồn</a>` : "",
  ].filter(Boolean) : [];
  const lessonSource = safeUrl(version?.sourceUrl);
  const videos = await Promise.all(publicOrganVideos(catalog.assets, organ.id).filter(isLessonVideo)
    .map(async (video) => cloud && isPublicSample(video.id)
      ? { ...video, url: await publicSampleUrl(video.id) } : video));
  const choices = organs.filter((entry) => belongsToSystem(entry, primarySystemId)).map((entry) =>
    `<a class="visitor-sample-link${entry.id === organ.id ? " is-active" : ""}"${entry.id === organ.id ? ' aria-current="page"' : ""} href="${previewHref(primarySystemId, entry.id)}">
      ${esc(entry.nameVi)} <span aria-hidden="true">→</span></a>`).join("");

  if (previewModelRequests.get(root) !== modelRequest) return;
  root.innerHTML = `<div class="visitor-preview-top">
    <a href="visitor-systems-overview.html">← Tất cả hệ cơ quan</a>
    <a href="visitor-topic-suggestion.html?system=${encodeURIComponent(primarySystemId)}&organ=${encodeURIComponent(organ.id)}">Đề xuất học liệu</a>
  </div>
  <section class="visitor-heading">
    <p class="eyebrow">MÔ HÌNH MẪU · P02</p>
    <h1>${esc(organ.nameVi)}</h1>
    <p>${esc(systemName(catalog.systems, primarySystemId))}${organ.nameEn ? ` · ${esc(organ.nameEn)}` : ""}</p>
  </section>
  <div class="visitor-preview-grid">
    <section class="visitor-model-panel" aria-label="Mô hình giải phẫu">
      ${model ? `<div class="viewer compact-viewer">
        <div class="viewer-stage" data-organ-stage><p role="status">Đang chuẩn bị mô hình 3D…</p></div>
        <div class="viewer-controls" data-organ-controls></div>
      </div>` : image ? `<img class="visitor-organ-image" src="${esc(localAsset(image.path || image.url))}" alt="${esc(image.altText || organ.nameVi)}">`
      : `<div class="visitor-text-preview"><span aria-hidden="true">✦</span><strong>Mẫu xem trước dạng văn bản</strong>
        <p>${esc(organ.nameVi)} thuộc ${esc(systemName(catalog.systems, primarySystemId))}. Chưa có mô hình được cấp phép và xác minh cho mục này.</p>
      </div>`}
      ${mediaCredit.length ? `<p class="media-credit">${mediaCredit.join(" · ")}</p>` : ""}
    </section>
    <aside class="visitor-panel">
      <h2>Tổng quan</h2>
      <dl class="visitor-facts">
        <div><dt>Hệ cơ quan</dt><dd>${esc(systemName(catalog.systems, primarySystemId))}</dd></div>
        <div><dt>Vị trí</dt><dd>${esc(version?.location || organ.locationVi || "Thông tin vị trí đang được bổ sung.")}</dd></div>
        <div><dt>Vai trò chính</dt><dd>${esc(version?.function || organ.functionVi || "Thông tin chức năng đang được bổ sung.")}</dd></div>
      </dl>
      ${lessonSource ? `<a href="${esc(lessonSource)}" target="_blank" rel="noopener noreferrer">Xem nguồn học liệu</a>` : ""}
      ${videos.length ? `<a class="button button-secondary" href="#organ-animations">${icon('play')}Xem hoạt ảnh</a>` : ""}
      <p class="visitor-note">Đây là bản xem thử công khai, không thay thế học liệu đã được giảng viên kiểm chứng.</p>
      <h3>Mẫu công khai</h3><nav class="visitor-samples" aria-label="Mẫu công khai · ${esc(systemName(catalog.systems, primarySystemId))}">${choices}</nav>
      <a class="button button-primary visitor-register" href="register.html">Tạo tài khoản để học</a>
    </aside>
  </div>
  ${videos.length ? `<section class="visitor-panel" id="organ-animations" aria-labelledby="organ-animations-heading">
    <h2 id="organ-animations-heading">Hoạt ảnh minh họa</h2>
    ${videos.map((video) => `<article><h3>${esc(video.title)}</h3>${lessonVideo(video)}${resourceCredit(video)}</article>`).join("")}
  </section>` : ""}`;
  bindLessonVideos(root);
  if (model) {
    mountOrganModel(root, { url: modelUrl, meshName: model.meshName }, {
      isCurrent: () => previewModelRequests.get(root) === modelRequest,
    });
  }
}

function statusLabel(status) {
  return labels[status] || "Trạng thái chưa xác định";
}

function mountSuggestion(root, catalog) {
  const params = new URLSearchParams(location.search);
  const systemOptions = catalog.systems.map((entry) =>
    `<option value="${esc(entry.id)}"${entry.id === params.get("system") ? " selected" : ""}>${esc(entry.nameVi)}</option>`
  ).join("");
  const organOptions = catalog.organs.map((entry) =>
    `<option value="${esc(entry.id)}"${entry.id === params.get("organ") ? " selected" : ""}>${esc(entry.nameVi)}</option>`
  ).join("");

  root.innerHTML = `<section class="visitor-heading">
    <p class="eyebrow">GÓP Ý HỌC LIỆU · P03</p>
    <h1>Đề xuất chủ đề</h1>
    <p>Gửi nhu cầu bổ sung hệ hoặc cơ quan. Bạn sẽ nhận mã để tra cứu trạng thái và phản hồi sau này.</p>
  </section>
  <div class="visitor-form-grid">
    <section class="visitor-panel">
      <h2>Gửi đề xuất</h2>
      <form data-suggestion-form>
        <p class="visitor-form-status" role="alert" hidden></p>
        <label>Loại đề xuất<select name="topicType" required>
          <option value="system">Hệ cơ quan</option><option value="organ">Cơ quan</option>
        </select></label>
        <label>Hệ cơ quan<select name="systemId" required><option value="">Chọn hệ</option>${systemOptions}</select></label>
        <label data-organ-field hidden>Cơ quan<select name="organId"><option value="">Chọn cơ quan</option>${organOptions}</select></label>
        <label>Loại học liệu cần bổ sung<select name="kind" required>
          <option value="theory">Lý thuyết</option><option value="model">Mô hình 3D</option>
          <option value="animation">Hoạt ảnh</option><option value="svg">Sơ đồ SVG</option>
          <option value="image">Ảnh</option><option value="pdf">PDF</option><option value="video">Video</option>
        </select></label>
        <label>Tên chủ đề<input name="requestedName" minlength="2" maxlength="120" required></label>
        <label>Lý do cần bổ sung<textarea name="note" minlength="10" maxlength="1200" rows="5" required></textarea></label>
        <button type="submit" class="button button-primary">Gửi đề xuất</button>
      </form>
      <div class="visitor-success" data-suggestion-success role="status" aria-live="polite" hidden></div>
    </section>
    <section class="visitor-panel">
      <h2>Tra cứu phản hồi</h2>
      <form data-lookup-form>
        <p class="visitor-form-status" role="alert" hidden></p>
        <label>Mã tra cứu<input name="trackingCode" autocomplete="off" maxlength="${cloud ? 32 : 8}" pattern="[A-Za-z0-9]{${cloud ? 32 : 8}}" required></label>
        <button class="button" type="submit">Tra cứu</button>
      </form>
      <div class="visitor-lookup-result" data-lookup-result aria-live="polite"></div>
    </section>
  </div>`;
  const topicType = root.querySelector("[name=topicType]");
  const systemField = root.querySelector("[name=systemId]");
  const organField = root.querySelector("[name=organId]");
  const organLabel = root.querySelector("[data-organ-field]");
  const nameInput = root.querySelector("[name=requestedName]");
  const noteInput = root.querySelector("[name=note]");
  const suggestionForm = root.querySelector("[data-suggestion-form]");
  const presetOrgan = catalog.organs.find((entry) => entry.id === params.get("organ"));
  if (presetOrgan) {
    topicType.value = "organ";
    systemField.value = (presetOrgan.systemIds || [presetOrgan.systemId])[0];
    nameInput.value = presetOrgan.nameVi;
  }
  const updateOrganChoices = () => {
    const currentId = organField.value || params.get("organ");
    const available = catalog.organs.filter((entry) =>
      (entry.systemIds || [entry.systemId]).includes(systemField.value));
    organField.innerHTML = `<option value="">Chọn cơ quan</option>` + available.map((entry) =>
      `<option value="${esc(entry.id)}"${entry.id === currentId ? " selected" : ""}>${esc(entry.nameVi)}</option>`
    ).join("");
    if (currentId && available.some((entry) => entry.id === currentId)) organField.value = currentId;
  };
  const syncType = () => {
    const isOrgan = topicType.value === "organ";
    organLabel.hidden = !isOrgan;
    organField.required = isOrgan;
    if (!isOrgan) organField.value = "";
  };
  updateOrganChoices();
  topicType.addEventListener("change", syncType);
  syncType();
  systemField.addEventListener("change", () => {
    updateOrganChoices();
  });
  organField.addEventListener("change", () => {
    const organ = catalog.organs.find((entry) => entry.id === organField.value);
    if (organ) nameInput.value = organ.nameVi;
  });
  const validateText = (field, label, minimum, maximum) => {
    const value = field.value.trim();
    let message = "";
    if (!value) message = `${label} không được để trống.`;
    else if (value.length < minimum) message = `${label} cần có ít nhất ${minimum} ký tự.`;
    else if (value.length > maximum) message = `${label} không được vượt quá ${maximum} ký tự.`;
    field.setCustomValidity(message);
    return !message;
  };
  nameInput.addEventListener("input", () => validateText(nameInput, "Tên chủ đề", 2, 120));
  noteInput.addEventListener("input", () => validateText(noteInput, "Lý do cần bổ sung", 10, 1200));
  suggestionForm.addEventListener("reset", () => {
    nameInput.setCustomValidity("");
    noteInput.setCustomValidity("");
    const error = suggestionForm.querySelector(".visitor-form-status");
    error.hidden = true;
    error.textContent = "";
  });
  let submittingSuggestion = false;
  suggestionForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submittingSuggestion) return;
    const form = event.currentTarget;
    const status = form.querySelector(".visitor-form-status");
    status.hidden = true;
    validateText(nameInput, "Tên chủ đề", 2, 120);
    validateText(noteInput, "Lý do cần bổ sung", 10, 1200);
    if (!form.reportValidity()) return;
    const submit = form.querySelector("[type=submit]");
    const submitLabel = submit.textContent;
    const values = Object.fromEntries(new FormData(form));
    values.systemId = values.systemId.trim();
    values.organId = values.organId.trim();
    values.requestedName = nameInput.value.trim();
    values.note = noteInput.value.trim();
    submittingSuggestion = true;
    submit.disabled = true;
    submit.textContent = "Đang gửi đề xuất…";
    form.setAttribute("aria-busy", "true");
    try {
      const result = await (cloud ? submitVisitorSuggestion(values) : submitPublicSuggestion(values));
      form.hidden = true;
      const success = root.querySelector("[data-suggestion-success]");
      success.hidden = false;
      success.innerHTML = `<h3>Đã gửi đề xuất</h3><p>Hãy lưu mã này để tra cứu phản hồi:</p><code>${esc(result.trackingCode)}</code>
        <button type="button" class="button" data-copy-code>Sao chép mã</button><button type="button" class="button" data-new-request>Gửi đề xuất khác</button>`;
      success.querySelector("[data-copy-code]").onclick = async () => {
        try {
          await navigator.clipboard.writeText(result.trackingCode);
          success.querySelector("[data-copy-code]").textContent = "Đã sao chép";
        } catch {
          success.querySelector("[data-copy-code]").textContent = result.trackingCode;
        }
      };
      success.querySelector("[data-new-request]").onclick = () => {
        form.reset();
        form.hidden = false;
        success.hidden = true;
        syncType();
        topicType.focus();
      };
    } catch (error) {
      status.textContent = error.message || "Không gửi được đề xuất. Hãy thử lại.";
      status.hidden = false;
    } finally {
      submittingSuggestion = false;
      submit.disabled = false;
      submit.textContent = submitLabel;
      form.removeAttribute("aria-busy");
    }
  });

  root.querySelector("[data-lookup-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector(".visitor-form-status");
    const resultRoot = root.querySelector("[data-lookup-result]");
    status.hidden = true;
    resultRoot.replaceChildren();
    if (!form.reportValidity()) return;
    const submit = form.querySelector("[type=submit]");
    const submitLabel = submit.textContent;
    submit.disabled = true;
    submit.textContent = "Đang tra cứu…";
    form.setAttribute("aria-busy", "true");
    try {
      const code = new FormData(form).get("trackingCode");
      const result = await (cloud ? lookupVisitorSuggestion(code) : getPublicSuggestion(code));
      resultRoot.innerHTML = `<article class="visitor-lookup-card">
        <span class="visitor-status-chip">${esc(statusLabel(result.status))}</span>
        <h3>${esc(result.requestedName)}</h3>
        <p>Gửi ngày ${new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date(result.createdAt))}</p>
        ${result.responseVi ? `<p>${esc(result.responseVi)}</p>` : "<p>Chưa có phản hồi từ quản trị viên.</p>"}
      </article>`;
    } catch (error) {
      status.textContent = error.message || "Không tra cứu được đề xuất.";
      status.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = submitLabel;
      form.removeAttribute("aria-busy");
    }
  });
}

async function mount() {
  const root = document.querySelector(page === "visitor-organ-preview" ? "#role-main" : "#visitor-main");
  if (!root) return;
  try {
    const params = new URLSearchParams(location.search);
    const detailId = page === "visitor-systems-overview" ? params.get("detail") : null;
    const catalog = await getPublicCatalog({ cloud });
    if (cloud) {
      const cloudAssets = (items) => items
        .filter((asset) => !["model", "video", "animation"].includes(asset.kind) || isPublicSample(asset.id))
        .map((asset) => isPublicSample(asset.id) ? { ...asset, publicLink: publicSampleLink(asset.id) } : asset);
      catalog.assets = cloudAssets(catalog.assets);
      catalog.featuredAssets = cloudAssets(catalog.featuredAssets);
    }
    if (detailId) mountSystemDetail(root, await getPublicSystemCatalog(detailId, { catalog }));
    else if (page === "visitor-systems-overview") mountSystems(root, catalog);
    else if (page === "visitor-organ-preview") await mountPreview(root, catalog);
    else mountSuggestion(root, catalog);
  } catch (error) {
    const list = root.querySelector("[data-system-results]");
    loadFailure(list || root, error, mount, list ? "h2" : "h1");
  }
}

mount();
