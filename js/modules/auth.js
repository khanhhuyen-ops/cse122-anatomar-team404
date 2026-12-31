import {
  clearSession,
  getCurrentSession,
  getUsers,
  registerStudent,
  saveAuthNotice,
  saveRegisteredEmail,
  saveSession,
  signIn,
  takeAuthNotice,
  takeRegisteredEmail,
  updatePassword,
} from "../api.js";
import { getSession as cloudSession, signUp as signUpCloud } from "../services/auth-service.js";
import { authErrorText, bindCloudResend, initializeCloudRecovery, readAuthReturn } from "./cloud-auth-ui.js";
import { routes } from "./role-ui.js";
import { cloudSource, supportsCloudPage } from "./data-source.js";
import { classroomConfigured, classroomSignIn, classroomSignOut }
  from "../services/classroom-service.js";

const roleLabels = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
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

function showSignedIn(user, cloud = false) {
  const form = document.querySelector("[data-login-form]");
  const demo = document.querySelector("[data-demo-accounts]");
  const success = document.querySelector("[data-login-success]");
  const name = success.querySelector("[data-user-name]");
  const role = success.querySelector("[data-user-role]");
  const continueLink = success.querySelector("[data-login-continue]");
  form.hidden = true;
  if (demo) demo.hidden = true;
  name.textContent = user.name;
  role.textContent = roleLabels[user.role] || "Người dùng";
  if (cloud) success.querySelector(".form-note").textContent = "Phiên Supabase được lưu trong thẻ trình duyệt này.";
  if (user.role === "student" || user.role === "teacher" || user.role === "admin") {
    const next = new URLSearchParams(location.search).get("next") || "";
    const pages = routes[user.role].map(([page]) => `${page}.html`);
    if (user.role === "student") pages.push("student-organ-model.html", "student-quiz-result.html");
    if (user.role === "teacher") pages.push("teacher-organ-editor.html", "teacher-anatomy-manage.html",
      "teacher-quiz-builder.html", "teacher-flashcard-builder.html");
    const nextFile = next.split("?")[0];
    if (cloud) {
      const fallback = user.role === "teacher" ? "teacher-class-management.html" : pages[0];
      const target = pages.includes(nextFile) && supportsCloudPage(nextFile.slice(0, -5)) ? next : fallback;
      const url = new URL(target, location.href);
      url.searchParams.set("source", "cloud");
      continueLink.href = url.href;
    } else continueLink.href = pages.includes(nextFile) ? next : pages[0];
    continueLink.hidden = false;
  }
  success.hidden = false;

  success.querySelector("[data-logout]").addEventListener("click", async () => {
    if (cloud) await classroomSignOut();
    else clearSession();
    window.location.reload();
  }, { once: true });
}

async function initializeLogin() {
  const form = document.querySelector("[data-login-form]");
  const submitButton = form.querySelector("[type='submit']");
  const emailInput = form.elements.namedItem("email");
  const cloud = cloudSource();
  if (cloud) {
    for (const node of document.querySelectorAll('[data-demo-accounts]')) {
      node.hidden = true;
    }
    form.querySelector("#email-hint").textContent = "Dùng email của tài khoản AnatomAR Cloud.";
    if (!classroomConfigured()) {
      setStatus("Chưa cấu hình URL và khóa publishable Supabase.", "error");
      submitButton.disabled = true;
      return;
    }
    bindCloudResend(emailInput, setStatus);
    const callback = readAuthReturn();
    if (callback.error) setStatus(authErrorText({ code: callback.error }), "error");
    else if (callback.type === "signup") setStatus("Email đã được xác minh. Bạn có thể đăng nhập.", "success");
    else if (new URLSearchParams(location.search).get("password") === "updated") {
      setStatus("Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.", "success");
    } else setStatus("Đăng nhập bằng tài khoản AnatomAR Cloud.", "info");
  } else {
    const registeredEmail = takeRegisteredEmail();
    if (registeredEmail) {
      emailInput.value = registeredEmail;
      setStatus("Tài khoản đã được tạo. Đăng nhập bằng email và mật khẩu vừa chọn.", "success");
    } else {
      const notice = takeAuthNotice();
      if (notice) setStatus(notice, "success");
    }
  }

  try {
    const currentUser = cloud
      ? await cloudSession()
      : await getCurrentSession();
    if (currentUser) showSignedIn(currentUser, cloud);
  } catch (error) {
    setStatus(error.message, "error");
  }

  const demoAccounts = {
    student: { email: "demo.sv02@anatomar.test", label: "Sinh viên" },
    teacher: { email: "teacher@anatomar.test", label: "Giảng viên" },
  };
  const passwordInput = form.elements.namedItem("password");
  const demoPassword = document.querySelector("[data-demo-password]")?.textContent?.trim() || "AnatomAR-demo";

  document.querySelectorAll("[data-demo-fill]").forEach((button) => {
    button.addEventListener("click", () => {
      const account = demoAccounts[button.dataset.demoFill];
      if (!account) return;
      clearFieldErrors(form);
      emailInput.value = account.email;
      passwordInput.value = demoPassword;
      setStatus(`Đã điền tài khoản demo ${account.label}. Bấm «Đăng nhập» để tiếp tục.`, "info");
      submitButton.focus();
    });
  });

  document.querySelector("[data-copy-demo-password]")?.addEventListener("click", async (buttonEvent) => {
    const copyBtn = buttonEvent.currentTarget;
    try {
      await navigator.clipboard.writeText(demoPassword);
      const original = copyBtn.textContent;
      copyBtn.textContent = "Đã chép";
      setTimeout(() => { copyBtn.textContent = original; }, 1600);
    } catch {
      setStatus(`Mật khẩu dùng chung: ${demoPassword}`, "info");
    }
  });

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
      if (cloud) {
        await classroomSignIn(emailInput.value, password);
        showSignedIn(await cloudSession(), true);
      } else {
        const user = await signIn(emailInput.value, password);
        saveSession(user);
        showSignedIn(user);
      }
    } catch (error) {
      setStatus(cloud && error.status !== 403 ? authErrorText(error) : error.message, "error");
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
  const cloud = cloudSource();
  const form = document.querySelector("[data-register-form]");
  const submitButton = form.querySelector("[type='submit']");
  const password = form.elements.namedItem("password");
  const confirmation = form.elements.namedItem("confirmPassword");
  if (cloud) {
    document.querySelector("[data-register-privacy]").textContent =
      "Xác minh email để đăng nhập và lưu tiến độ trên AnatomAR Cloud.";
    bindCloudResend(form.elements.email, setStatus);
  }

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
      const result = await (cloud ? signUpCloud : registerStudent)({
        name: form.elements.namedItem("name").value,
        email: form.elements.namedItem("email").value,
        password: password.value,
      });
      if (cloud) {
        password.value = "";
        confirmation.value = "";
        setStatus("Kiểm tra email để xác minh tài khoản. Sau đó quay lại đăng nhập.", "success");
      } else {
        saveRegisteredEmail(result.email);
        window.location.assign("login.html?source=demo");
      }
    } catch (error) {
      setStatus(cloud ? authErrorText(error) : error.message, "error");
      if (error.message.startsWith("Email này")) {
        setFieldError(form, "email", error.message);
        form.elements.namedItem("email").focus();
      }
    } finally {
      setBusy(submitButton, false);
    }
  });
}

function initializeForgotPassword() {
  const requestForm = document.querySelector("[data-reset-request]");
  const resetForm = document.querySelector("[data-reset-form]");
  const resetEmail = requestForm.elements.namedItem("email");
  const codeOutput = document.querySelector("[data-reset-code]");
  const copyButton = document.querySelector("[data-copy-reset-code]");
  const copyLabel = copyButton.textContent;
  let activeCode = "";
  let expiresAt = 0;

  async function createCode() {
    clearFieldErrors(requestForm);
    setStatus("");
    if (!requestForm.reportValidity()) return;

    const users = await getUsers();
    const user = users.find(
      (item) => item.email.toLowerCase() === resetEmail.value.trim().toLowerCase(),
    );
    if (!user) {
      setStatus("Email này chưa có tài khoản. Hãy kiểm tra lại hoặc đăng ký tài khoản mới.", "error");
      setFieldError(requestForm, "email", "Chưa tìm thấy email trong dữ liệu demo.");
      resetEmail.focus();
      return;
    }

    activeCode = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    expiresAt = Date.now() + 10 * 60 * 1000;
    codeOutput.textContent = activeCode;
    copyButton.textContent = copyLabel;
    document.querySelector("[data-reset-code-panel]").hidden = false;
    resetForm.hidden = false;
    resetForm.elements.namedItem("code").focus();
    setStatus("Mã demo đã được tạo. Mã có hiệu lực trong 10 phút và chỉ dùng một lần.", "success");
  }

  requestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await createCode();
    } catch (error) {
      setStatus(error.message, "error");
    }
  });

  document.querySelector("[data-new-reset-code]").addEventListener("click", async () => {
    try {
      await createCode();
    } catch (error) {
      setStatus(error.message, "error");
    }
  });

  copyButton.addEventListener("click", async () => {
    const code = activeCode;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      if (code === activeCode) {
        copyButton.textContent = copyLabel;
        setStatus("Không sao chép được mã. Hãy chọn và sao chép mã thủ công.", "error");
      }
      return;
    }
    if (code !== activeCode) return;
    copyButton.textContent = "Đã sao chép";
    setStatus("Đã sao chép mã xác nhận.", "success");
  });

  const password = resetForm.elements.namedItem("password");
  const confirmation = resetForm.elements.namedItem("confirmPassword");
  const validateConfirmation = () => {
    confirmation.setCustomValidity(
      confirmation.value && confirmation.value !== password.value
        ? "Mật khẩu xác nhận chưa trùng khớp."
        : "",
    );
  };
  password.addEventListener("input", validateConfirmation);
  confirmation.addEventListener("input", validateConfirmation);

  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFieldErrors(resetForm);
    setStatus("");
    validateConfirmation();
    if (!resetForm.reportValidity()) {
      if (confirmation.validity.customError) {
        setFieldError(resetForm, "confirmPassword", confirmation.validationMessage);
      }
      return;
    }

    const submittedCode = resetForm.elements.namedItem("code").value.trim();
    if (!activeCode || Date.now() > expiresAt) {
      activeCode = "";
      setFieldError(resetForm, "code", "Mã đã hết hạn. Hãy tạo mã mới.");
      setStatus("Mã đặt lại đã hết hạn. Tạo mã mới để tiếp tục.", "error");
      return;
    }
    if (submittedCode !== activeCode) {
      setFieldError(resetForm, "code", "Mã xác nhận chưa chính xác.");
      setStatus("Mã xác nhận chưa chính xác. Hãy kiểm tra lại mã demo.", "error");
      resetForm.elements.namedItem("code").focus();
      return;
    }

    const submitButton = resetForm.querySelector("[type='submit']");
    setBusy(submitButton, true, "Đang cập nhật…");
    try {
      await updatePassword(resetEmail.value, password.value);
      activeCode = "";
      saveAuthNotice("Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.");
      window.location.assign("login.html");
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      setBusy(submitButton, false);
    }
  });
}

initializePasswordToggles();
const page = document.body.dataset.page;
if (page === "login") void initializeLogin();
if (page === "register") initializeRegister();
if (page === "forgot-password") {
  if (cloudSource()) initializeCloudRecovery(setStatus);
  else initializeForgotPassword();
}
