import { getSession } from "../services/auth-service.js";
import { getPreferences } from "../services/user-service.js";
import { applyUserPreferences } from "./user-preferences.js";
import { button, esc, heading, href, mountRoleShell, redirectToRoleLogin, rolePageDestination } from "./role-ui.js";

const page = document.body.dataset.rolePage;
const role = page.startsWith("teacher-") ? "teacher" : page.startsWith("admin-") ? "admin" : "student";
const main = document.querySelector("#role-main");
const query = new URLSearchParams(location.search);

const resources = new Set(["teacher-visual-builder", "teacher-library", "admin-model-library", "student-organ-model"]);
const quiz = new Set(["student-memory-quiz", "student-quiz-result", "teacher-quiz-builder"]);
const flashcards = new Set(["student-flashcards", "teacher-flashcard-builder"]);
const classrooms = new Set(["teacher-dashboard",
  "teacher-student-progress", "teacher-proposals", "student-dashboard"]);

async function mountPage(profile) {
  if (query.has("assignment") && query.has("item") &&
      ["student-system-view", "student-organ-model"].includes(page)) {
    const { mountAssignedContent } = await import("./cloud-assigned-content.js");
    return mountAssignedContent(main);
  }
  if (page === "student-system-view") {
    if (query.get("view") === "textbook") {
      const { renderCloudTextbook } = await import("./textbook-pages.js");
      return renderCloudTextbook(main, { profile });
    }
    const { mountCloudAtlas } = await import("./cloud-atlas.js");
    return mountCloudAtlas(profile);
  }
  if (page === "student-organ-model" && query.get("organ")) {
    const { mountOrganLearning } = await import("./organ-learning.js");
    return mountOrganLearning(main, profile);
  }
  if (page === "teacher-visual-builder" || page === "teacher-library") {
    if (!query.has("media")) {
      const { mountCloudTeacherMaterials } = await import("./cloud-teacher-materials.js");
      return mountCloudTeacherMaterials(page);
    }
  }
  if (page === "teacher-assignments") {
    const { assignments } = await import("./assignment-pages.js");
    const repaint = () => assignments(main, null, repaint);
    return repaint();
  }
  if (resources.has(page)) {
    const { mountCloudResources } = await import("./cloud-resources.js");
    return mountCloudResources(page);
  }
  if (role === "admin") {
    const { mountCloudAdmin } = await import("./cloud-admin.js");
    return mountCloudAdmin(page);
  }
  if (flashcards.has(page)) {
    const { mountCloudFlashcards } = await import("./cloud-flashcards.js");
    return mountCloudFlashcards(page);
  }
  if (quiz.has(page)) {
    const { mountCloudQuiz } = await import("./cloud-quiz.js");
    return mountCloudQuiz(page);
  }
  if (page === "teacher-class-management") {
    const { mountTeacherClasses } = await import("./teacher-classes.js");
    return mountTeacherClasses(main);
  }
  if (classrooms.has(page)) {
    const { mountCloudClassroom } = await import("./cloud-classroom.js");
    return mountCloudClassroom(page);
  }
  location.replace("404.html");
}

async function render() {
  main.classList.add("cloud-resource-page");
  const publicPage = page === "student-memory-quiz" && !query.has("assignment") ||
    page === "student-system-view" && query.get("view") !== "textbook" && !query.has("assignment");
  const sharedReader = page === "student-system-view" && query.get("view") === "textbook" && !query.has("assignment");
  try {
    const profile = await getSession();
    if (!profile && !publicPage) {
      redirectToRoleLogin();
      return;
    }
    if (profile && profile.role !== role && !publicPage && !sharedReader) {
      location.replace(href("403", { next: rolePageDestination() }));
      return;
    }
    if (profile) {
      mountRoleShell(profile, page);
      void getPreferences(profile.id).then(applyUserPreferences).catch(() => {});
    }
    await mountPage(profile);
  } catch (error) {
    if (error.status === 401) {
      redirectToRoleLogin();
      return;
    }
    if (error.status === 403) {
      location.replace(href("403", { next: rolePageDestination() }));
      return;
    }
    main.innerHTML = heading("Chưa tải được trang") + '<p role="alert">' + esc(error.message) + '</p>' +
      button("Thử lại", "data-retry-page", "primary");
    main.querySelector("[data-retry-page]").onclick = () => location.reload();
  }
}

if (["teacher-anatomy-manage", "teacher-organ-editor"].includes(page)) {
  query.delete("source");
  location.replace(href("teacher-visual-builder", Object.fromEntries(query)) + location.hash);
} else {
  window.addEventListener("pageshow", (event) => { if (event.persisted) location.reload(); });
  await render();
}
