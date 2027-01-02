import { getPreferences, updatePreferences } from "../services/user-service.js";
import { requireUser } from "./site-shell.js";
import { applyUserPreferences } from "./user-preferences.js";

const form = document.querySelector("[data-settings-form]");
const status = document.querySelector("[data-settings-status]");
const reduceMotion = form.elements.namedItem("reduceMotion");
const theme = form.elements.namedItem("theme");
const submitButton = form.querySelector("[type='submit']");
const retry = document.querySelector("[data-retry-settings]");

function showStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
  status.setAttribute("role", kind === "error" ? "alert" : "status");
  status.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  status.hidden = !message;
}

const user = await requireUser();
async function loadPreferences() {
  if (retry.disabled) return;
  showStatus("Đang tải cài đặt…");
  if (document.activeElement === retry) status.focus();
  retry.disabled = true;
  try {
    const saved = await getPreferences(user.id);
    reduceMotion.checked = saved?.reduced_motion ??
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    theme.value = saved?.theme || "light";
    applyUserPreferences({ reduced_motion: reduceMotion.checked, theme: theme.value });
    theme.disabled = reduceMotion.disabled = submitButton.disabled = false;
    if (document.activeElement === status) theme.focus();
    showStatus("");
    retry.hidden = true;
  } catch (error) {
    showStatus(error.message, "error");
    retry.hidden = false;
  } finally {
    retry.disabled = false;
    if (!retry.hidden && document.activeElement === status) retry.focus();
  }
}

if (user) {
  retry.addEventListener("click", loadPreferences);
  void loadPreferences();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled || !form.reportValidity()) return;
    showStatus("Đang lưu cài đặt…");
    if (document.activeElement === submitButton) status.focus();
    submitButton.disabled = true;
    submitButton.textContent = "Đang lưu…";
    try {
      const settings = await updatePreferences(user.id, { reduceMotion: reduceMotion.checked, theme: theme.value });
      applyUserPreferences({ reduced_motion: settings.reduceMotion, theme: settings.theme });
      showStatus("Đã lưu cài đặt trải nghiệm.", "success");
    } catch (error) {
      showStatus(error.message, "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Lưu cài đặt";
      if (document.activeElement === status) submitButton.focus();
    }
  });
}
