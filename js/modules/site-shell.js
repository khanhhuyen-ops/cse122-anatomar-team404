import { clearSession, getCurrentSession, getNotifications, getUserSettings } from "../api.js";
import {
  DATA_MODES,
  DATA_MODE_LABELS,
  getDataModeInfo,
  retryCloudConnection,
  subscribeDataMode,
  switchToLocalDemo,
} from "../services/mode-state.js";
import { getSession as getCloudProfile, signOutCloud } from "../services/auth-service.js";
import { getPreferences, listCloudNotifications } from "../services/user-service.js";
import { icon } from "./role-ui.js";
import { cloudSource, dataSourceSwitch } from "./data-source.js";

const page = document.body.dataset.page;
const pagePath = window.location.pathname.toLowerCase();
const inPagesDirectory = pagePath.includes("/pages/");
const prefix = inPagesDirectory ? "" : "pages/";
const homeHref = inPagesDirectory ? "../index.html" : "index.html";
const isAuthPage = ["login", "register", "forgot-password"].includes(page);
const isProtectedPage = document.body.hasAttribute("data-protected");
const cloud = cloudSource();
const sourceSuffix = new URLSearchParams(location.search).get("source") === "demo" ? "?source=demo" : "";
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
    ? `<a class="header-link" href="${prefix}register.html${sourceSuffix}">Tạo tài khoản</a>`
    : `<a class="header-link" href="${prefix}login.html${sourceSuffix}">Đăng nhập</a>`;
  const nav = isAuthPage
    ? ""
    : `<button class="menu-toggle" type="button" aria-controls="primary-navigation" aria-expanded="false" data-menu-toggle>${icon('menu')}Menu</button>
       <nav class="site-nav" id="primary-navigation" aria-label="Điều hướng chính">
         <a data-nav-page="home" href="${homeHref}">Trang chủ</a>
         <a data-nav-page="about" href="${prefix}about.html">Giới thiệu</a>
         <a data-nav-page="systems" href="${prefix}visitor-systems-overview.html${sourceSuffix}">Hệ cơ quan</a>
         <a data-nav-page="preview" href="${prefix}visitor-organ-preview.html${sourceSuffix}">Mô hình mẫu</a>
         <a data-nav-page="suggestion" href="${prefix}visitor-topic-suggestion.html${sourceSuffix}">Đề xuất chủ đề</a>
         ${user ? `<a data-nav-page="profile" href="${prefix}profile.html${sourceSuffix}">Hồ sơ cá nhân</a><a data-nav-page="settings" href="${prefix}settings.html${sourceSuffix}">Cài đặt</a><a data-nav-page="notifications" href="${prefix}notifications.html${sourceSuffix}">Thông báo <span class="notification-count" data-unread-count hidden></span></a>` : `<a data-nav-page="login" href="${prefix}login.html${sourceSuffix}">Đăng nhập</a><a class="mobile-nav-cta" href="${prefix}register.html${sourceSuffix}">Tạo tài khoản</a>`}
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
        ? `<div class="account-chip"><div class="account-identity"><span data-account-name></span><small class="account-role">(${roleLabels[user.role] || "Người dùng"})</small></div><div class="account-actions">${dashboard ? `<a class="button button-secondary" href="${prefix}${dashboard}${sourceSuffix}">Khu vực của tôi</a>` : ''}<button class="text-button" type="button" data-logout>Đăng xuất</button></div></div>`
        : `<a class="button button-primary header-cta" href="${prefix}register.html${sourceSuffix}">Tạo tài khoản</a>`}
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
    if (cloud) await signOutCloud();
    else clearSession();
    window.location.assign(homeHref + sourceSuffix);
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
        <a href="${prefix}visitor-systems-overview.html${sourceSuffix}">Hệ cơ quan</a>
        <a href="${prefix}login.html${sourceSuffix}">Đăng nhập</a>
      </nav>
      <p>Học giải phẫu trực quan · Bản mô phỏng học tập</p>
      <span class="data-mode-control" data-data-mode-control>
        <span class="data-mode-badge" data-data-mode-badge role="status" aria-live="polite"></span>
        <span class="data-mode-actions" data-data-mode-actions hidden>
          <button type="button" class="data-mode-action" data-mode-retry>Thử lại</button>
          <button type="button" class="data-mode-action data-mode-action--secondary" data-mode-demo>Dùng Local Demo</button>
        </span>
      </span>
    </div>`;
  const badge = footer.querySelector("[data-data-mode-badge]");
  const actions = footer.querySelector("[data-data-mode-actions]");
  const retryBtn = footer.querySelector("[data-mode-retry]");
  const demoBtn = footer.querySelector("[data-mode-demo]");
  footer.querySelector("[data-data-mode-control]").append(dataSourceSwitch());
  const syncBadge = (info) => {
    if (!badge || !badge.isConnected) return;
    const mode = cloudSource() && info?.mode === DATA_MODES.LOCAL_DEMO
      ? DATA_MODES.CONNECTING : info?.mode || DATA_MODES.LOCAL_DEMO;
    const label = DATA_MODE_LABELS[mode] || info?.label || "Dữ liệu mẫu cục bộ";
    badge.dataset.mode = mode;
    badge.textContent = info?.unsyncedChanges > 0
      ? `${label} (${info.unsyncedChanges} chưa đồng bộ)`
      : label;
    badge.title = info?.lastError || label;
    if (actions) actions.hidden = mode !== DATA_MODES.OFFLINE;
  };
  retryBtn?.addEventListener("click", async () => {
    retryBtn.disabled = true;
    try {
      await retryCloudConnection();
    } finally {
      window.location.reload();
    }
  });
  demoBtn?.addEventListener("click", async () => {
    demoBtn.disabled = true;
    try {
      await switchToLocalDemo();
    } finally {
      const url = new URL(location.href);
      url.searchParams.set("source", "demo");
      location.assign(url.href);
    }
  });
  syncBadge(getDataModeInfo());
  subscribeDataMode(syncBadge);
}

async function initializeShell() {
  renderFooter();
  return refreshHeader();
}

async function refreshHeader() {
  let user = null;
  if (!isAuthPage) {
    try {
      user = await (cloud ? getCloudProfile() : getCurrentSession());
    } catch (error) {
      showShellError(error.message);
    }
  }

  renderHeader(user);
  if (user) {
    const [settings, notifications] = await Promise.allSettled([
      cloud ? getPreferences(user.id) : getUserSettings(user.id),
      cloud ? listCloudNotifications(user.id) : getNotifications(user.id),
    ]);
    if (settings.status === "fulfilled") {
      const saved = settings.value;
      document.body.classList.toggle("reduce-motion", Boolean(
        (cloud ? saved?.reduced_motion : saved?.reduceMotion) ?? user.reducedMotion,
      ));
    }
    if (notifications.status === "fulfilled") {
      updateUnreadNotificationCount(notifications.value.filter((item) => !item.isRead).length);
    }
  } else {
    document.body.classList.remove("reduce-motion");
    if (isProtectedPage && !document.querySelector("[data-shell-status]:not([hidden])")) {
      window.location.replace(`${prefix}403.html?reason=expired${sourceSuffix ? "&source=demo" : ""}`);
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
