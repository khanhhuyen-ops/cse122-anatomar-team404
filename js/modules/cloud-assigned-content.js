import { assignmentBanner, assignmentReference, bindAssignmentConfirmation } from "./assignment-pages.js";
import { button, dialog, empty, esc, heading, link, run } from "./role-ui.js";
import { cloudAssignmentItem } from "../services/cloud-assignment-service.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { listResources, resourceUrl } from "../services/resource-service.js";

async function previewAssignedResource(resource, scope) {
  const rows = await listResources({ organ: scope.organId, system: scope.systemId, published: true });
  const entry = rows.find(({ id }) => id === resource.id);
  if (!entry) throw new Error("Tài nguyên đã giao hiện chưa khả dụng.");
  const url = await resourceUrl(entry, "file", { inline: true });
  const content = '<a class="button secondary" href="' + esc(url) +
    '" target="_blank" rel="noopener noreferrer">Mở tài nguyên</a>';
  if (entry.resource_type !== "glb") {
    dialog(resource.title, content);
    return;
  }
  const modal = dialog(resource.title, '<div class="viewer compact-viewer"><div class="viewer-stage" data-organ-stage></div>' +
    '<div class="viewer-controls" data-organ-controls></div></div>' + content);
  const { mountOrganModel } = await import("./role-viewer.js");
  await mountOrganModel(modal, { url, assetId: entry.legacy_model_id, title: resource.title }, { isCurrent: () => modal.open });
}

export async function mountAssignedContent(root) {
  const reference = assignmentReference();
  async function render() {
    const data = await cloudAssignmentItem(reference);
    const { assigned, material } = data;
    const showMap = assigned.kind === "reading" || assigned.type === "visual";
    const resources = material?.resources || [];
    const notes = material ? [["Vị trí", material.location], ["Chức năng", material.function], ["Nội dung", material.anatomy]]
      .filter(([, description]) => description).map(([label, description]) =>
        '<section class="panel"><h2>' + label + '</h2><p class="body-copy">' + esc(description) + '</p></section>').join("") : "";
    const scope = { organId: material?.organId, systemId: assigned.systemId };
    root.innerHTML = heading(assigned.title) + assignmentBanner(data) + notes +
      (showMap ? '<section class="panel stack"><h2>Sơ đồ cơ quan</h2>' + bodyAtlasMarkup() +
        '<div data-assigned-annotation aria-live="polite"></div></section>' : "") +
      (resources.length ? '<section class="panel stack"><h2>Tài nguyên đã giao</h2><div class="actions">' +
        resources.map((resource, index) => button(resource.title, 'data-resource="' + index + '"')).join("") +
        '</div></section>' : "") +
      (!showMap && !notes && !resources.length ? empty("Học liệu này chưa có tệp hoặc nội dung để đọc.") : "");
    bindAssignmentConfirmation(root, reference, render);
    root.querySelectorAll("[data-resource]").forEach((control) => {
      control.onclick = () => run(control, () => previewAssignedResource(resources[Number(control.dataset.resource)], scope));
    });
    if (showMap) {
      const anatomy = await publicAnatomy();
      const status = root.querySelector("[data-assigned-annotation]");
      const annotations = new Map((material?.annotations || []).map((row) => [row.organId, row.labelVi]));
      status.innerHTML = link("student-system-view", "Mở Atlas theo hệ", { view: "svg", system: assigned.systemId });
      await mountBodyAtlas(root.querySelector("[data-svg-atlas]"), anatomy, assigned.systemId, null, () => "#", {
        onOrgan(_system, organ) {
          status.textContent = annotations.get(organ.id) || organ.nameVi;
        },
      });
    }
  }
  await render();
}
