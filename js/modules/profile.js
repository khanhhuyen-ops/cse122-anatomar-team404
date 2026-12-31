import { updateUserProfile } from "../api.js";
import { updateProfile } from "../services/user-service.js";
import { cloudSource } from "./data-source.js";
import { requireUser, updateAccountName } from "./site-shell.js";

const status = document.querySelector("[data-profile-status]");
const form = document.querySelector("[data-profile-form]");
const submitButton = form.querySelector("[type='submit']");
const nameInput = form.elements.namedItem("name");

function showStatus(message, kind) {
  status.textContent = message;
  status.dataset.kind = kind;
  status.setAttribute("role", kind === "error" ? "alert" : "status");
  status.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  status.hidden = !message;
}

function setBusy(busy) {
  submitButton.disabled = busy;
  submitButton.textContent = busy ? "Đang lưu…" : "Lưu thay đổi";
}

const user = await requireUser();
if (user) {
  nameInput.value = user.name;
  form.elements.namedItem("email").value = user.email;
  form.elements.namedItem("role").value = {
    student: "Sinh viên",
    teacher: "Giảng viên",
    admin: "Quản trị viên",
  }[user.role] || "Người dùng";
  document.querySelector("[data-profile-initials]").textContent = user.name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase("vi-VN");

  submitButton.disabled = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showStatus("", "");
    if (!form.reportValidity()) return;

    setBusy(true);
    try {
      const updatedUser = await (cloudSource() ? updateProfile : updateUserProfile)(user.id, { name: nameInput.value });
      nameInput.value = updatedUser.name;
      updateAccountName(updatedUser.name);
      document.querySelector("[data-profile-initials]").textContent = updatedUser.name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join("")
        .toLocaleUpperCase("vi-VN");
      showStatus("Đã lưu tên hiển thị của bạn.", "success");
    } catch (error) {
      showStatus(error.message, "error");
    } finally {
      setBusy(false);
    }
  });
}
