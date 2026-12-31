import { getConfig } from "../services/config.js";

const cloudPages = new Set([
  "login", "register", "forgot-password", "profile", "settings", "notifications", "student-dashboard", "student-system-view", "student-organ-model", "student-memory-quiz",
  "student-quiz-result", "student-flashcards", "teacher-class-management", "teacher-assignments", "teacher-dashboard", "teacher-student-progress", "teacher-proposals",
  "visitor-systems-overview", "visitor-organ-preview", "visitor-topic-suggestion",
  "teacher-quiz-builder", "teacher-visual-builder", "teacher-library", "teacher-flashcard-builder",
]);

export const supportsCloudPage = (page) => cloudPages.has(page) || Boolean(page?.startsWith("admin-"));

export function cloudSource() {
  const source = new URLSearchParams(location.search).get("source");
  return source === "cloud" || (source !== "demo" &&
    (getConfig().mode === "cloud" || (document.body?.dataset.page || "").startsWith("visitor-")));
}

export function dataSourceSwitch() {
  const cloud = cloudSource();
  const page = document.body.dataset.rolePage || document.body.dataset.page;
  let url = new URL(location.href);
  if (!cloud && page !== "home" && !supportsCloudPage(page)) {
    const prefix = location.pathname.includes("/pages/") ? "" : "pages/";
    const entry = page?.startsWith("teacher-") ? "teacher-class-management" : "student-dashboard";
    url = new URL(prefix + entry + ".html", location.href);
    if (!page?.startsWith("teacher-") && !page?.startsWith("student-")) {
      url = new URL(prefix + "student-system-view.html?view=svg", location.href);
    }
  }
  url.searchParams.set("source", cloud ? "demo" : "cloud");
  const link = document.createElement("a");
  link.className = "data-mode-action data-mode-action--secondary";
  link.dataset.sourceSwitch = "";
  link.href = url.href;
  link.textContent = cloud ? "Bản Demo" : "Bản Cloud";
  return link;
}
