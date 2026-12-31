import { button, dialog, esc, run } from "./role-ui.js";
import { resourceUrl } from "../services/resource-service.js";

const viewerScript = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js";
let viewerReady;

export function arControls(entry) {
  return entry.storage_provider === "r2" && entry.status === "published" && entry.resource_type === "glb"
    ? button("Xem trong AR", "data-cloud-ar") : "";
}

export function bindCloudAr(root, entry) {
  const trigger = root.querySelector("[data-cloud-ar]");
  if (!trigger) return;
  trigger.onclick = () => run(trigger, async () => {
    const url = await resourceUrl(entry);
    viewerReady ??= import(viewerScript).catch((error) => {
      viewerReady = undefined;
      throw error;
    });
    await viewerReady;
    if (!trigger.isConnected) return;
    const modal = dialog("Xem trong AR", '<model-viewer class="atlas-ar-viewer" src="' + esc(url) +
      '" alt="' + esc(entry.title) + '" ar ar-modes="webxr quick-look" camera-controls>' +
      '<button slot="ar-button" class="primary">Đặt mô hình vào không gian</button></model-viewer>' +
      '<p class="muted" data-ar-help>Dùng thiết bị có hỗ trợ AR và cho phép truy cập camera.</p>');
    modal.querySelector("h2").id = "cloud-ar-dialog-title";
    modal.setAttribute("aria-labelledby", "cloud-ar-dialog-title");
    const viewer = modal.querySelector("model-viewer");
    const help = modal.querySelector("[data-ar-help]");
    viewer.addEventListener("load", () => {
      if (!viewer.canActivateAR) help.textContent = "Trình duyệt hiện tại hỗ trợ xem 3D. Hãy dùng thiết bị hỗ trợ AR để đặt mô hình vào không gian.";
    });
    viewer.addEventListener("ar-status", (event) => {
      if (event.detail.status === "failed") help.textContent = "Chưa mở được AR. Bạn vẫn có thể quan sát mô hình 3D.";
    });
    viewer.addEventListener("error", () => {
      help.textContent = "Tệp chưa tải được. Hãy đóng hộp thoại và mở lại để nhận liên kết mới.";
    });
  });
}
