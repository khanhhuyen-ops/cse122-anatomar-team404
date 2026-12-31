import { heading, link } from "./role-ui.js";

export function mountPrivateTextbook(root) {
  root.innerHTML = heading("Giáo trình giải phẫu", "Mở bản PDF bạn có quyền sử dụng từ thiết bị này.",
    link("student-system-view", "Về Atlas", { view: "atlas" })) +
    '<section class="panel stack"><label class="field">Tệp PDF<input type="file" accept=".pdf,application/pdf"></label>' +
    '<p role="status"></p><iframe title="Giáo trình giải phẫu" width="100%" height="720" hidden></iframe></section>';
  const input = root.querySelector("[type=file]");
  const frame = root.querySelector("iframe");
  const status = root.querySelector("[role=status]");
  let documentUrl = "";
  function releaseDocument() {
    if (documentUrl) URL.revokeObjectURL(documentUrl);
    documentUrl = "";
  }

  input.onchange = () => {
    releaseDocument();
    frame.hidden = true;
    frame.removeAttribute("src");
    const file = input.files[0];
    if (!file) { status.textContent = ""; return; }
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf")) {
      status.textContent = "Chọn tệp PDF.";
      return;
    }
    documentUrl = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
    frame.src = documentUrl;
    frame.hidden = false;
    status.textContent = file.name;
  };
  window.addEventListener("pagehide", releaseDocument, { once: true });
}
