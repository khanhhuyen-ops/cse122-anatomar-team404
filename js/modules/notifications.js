import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api.js";
import { listCloudNotifications, markCloudNotificationsRead } from "../services/user-service.js";
import { cloudSource } from "./data-source.js";
import { requireUser, updateUnreadNotificationCount } from "./site-shell.js";

const list = document.querySelector("[data-notification-list]");
const status = document.querySelector("[data-notification-status]");
const empty = document.querySelector("[data-notification-empty]");
const markAllButton = document.querySelector("[data-mark-all-read]");
let currentUser;
let notifications = [];
const cloud = cloudSource();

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

function renderNotifications() {
  list.replaceChildren();
  empty.hidden = notifications.length > 0;
  markAllButton.disabled = !notifications.some((item) => !item.isRead);
  updateUnreadNotificationCount(
    notifications.filter((notification) => !notification.isRead).length,
  );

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
      button.textContent = "Đánh dấu đã đọc";
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await (cloud ? markCloudNotificationsRead : markNotificationRead)(currentUser.id, notification.id);
          notification.isRead = true;
          showStatus("Đã đánh dấu thông báo là đã đọc.", "success");
          renderNotifications();
        } catch (error) {
          button.disabled = false;
          showStatus(error.message, "error");
        }
      });
      actions.append(button);
    }

    item.append(copy, actions);
    list.append(item);
  }
}

markAllButton.addEventListener("click", async () => {
  markAllButton.disabled = true;
  try {
    await (cloud ? markCloudNotificationsRead : markAllNotificationsRead)(currentUser.id);
    notifications.forEach((notification) => {
      notification.isRead = true;
    });
    showStatus("Đã đánh dấu tất cả thông báo là đã đọc.", "success");
    renderNotifications();
  } catch (error) {
    markAllButton.disabled = false;
    showStatus(error.message, "error");
  }
});

currentUser = await requireUser();
if (currentUser) {
  try {
    notifications = await (cloud ? listCloudNotifications : getNotifications)(currentUser.id);
    renderNotifications();
  } catch (error) {
    showStatus(error.message, "error");
  }
}
