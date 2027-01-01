import { getSession as getCloudProfile, signOutCloud } from "../services/auth-service.js";
import { getPreferences, listCloudNotifications } from "../services/user-service.js";
import { applyUserPreferences } from "./user-preferences.js";
import { icon } from "./role-ui.js";

const page = document.body.dataset.page;
const pagePath = window.location.pathname.toLowerCase();
const inPagesDirectory = pagePath.includes("/pages/");
const prefix = inPagesDirectory ? "" : "pages/";
const homeHref = inPagesDirectory ? "../index.html" : "index.html";
const isAuthPage = ["login", "register", "forgot-password"].includes(page);
const isProtectedPage = document.body.hasAttribute("data-protected");
const roleLabels = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
};
const roleHome = { student: 'student-dashboard.html', teacher: 'teacher-dashboard.html', admin: 'admin-dashboard.html' };

function showShellError(message) {
  let status = document.querySelector("[data-shell-status]");
  if (!status) {
    status = document.createElement("div");
    status.className = "form-status";
    status.setAttribute("role", "alert");
    status.setAttribute("aria-live", "assertive");
    document.querySelector("main")?.prepend(status);
  }
  status.textContent = message;
  status.dataset.kind = "error";
  status.setAttribute("role", "alert");
  status.setAttribute("aria-live", "assertive");
  status.hidden = false;
}

function renderHeader(user) {
  const header = document.querySelector("[data-site-header]");
  if (!header) return;

  const dashboard = user && Object.hasOwn(roleHome, user.role) ? roleHome[user.role] : '';
  const authAction = page === "login"
    ? `<a class="header-link" href="${prefix}register.html">Tạo tài khoản</a>`
    : `<a class="header-link" href="${prefix}login.html">Đăng nhập</a>`;
  const nav = isAuthPage
    ? ""
    : `<button class="menu-toggle" type="button" aria-controls="primary-navigation" aria-expanded="false" data-menu-toggle>${icon('menu')}Menu</button>
       <nav class="site-nav" id="primary-navigation" aria-label="Điều hướng chính">
         <a data-nav-page="home" href="${homeHref}">Trang chủ</a>
         <a data-nav-page="about" href="${prefix}about.html">Giới thiệu</a>
         <a data-nav-page="systems" href="${prefix}visitor-systems-overview.html">Hệ cơ quan</a>
         <a data-nav-page="preview" href="${prefix}visitor-organ-preview.html">Mô hình mẫu</a>
         <a data-nav-page="suggestion" href="${prefix}visitor-topic-suggestion.html">Đề xuất chủ đề</a>
         ${user ? `<a data-nav-page="profile" href="${prefix}profile.html">Hồ sơ cá nhân</a><a data-nav-page="settings" href="${prefix}settings.html">Cài đặt</a><a data-nav-page="notifications" href="${prefix}notifications.html">Thông báo <span class="notification-count" data-unread-count hidden></span></a>` : `<a data-nav-page="login" href="${prefix}login.html">Đăng nhập</a><a class="mobile-nav-cta" href="${prefix}register.html">Tạo tài khoản</a>`}
       </nav>`;

  header.className = `site-header${isAuthPage ? " site-header--auth" : ""}`;
  header.innerHTML = `
    <div class="site-header__inner">
      <a class="brand" href="${homeHref}" aria-label="AnatomAR — Trang chủ">
        <span class="brand-mark">${icon('pulse')}</span>
        <span>AnatomAR</span>
      </a>
      ${nav}
      ${isAuthPage ? authAction : user
        ? `<div class="account-chip"><div class="account-identity"><span data-account-name></span><small class="account-role">(${roleLabels[user.role] || "Người dùng"})</small></div><div class="account-actions">${dashboard ? `<a class="button button-secondary" href="${prefix}${dashboard}">Khu vực của tôi</a>` : ''}<button class="text-button" type="button" data-logout>Đăng xuất</button></div></div>`
        : `<a class="button button-primary header-cta" href="${prefix}register.html">Tạo tài khoản</a>`}
    </div>`;

  if (user) {
    const name = header.querySelector("[data-account-name]");
    name.textContent = user.name;
  }

  const activePage = ["home", "about", "profile", "settings", "notifications", "login"].includes(page)
    ? page
    : page === "visitor-systems-overview" ? "systems"
      : page === "visitor-organ-preview" ? "preview"
        : page === "visitor-topic-suggestion" ? "suggestion" : null;
  if (activePage) {
    header.querySelector(`[data-nav-page="${activePage}"]`)?.setAttribute("aria-current", "page");
  }

  const toggle = header.querySelector("[data-menu-toggle]");
  const menu = header.querySelector("#primary-navigation");
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      const open = menu.dataset.open !== "true";
      menu.dataset.open = String(open);
      toggle.setAttribute("aria-expanded", String(open));
    });
    menu.addEventListener("click", (event) => {
      if (!event.target.closest("a")) return;
      menu.dataset.open = "false";
      toggle.setAttribute("aria-expanded", "false");
    });
    header.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.dataset.open === "true") {
        menu.dataset.open = "false";
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  header.querySelector("[data-logout]")?.addEventListener("click", async () => {
    await signOutCloud();
    window.location.assign(homeHref);
  });
}

function renderFooter() {
  const footer = document.querySelector("[data-site-footer]");
  if (!footer) return;
  footer.classList.add("site-footer");
  if (isAuthPage) footer.classList.add("site-footer--auth");
  footer.innerHTML = `
    <div class="site-footer__inner">
      <a class="footer-brand" href="${homeHref}">AnatomAR</a>
      <nav aria-label="Điều hướng cuối trang">
        <a href="${homeHref}">Trang chủ</a>
        <a href="${prefix}about.html">Giới thiệu</a>
        <a href="${prefix}visitor-systems-overview.html">Hệ cơ quan</a>
        <a href="${prefix}login.html">Đăng nhập</a>
      </nav>
      <p>Học giải phẫu trực quan</p>
    </div>`;
}

async function initializeShell() {
  renderFooter();
  return refreshHeader();
}

async function refreshHeader() {
  let user = null;
  if (!isAuthPage) {
    try {
      user = await getCloudProfile();
    } catch (error) {
      showShellError(error.message);
    }
  }

  renderHeader(user);
  if (user) {
    const [settings, notifications] = await Promise.allSettled([
      getPreferences(user.id),
      listCloudNotifications(user.id),
    ]);
    if (settings.status === "fulfilled" && !document.documentElement.hasAttribute("data-theme")) {
      const saved = settings.value;
      applyUserPreferences({ ...saved, reduced_motion: saved?.reduced_motion ?? user.reducedMotion });
    }
    if (notifications.status === "fulfilled") {
      updateUnreadNotificationCount(notifications.value.filter((item) => !item.isRead).length);
    }
  } else {
    document.body.classList.remove("reduce-motion");
    if (isProtectedPage && !document.querySelector("[data-shell-status]:not([hidden])")) {
      const next = new URL(location.href);
      next.searchParams.delete("source");
      const target = next.pathname.split("/").at(-1) + next.search + next.hash;
      window.location.replace(`${prefix}login.html?next=${encodeURIComponent(target)}`);
    }
  }
  return user;
}

const shellReady = initializeShell();
window.addEventListener("pageshow", async (event) => {
  if (event.persisted && !isAuthPage) {
    await shellReady;
    await refreshHeader();
  }
});

export async function requireUser() {
  return shellReady;
}

export function updateAccountName(name) {
  const accountName = document.querySelector("[data-account-name]");
  if (accountName) accountName.textContent = name;
}

export function updateUnreadNotificationCount(count) {
  const badge = document.querySelector("[data-unread-count]");
  if (!badge) return;
  badge.textContent = String(count);
  badge.setAttribute("aria-label", `${count} thông báo chưa đọc`);
  badge.hidden = count === 0;
}
