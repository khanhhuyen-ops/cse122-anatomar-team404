import { assignmentBanner, assignmentReference, bindAssignmentConfirmation } from "./assignment-pages.js";
import { empty, esc, heading, link } from "./role-ui.js";
import { cloudAssignmentItem } from "../services/cloud-assignment-service.js";
import { bodyAtlasMarkup, mountBodyAtlas } from "./body-atlas.js";
import { publicAnatomy } from "../services/cloud-atlas-service.js";
import { bindOrganMediaCards, organMediaCards } from "./organ-learning.js";
import { lessonResources, renderLessonMedia } from "./lesson-media.js";
import { textbook } from "./textbook.js";
import { mountCloudDiscussion } from "./cloud-study.js";

export async function mountAssignedContent(root) {
  const reference = assignmentReference();
  async function render() {
    const data = await cloudAssignmentItem(reference);
    const { assigned, material } = data;
    if (assigned.type === "reading" && assigned.contentId === textbook.id) {
      const { renderCloudTextbook } = await import("./textbook-pages.js");
      return renderCloudTextbook(root, { assignment: data, repaint: render });
    }
    const showMap = assigned.type === "reading" && assigned.contentId === "anatomar-atlas" ||
      assigned.type === "visual" && !assigned.resourceId;
    const resources = await lessonResources(material?.organId, material?.resources || [], true,
      { linkedOnly: true, versionId: assigned.versionId, reference });
    const pinned = assigned.resourceId && resources.find(({ id }) => id === assigned.resourceId);
    const notes = material ? [["Vị trí", material.location], ["Chức năng", material.function], ["Nội dung", material.anatomy]]
      .filter(([, description]) => description).map(([label, description]) =>
        '<section class="panel"><h2>' + label + '</h2><p class="body-copy">' + esc(description) + '</p></section>').join("") : "";
    root.innerHTML = heading(assigned.title) + assignmentBanner(data) + notes +
      (showMap ? '<section class="panel stack"><h2>Sơ đồ cơ quan</h2>' + bodyAtlasMarkup() +
        '<div data-assigned-annotation aria-live="polite"></div></section>' : "") +
      (pinned ? '<section class="panel stack"><h2>' + esc(pinned.title) + '</h2><div data-assigned-media></div></section>' :
        resources.length ? '<section class="panel stack"><h2>Tài nguyên đã giao</h2><div class="grid two">' +
          organMediaCards(resources) + '</div></section>' : "") +
      (assigned.resourceId && assigned.type !== 'reading' && !pinned
        ? empty("Tài nguyên đã giao hiện không khả dụng.") :
        !showMap && !notes && !resources.length ? empty("Học liệu này chưa có tệp hoặc nội dung để đọc.") : "") +
      (assigned.type === "organ" && material?.organId ? '<section class="panel stack" data-assigned-discussion></section>' : "");
    bindAssignmentConfirmation(root, reference, render);
    bindOrganMediaCards(root, resources);
    const discussion = root.querySelector("[data-assigned-discussion]");
    if (discussion) void mountCloudDiscussion(discussion, material.organId, reference);
    if (pinned) void renderLessonMedia(root.querySelector('[data-assigned-media]'), pinned);
    if (showMap) {
      const anatomy = await publicAnatomy();
      const status = root.querySelector("[data-assigned-annotation]");
      const annotations = new Map((material?.annotations || []).map((row) => [row.organId, row.labelVi]));
      status.innerHTML = link("student-system-view", "Mở Atlas theo hệ", { view: "svg", system: assigned.systemId });
      const selectedSystem = assigned.systemId || assigned.resourceId;
      await mountBodyAtlas(root.querySelector("[data-svg-atlas]"), anatomy, selectedSystem, null, () => "#", {
        onOrgan(_system, organ) {
          status.textContent = annotations.get(organ.id) || organ.nameVi;
        },
      });
    }
  }
  await render();
}
