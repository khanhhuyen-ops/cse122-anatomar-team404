import { button, empty, esc, feedback, field, filterText, heading, href, link, options, redirectToRoleLogin,
  run, select } from "./role-ui.js";
import { bodySystemIcon } from "./icons.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { loadAtlasCatalog, loadAtlasModelUrl, loadCuratedMediaUrl, publicAnatomy } from "../services/cloud-atlas-service.js";
import { publishedAtlasLessons } from "../services/cloud-material-service.js";
import { ApiError } from "../services/http-client.js";
import { bindOrganMediaCards, loadOrganLearning, organFacts, organMediaCards } from "./organ-learning.js";
import { mountAtlas } from "./role-viewer.js";
import { textbookLink } from "./textbook-pages.js";
import { studentSuggestionDialog } from "./student-suggestions.js";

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
    status.textContent = "";
  } catch (error) {
    if (error.status === 404) {
      status.textContent = "Sơ đồ lồng ngực chưa được công bố.";
    } else {
      status.textContent = "Chưa tải được sơ đồ lồng ngực. Bạn có thể thử lại.";
      retry.hidden = false;
    }
  }
}

export async function mountCloudAtlas(profile) {
  const root = document.querySelector("#role-main");
  const params = new URLSearchParams(location.search);
  const svg = params.get("view") === "svg";
  const links = '<nav class="segmented" aria-label="Chế độ xem">' +
    link(page, "Atlas 3D", { source: "cloud", view: "atlas" }, svg ? "secondary" : "primary") +
    link(page, "Sơ đồ SVG", { source: "cloud", view: "svg", system: params.get("system") }, svg ? "primary" : "secondary") +
    link(page, "Giáo trình", { view: "textbook" }, "secondary") + '</nav>';
  let comparisonLoading = false;
  async function compare(data) {
    if (comparisonLoading) return;
    comparisonLoading = true;
    feedback("");
    try {
      const [anatomy, published, { openOrganCompareDialog }] = await Promise.all([
        data ?? publicAnatomy(), publishedAtlasLessons("organ", null), import("./student-study-tools.js"),
      ]);
      if (published.unavailable) {
        throw new ApiError("Chưa tải được học liệu để so sánh. Vui lòng thử lại.", { status: 503 });
      }
      const byOrgan = new Map();
      for (const lesson of published.lessons) {
        if (!byOrgan.has(lesson.organId)) byOrgan.set(lesson.organId, lesson);
      }
      const lessons = anatomy.organs.map((organ) => {
        const lesson = byOrgan.get(organ.id);
        return {
          id: "fallback.lesson." + organ.id, organId: organ.id, systemId: organ.systemId,
          title: organ.nameVi, descriptionVi: organ.descriptionVi, ...lesson,
          location: lesson?.location || organ.location,
          function: lesson?.function || organ.function,
        };
      });
      openOrganCompareDialog({ ...anatomy, lessons }, params.get("organ"), { source: "cloud" });
    } catch (error) {
      if (error.status === 401 && profile) {
        redirectToRoleLogin();
        return;
      }
      if (error.status === 401 || error.status === 403) {
        throw new ApiError("Chưa thể mở học liệu để so sánh. Vui lòng thử lại.", { status: error.status });
      }
      throw error;
    } finally {
      comparisonLoading = false;
    }
  }
  const compareControl = button("So sánh 2 cơ quan", "data-cloud-compare");
  if (!svg) {
    root.innerHTML = heading("Atlas 3D toàn thân", "Chọn mẫu cơ thể, lớp hiển thị và cấu trúc cần quan sát.", links + compareControl) +
      '<div class="atlas" data-cloud-atlas></div>';
    root.querySelector("[data-cloud-compare]").onclick = (event) =>
      run(event.currentTarget, () => compare());
    mountAtlas(root.querySelector("[data-cloud-atlas]"), "Chưa tải được mô hình. Hãy thử lại hoặc mở Sơ đồ SVG.", {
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
    const [details, diagrams] = await Promise.all([
      selected ? loadOrganLearning(selected, Boolean(profile)) : null,
      publishedAtlasLessons('visual', system.id),
    ]);
    const media = details?.media || [];
    const organHref = (systemId, organ) => route({ view: "svg", system: systemId, organ });
    const detail = selected ? '<section class="panel structure-card stack"><small class="with-icon">' +
      bodySystemIcon(system.id) + esc(system.nameVi) + '</small><h2 class="literary">' + esc(selected.nameVi) + '</h2>' +
      organFacts(selected, details.lesson) + (details.unavailable ? '<p role="status">Chưa tải được bài học đã xuất bản.</p>' : '') +
      '<div class="actions">' + link('student-organ-model', 'Mở bài học chi tiết', { system: system.id, organ: selected.id }) +
      (media.some(({ tab }) => tab === 'model') ? link('student-organ-model', 'Xem mô hình 3D', {
        system: system.id, organ: selected.id, tab: 'model',
      }) : '') + textbookLink(system.id, selected, data.organs) +
      button('So sánh cơ quan này', 'data-cloud-compare-organ') +
      (profile?.role === 'student' ? button('Gửi đề xuất học liệu', 'data-atlas-suggestion') :
        !details.lesson ? link('visitor-topic-suggestion', 'Gửi đề xuất học liệu', { system: system.id, organ: selected.id }) : '') +
      '</div>' + (media.length ? '<div class="grid two">' + organMediaCards(media) + '</div>' : '') + '</section>'
      : '<section class="panel"><h2>Thông tin cấu trúc</h2>' + empty('Chọn một cơ quan trên sơ đồ hoặc trong danh mục.') + '</section>';
    root.innerHTML = heading("Sơ đồ hệ cơ quan", system.nameVi, links + compareControl) +
      '<div class="atlas-grid"><div class="stack"><section class="panel"><h2>Sơ đồ toàn thân</h2>' +
      bodyAtlasMarkup() + '</section>' + detail +
      diagrams.lessons.map(({ id, title, annotations }) => !annotations?.length ? '' :
        '<details class="panel"' + (params.get('diagram') === id ? ' open' : '') + '><summary>' + esc(title) + '</summary><div class="organ-links">' + annotations.map(({ organId, labelVi }) =>
          '<a href="' + esc(organHref(system.id, organId)) + '"' + (selected?.id === organId ? ' aria-current="true"' : '') +
          '>' + esc(labelVi) + '</a>').join('') + '</div></details>').join('') +
      (system.id === "circulatory" && !selected ? '<section class="panel stack" data-cloud-thorax><h2>Sơ đồ lồng ngực</h2>' +
        '<img width="500" height="360" alt="Tim nằm giữa hai phổi trên sơ đồ lồng ngực" hidden>' +
        '<p role="status">Đang tải sơ đồ lồng ngực…</p>' + button("Thử tải sơ đồ", "", "secondary") +
        '<p>AnatomAR · tham khảo <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy">OpenStax</a> · ' +
        '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p></section>' : '') +
      '</div>' +
      '<section class="panel"><h2>Cấu trúc giải phẫu</h2>' +
      select("Hệ cơ quan", "system", options(data.systems, system.id)) +
      field("Tìm cơ quan", "search", "", "search") + '<div class="organ-links" data-organ-list></div></section></div>';
    root.querySelector("[data-cloud-compare]").onclick = (event) => run(event.currentTarget, () => compare(data));
    root.querySelector('[data-cloud-compare-organ]')?.addEventListener('click', (event) =>
      run(event.currentTarget, () => compare(data)));
    root.querySelector('[data-atlas-suggestion]')?.addEventListener('click', () =>
      studentSuggestionDialog(data, { systemId: system.id, organId: selected.id }));
    bindOrganMediaCards(root, media);
    const list = root.querySelector("[data-organ-list]");
    const search = root.querySelector("[name=search]");
    function renderList() {
      const query = filterText(search.value);
      list.innerHTML = organs.filter((organ) => filterText([organ.nameVi, organ.nameEn, organ.ta2?.latin].filter(Boolean).join(' ')).includes(query))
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
    root.querySelector("[data-retry]").onclick = (event) => run(event.currentTarget, () => mountCloudAtlas(profile));
  }
}
