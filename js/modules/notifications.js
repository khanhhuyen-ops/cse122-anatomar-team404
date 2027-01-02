import { listCloudNotifications, markCloudNotificationsRead } from "../services/user-service.js";
import { requireUser, updateUnreadNotificationCount } from "./site-shell.js";

const list = document.querySelector("[data-notification-list]");
const status = document.querySelector("[data-notification-status]");
const empty = document.querySelector("[data-notification-empty]");
const markAllButton = document.querySelector("[data-mark-all-read]");
const retry = document.querySelector("[data-retry-notifications]");
let currentUser;
let notifications = [];
let marking = false;

function showStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
  status.setAttribute("role", kind === "error" ? "alert" : "status");
  status.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  status.hidden = !message;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function updateUnread() {
  const count = notifications.filter((notification) => !notification.isRead).length;
  markAllButton.disabled = marking || count === 0;
  for (const button of list.querySelectorAll("[data-mark-notification-read]")) {
    button.disabled = marking;
  }
  updateUnreadNotificationCount(count);
}

function startMarking(control) {
  if (marking) return false;
  marking = true;
  showStatus("Đang cập nhật thông báo…");
  if (document.activeElement === control) status.focus();
  updateUnread();
  return true;
}

function finishMarking(focusTarget) {
  marking = false;
  updateUnread();
  if (document.activeElement === status && focusTarget?.isConnected && !focusTarget.disabled) focusTarget.focus();
}

function renderNotifications() {
  list.replaceChildren();
  empty.hidden = notifications.length > 0;

  for (const notification of notifications) {
    const item = document.createElement("article");
    item.className = `notification-card${notification.isRead ? "" : " notification-card--unread"}`;

    const copy = document.createElement("div");
    const heading = document.createElement("h2");
    heading.textContent = notification.title;
    const message = document.createElement("p");
    message.textContent = notification.message;
    const date = document.createElement("time");
    date.dateTime = notification.createdAt;
    date.textContent = formatDate(notification.createdAt);
    const state = document.createElement("span");
    state.className = "status-pill";
    state.textContent = notification.isRead ? "Đã đọc" : "Chưa đọc";
    copy.append(heading, message, date, state);

    const actions = document.createElement("div");
    actions.className = "notification-actions";
    const targetPage = /^[a-z0-9-]+\.html(?:\?[^#\s]*)?(?:#[\w%-]+)?$/i.test(notification.href || "")
      ? notification.href
      : "profile.html";
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = targetPage;
    link.textContent = "Mở nội dung";
    actions.append(link);

    if (!notification.isRead) {
      const button = document.createElement("button");
      button.className = "text-button";
      button.type = "button";
      button.dataset.markNotificationRead = "";
      button.textContent = "Đánh dấu đã đọc";
      button.addEventListener("click", async () => {
        if (!startMarking(button)) return;
        let focusTarget = button;
        try {
          await markCloudNotificationsRead(currentUser.id, notification.id);
          notification.isRead = true;
          showStatus("Đã đánh dấu thông báo là đã đọc.", "success");
          item.classList.remove("notification-card--unread");
          state.textContent = "Đã đọc";
          focusTarget = link;
          button.remove();
        } catch (error) {
          showStatus(error.message, "error");
        } finally {
          finishMarking(focusTarget);
        }
      });
      actions.append(button);
    }

    item.append(copy, actions);
    list.append(item);
  }
  updateUnread();
}

markAllButton.addEventListener("click", async () => {
  if (!startMarking(markAllButton)) return;
  let focusTarget = markAllButton;
  try {
    await markCloudNotificationsRead(currentUser.id);
    notifications.forEach((notification) => {
      notification.isRead = true;
    });
    showStatus("Đã đánh dấu tất cả thông báo là đã đọc.", "success");
    renderNotifications();
    focusTarget = list.querySelector("a");
  } catch (error) {
    showStatus(error.message, "error");
  } finally {
    finishMarking(focusTarget);
  }
});

async function loadNotifications() {
  if (retry.disabled) return;
  showStatus("Đang tải thông báo…");
  if (document.activeElement === retry) status.focus();
  retry.disabled = true;
  try {
    notifications = await listCloudNotifications(currentUser.id);
    renderNotifications();
    if (document.activeElement === status) {
      (list.querySelector("a") || empty.querySelector("a"))?.focus();
    }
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

currentUser = await requireUser();
if (currentUser) {
  retry.addEventListener("click", loadNotifications);
  void loadNotifications();
}
