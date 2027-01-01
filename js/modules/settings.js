import { getPreferences, updatePreferences } from "../services/user-service.js";
import { requireUser } from "./site-shell.js";
import { applyUserPreferences } from "./user-preferences.js";

const form = document.querySelector("[data-settings-form]");
const status = document.querySelector("[data-settings-status]");
const reduceMotion = form.elements.namedItem("reduceMotion");
const theme = form.elements.namedItem("theme");
const submitButton = form.querySelector("[type='submit']");

const user = await requireUser();
if (user) {
  try {
    const saved = await getPreferences(user.id);
    reduceMotion.checked = saved?.reduced_motion ??
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    theme.value = saved?.theme || "light";
    applyUserPreferences({ reduced_motion: reduceMotion.checked, theme: theme.value });
    theme.disabled = reduceMotion.disabled = submitButton.disabled = false;
  } catch (error) {
    status.textContent = error.message;
    status.dataset.kind = "error";
    status.setAttribute("role", "alert");
    status.setAttribute("aria-live", "assertive");
    status.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = "Đang lưu…";
    try {
      const settings = await updatePreferences(user.id, { reduceMotion: reduceMotion.checked, theme: theme.value });
      applyUserPreferences({ reduced_motion: settings.reduceMotion, theme: settings.theme });
      status.textContent = "Đã lưu cài đặt trải nghiệm.";
      status.dataset.kind = "success";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.hidden = false;
    } catch (error) {
      status.textContent = error.message;
      status.dataset.kind = "error";
      status.setAttribute("role", "alert");
      status.setAttribute("aria-live", "assertive");
      status.hidden = false;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Lưu cài đặt";
    }
  });
}
