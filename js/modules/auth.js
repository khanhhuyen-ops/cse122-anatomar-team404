import { getSession, signInCloud, signOutCloud, signUp } from "../services/auth-service.js";
import { authErrorText, bindCloudResend, initializeCloudRecovery, readAuthReturn } from "./cloud-auth-ui.js";
import { routes } from "./role-ui.js";
import { classroomConfigured } from "../services/classroom-service.js";

const roleLabels = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
};
const demoAccounts = {
  teacher: { email: "teacher@anatomar.test", password: "TeacherDemo@2027" },
  student: { email: "cloud.student@anatomar.test", password: "StudentDemo@2027" },
};

const formStatus = document.querySelector("[data-form-status]");
const setStatus = (message, kind = "info") => {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.dataset.kind = kind;
  formStatus.setAttribute("role", kind === "error" ? "alert" : "status");
  formStatus.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  formStatus.hidden = !message;
};

function clearFieldErrors(form) {
  form.querySelectorAll("[data-field-error]").forEach((message) => {
    message.textContent = "";
  });
  form.querySelectorAll("[aria-invalid='true']").forEach((field) => {
    field.removeAttribute("aria-invalid");
  });
}

function setFieldError(form, fieldName, message) {
  const field = form.elements.namedItem(fieldName);
  const error = form.querySelector(`[data-error-for="${fieldName}"]`);
  if (field) field.setAttribute("aria-invalid", "true");
  if (error) error.textContent = message;
}

function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.originalLabel = button.textContent;
    button.textContent = label;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalLabel || button.textContent;
    button.disabled = false;
  }
}

function initializePasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;
    button.hidden = false;
    button.addEventListener("click", () => {
      const visible = input.type === "text";
      input.type = visible ? "password" : "text";
      button.setAttribute("aria-label", visible ? "Hiện mật khẩu" : "Ẩn mật khẩu");
      button.textContent = visible ? "Hiện" : "Ẩn";
      input.focus();
    });
  });
}

function showSignedIn(user) {
  const form = document.querySelector("[data-login-form]");
  const success = document.querySelector("[data-login-success]");
  const demo = document.querySelector("[data-demo-accounts]");
  form.hidden = true;
  if (demo) demo.hidden = true;
  success.querySelector("[data-user-name]").textContent = user.name;
  success.querySelector("[data-user-role]").textContent = roleLabels[user.role] || "Người dùng";

  const pages = routes[user.role]?.map(([page]) => page + ".html") || [];
  if (user.role === "student") pages.push("student-organ-model.html", "student-quiz-result.html");
  if (user.role === "teacher") pages.push("teacher-organ-editor.html", "teacher-anatomy-manage.html",
    "teacher-quiz-builder.html", "teacher-flashcard-builder.html");
  const next = new URLSearchParams(location.search).get("next") || "";
  pages.push("profile.html", "settings.html", "notifications.html");
  const requestedFile = next.split(/[?#]/, 1)[0];
  const continueLink = success.querySelector("[data-login-continue]");
  if (pages.length) {
    const target = new URL(pages.includes(requestedFile) ? next : pages[0], location.href);
    target.searchParams.delete("source");
    continueLink.href = target.href;
    continueLink.hidden = false;
  }
  success.hidden = false;
  success.querySelector("[data-logout]").onclick = async () => {
    await signOutCloud();
    location.reload();
  };
}

async function initializeLogin() {
  const form = document.querySelector("[data-login-form]");
  const submitButton = form.querySelector("[type=submit]");
  const emailInput = form.elements.email;
  const passwordInput = form.elements.namedItem("password");
  const demoSection = document.querySelector("[data-demo-accounts]");
  if (demoSection) {
    demoSection.querySelectorAll("[data-demo-fill]").forEach((button) => {
      button.addEventListener("click", () => {
        const account = demoAccounts[button.dataset.demoFill];
        if (!account) return;
        clearFieldErrors(form);
        emailInput.value = account.email;
        passwordInput.value = account.password;
        setStatus("Đã điền tài khoản trải nghiệm. Bấm Đăng nhập để tiếp tục.", "info");
        submitButton.focus();
      });
    });
  }
  const callback = readAuthReturn();
  if (!classroomConfigured()) {
    setStatus("Chưa cấu hình kết nối Supabase.", "error");
    submitButton.disabled = true;
    return;
  }
  bindCloudResend(emailInput, setStatus);
  if (callback.error) setStatus(authErrorText({ code: callback.error }), "error");
  else if (callback.type === "signup") setStatus("Email đã được xác minh. Bạn có thể đăng nhập.", "success");
  else if (new URLSearchParams(location.search).get("password") === "updated") {
    setStatus("Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.", "success");
  }

  submitButton.disabled = true;
  try {
    const user = await getSession();
    if (user) showSignedIn(user);
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submitButton.disabled = false;
  }

  let submitting = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    clearFieldErrors(form);
    setStatus("");
    if (!form.reportValidity()) return;

    submitting = true;
    form.setAttribute("aria-busy", "true");
    setBusy(submitButton, true, "Đang đăng nhập…");
    try {
      const password = form.elements.namedItem("password").value;
      await signInCloud(emailInput.value, password);
      showSignedIn(await getSession());
    } catch (error) {
      setStatus(error.status === 403 ? error.message : authErrorText(error), "error");
      if (error.code === "invalid_credentials" || error.message.startsWith("Email hoặc mật khẩu")) {
        setFieldError(form, "email", "Kiểm tra lại email và mật khẩu.");
        emailInput.focus();
      }
    } finally {
      submitting = false;
      setBusy(submitButton, false);
      form.removeAttribute("aria-busy");
    }
  });
}

function initializeRegister() {
  const form = document.querySelector("[data-register-form]");
  const submitButton = form.querySelector("[type='submit']");
  const password = form.elements.namedItem("password");
  const confirmation = form.elements.namedItem("confirmPassword");
  bindCloudResend(form.elements.email, setStatus);

  const validateConfirmation = () => {
    confirmation.setCustomValidity(
      confirmation.value && confirmation.value !== password.value
        ? "Mật khẩu xác nhận chưa trùng khớp."
        : "",
    );
  };
  password.addEventListener("input", validateConfirmation);
  confirmation.addEventListener("input", validateConfirmation);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    setStatus("");
    validateConfirmation();
    if (!form.reportValidity()) {
      if (confirmation.validity.customError) {
        setFieldError(form, "confirmPassword", confirmation.validationMessage);
      }
      return;
    }

    setBusy(submitButton, true, "Đang tạo tài khoản…");
    try {
      await signUp({
        name: form.elements.namedItem("name").value,
        email: form.elements.namedItem("email").value,
        password: password.value,
      });
      password.value = "";
      confirmation.value = "";
      setStatus("Kiểm tra email để xác minh tài khoản. Sau đó quay lại đăng nhập.", "success");
    } catch (error) {
      setStatus(authErrorText(error), "error");
      if (error.message.startsWith("Email này")) {
        setFieldError(form, "email", error.message);
        form.elements.namedItem("email").focus();
      }
    } finally {
      setBusy(submitButton, false);
    }
  });
}

initializePasswordToggles();
const page = document.body.dataset.page;
if (page === "login") void initializeLogin();
if (page === "register") initializeRegister();
if (page === "forgot-password") initializeCloudRecovery(setStatus);
