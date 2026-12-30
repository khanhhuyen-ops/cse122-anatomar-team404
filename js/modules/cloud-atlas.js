import { button, esc, field, filterText, heading, href, link, options, run, select } from "./role-ui.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { loadAtlasCatalog, loadAtlasModelUrl, loadCuratedMediaUrl, publicAnatomy } from "../services/cloud-atlas-service.js";
import { mountAtlas } from "./role-viewer.js";

const page = "student-system-view";
const route = (params) => href(page, { source: "cloud", ...params });

async function loadThorax(section) {
  if (!section) return;
  const status = section.querySelector("[role=status]");
  const image = section.querySelector("img");
  const retry = section.querySelector("button");
  retry.hidden = true;
  image.hidden = true;
  status.textContent = "Đang tải sơ đồ lồng ngực…";
  retry.onclick = () => run(retry, () => loadThorax(section));
  try {
    const url = await loadCuratedMediaUrl("asset.cloud.thorax");
    if (!section.isConnected) return;
    image.src = url;
    await image.decode();
    image.hidden = false;
    status.textContent = "Tệp Cloudflare R2";
  } catch (error) {
    if (error.status === 404) {
      status.textContent = "Sơ đồ lồng ngực chưa được công bố trên R2.";
    } else {
      status.textContent = "Chưa tải được sơ đồ lồng ngực. Bạn có thể thử lại.";
      retry.hidden = false;
    }
  }
}

export async function mountCloudAtlas() {
  const root = document.querySelector("#role-main");
  const params = new URLSearchParams(location.search);
  const svg = params.get("view") === "svg";
  const links = '<nav class="segmented" aria-label="Chế độ xem">' +
    link(page, "Atlas 3D", { source: "cloud", view: "atlas" }, svg ? "secondary" : "primary") +
    link(page, "Sơ đồ SVG", { source: "cloud", view: "svg", system: params.get("system") }, svg ? "primary" : "secondary") +
    link(page, "Giáo trình", { source: "cloud", view: "textbook" }, "secondary") +
    link(page, "Bản mô phỏng", { source: "demo", view: svg ? "svg" : "atlas" }, "secondary") + '</nav>';
  async function compare(data) {
    const { openOrganCompareDialog } = await import("./student-study-tools.js");
    const lessons = data.organs.map((organ) => ({
      id: "fallback.lesson." + organ.id, organId: organ.id, systemId: organ.systemId,
      title: organ.nameVi, location: organ.location, function: organ.function, descriptionVi: organ.descriptionVi,
    }));
    openOrganCompareDialog({ ...data, lessons }, params.get("organ"), { source: "cloud" });
  }
  const compareControl = button("So sánh 2 cơ quan", "data-cloud-compare");
  if (!svg) {
    root.innerHTML = heading("Atlas 3D toàn thân", "Chọn mẫu cơ thể, lớp hiển thị và cấu trúc cần quan sát.", links + compareControl) +
      '<div class="atlas" data-cloud-atlas></div>';
    root.querySelector("[data-cloud-compare]").onclick = (event) =>
      run(event.currentTarget, async () => compare(await publicAnatomy()));
    mountAtlas(root.querySelector("[data-cloud-atlas]"), "Chưa tải được mô hình từ Cloudflare R2. Hãy thử lại hoặc mở Sơ đồ SVG.", {
      loadCatalog: loadAtlasCatalog, loadModelUrl: loadAtlasModelUrl,
    });
    return;
  }

  root.innerHTML = '<p role="status">Đang tải danh mục cơ quan…</p>';
  try {
    const data = await publicAnatomy();
    if (!data.systems.length) {
      root.innerHTML = heading("Sơ đồ hệ cơ quan", "Chưa có hệ cơ quan công khai.", links);
      return;
    }
    const system = data.systems.find(({ id }) => id === params.get("system")) || data.systems[0];
    const organs = data.organs.filter((organ) => organ.systemId === system.id || organ.systemIds?.includes(system.id));
    const selected = organs.find(({ id }) => id === params.get("organ"));
    const organHref = (systemId, organ) => route({ view: "svg", system: systemId, organ });
    root.innerHTML = heading("Sơ đồ hệ cơ quan", system.nameVi, links + compareControl) +
      '<div class="atlas-grid"><div class="stack"><section class="panel"><h2>Sơ đồ toàn thân</h2>' +
      bodyAtlasMarkup() + '</section>' +
      (system.id === "circulatory" ? '<section class="panel stack" data-cloud-thorax><h2>Sơ đồ lồng ngực</h2>' +
        '<img width="500" height="360" alt="Tim nằm giữa hai phổi trên sơ đồ lồng ngực" hidden>' +
        '<p role="status">Đang tải sơ đồ lồng ngực…</p>' + button("Thử tải sơ đồ", "", "secondary") +
        '<p>AnatomAR · tham khảo <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy">OpenStax</a> · ' +
        '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p></section>' : '') +
      (selected ? '<section class="panel"><h2>' + esc(selected.nameVi) + '</h2><p>' +
        esc(selected.descriptionVi) + '</p><dl><dt>Vị trí</dt><dd>' + esc(selected.locationVi || "Chưa có mô tả.") +
        '</dd><dt>Chức năng</dt><dd>' + esc(selected.functionVi || "Chưa có mô tả.") + '</dd></dl>' +
        link("student-organ-model", "Mở học liệu Cloud", { source: "cloud", system: system.id, organ: selected.id }) +
        '</section>' : '') + '</div>' +
      '<section class="panel"><h2>Cấu trúc giải phẫu</h2>' +
      select("Hệ cơ quan", "system", options(data.systems, system.id)) +
      field("Tìm cơ quan", "search", "", "search") + '<div class="organ-links" data-organ-list></div></section></div>';
    root.querySelector("[data-cloud-compare]").onclick = (event) => run(event.currentTarget, () => compare(data));
    const list = root.querySelector("[data-organ-list]");
    const search = root.querySelector("[name=search]");
    function renderList() {
      const query = filterText(search.value);
      list.innerHTML = organs.filter((organ) => filterText(organ.nameVi + " " + (organ.nameEn || "")).includes(query))
        .map((organ) => '<a href="' + esc(organHref(system.id, organ.id)) + '"' +
          (organ.id === selected?.id ? ' aria-current="page"' : '') + '>' + esc(organ.nameVi) + '</a>').join("") ||
        '<p class="empty">Không có cơ quan phù hợp.</p>';
    }
    search.oninput = renderList;
    root.querySelector("[name=system]").onchange = (event) => {
      location.href = route({ view: "svg", system: event.currentTarget.value });
    };
    renderList();
    void loadThorax(root.querySelector("[data-cloud-thorax]"));
    await mountBodyAtlas(root.querySelector("[data-svg-atlas]"), data, system.id, selected?.id, organHref);
  } catch {
    root.innerHTML = heading("Chưa tải được danh mục Atlas", "Kiểm tra kết nối và thử lại.",
      links + button("Thử lại", "data-retry"));
    root.querySelector("[data-retry]").onclick = (event) => run(event.currentTarget, mountCloudAtlas);
  }
}
