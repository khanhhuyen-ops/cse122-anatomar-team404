import { finishCloudPasswordReset, requestPasswordReset, resendCloudSignup } from "../services/auth-service.js";

export function authErrorText(error) {
  if (error?.status === 429 || error?.code?.startsWith("over_")) {
    return "Bạn đã gửi quá nhiều yêu cầu. Hãy đợi rồi thử lại.";
  }
  const messages = {
    bad_jwt: "Liên kết đã hết hạn. Hãy yêu cầu một email mới.",
    email_address_invalid: "Kiểm tra lại địa chỉ email.",
    email_address_not_authorized: "Máy chủ email chưa thể gửi tới địa chỉ này.",
    email_not_confirmed: "Hãy xác minh email trước khi đăng nhập. Bạn có thể gửi lại email xác minh.",
    email_exists: "Email này đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.",
    invalid_credentials: "Email hoặc mật khẩu chưa chính xác.",
    otp_expired: "Liên kết đã hết hạn hoặc đã dùng. Hãy yêu cầu một email mới.",
    same_password: "Hãy chọn mật khẩu khác mật khẩu hiện tại.",
    session_expired: "Liên kết đã hết hạn. Hãy yêu cầu một email mới.",
    signup_disabled: "Đăng ký hiện đang đóng. Hãy liên hệ nhóm AnatomAR.",
    user_already_exists: "Email này đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.",
    user_banned: "Tài khoản đang bị khóa. Hãy liên hệ nhóm AnatomAR.",
    weak_password: "Mật khẩu chưa đáp ứng yêu cầu bảo mật của dự án.",
  };
  if (Object.hasOwn(messages, error?.code)) return messages[error.code];
  if (error?.isNetwork) return error.message;
  if (/smtp|sending.*email|error sending/i.test(error?.message || "")) {
    return "Chưa gửi được email. Hãy thử lại sau hoặc liên hệ nhóm AnatomAR.";
  }
  return "Chưa hoàn tất được yêu cầu. Hãy kiểm tra thông tin và thử lại.";
}

export function readAuthReturn() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!["access_token", "error", "error_code"].some((key) => params.has(key))) return {};
  history.replaceState(null, "", location.pathname + location.search);
  return { type: params.get("type"), token: params.get("access_token"), error: params.get("error_code") || params.get("error") };
}

function cooldown(button) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Có thể gửi lại sau 60 giây";
  window.setTimeout(() => {
    button.disabled = false;
    button.textContent = label;
  }, 60000);
}

export function bindCloudResend(email, showStatus) {
  const button = document.querySelector("[data-resend-signup]");
  if (!button) return;
  button.hidden = false;
  button.onclick = async () => {
    if (!email.value.trim() || !email.reportValidity()) {
      email.focus();
      showStatus("Nhập địa chỉ email để gửi lại liên kết.", "error");
      return;
    }
    button.disabled = true;
    try {
      await resendCloudSignup(email.value);
      showStatus("Nếu email đang chờ xác minh, bạn sẽ nhận được một liên kết mới.", "success");
      cooldown(button);
    } catch (error) {
      showStatus(authErrorText(error), "error");
      if (error.status === 429) cooldown(button);
      else button.disabled = false;
    }
  };
}

export function initializeCloudRecovery(showStatus) {
  const requestForm = document.querySelector("[data-reset-request]");
  const resetForm = document.querySelector("[data-reset-form]");
  const requestButton = requestForm.querySelector("[type=submit]");
  const resetButton = resetForm.querySelector("[type=submit]");
  const code = resetForm.elements.code;
  const password = resetForm.elements.password;
  const confirm = resetForm.elements.confirmPassword;
  const recovery = readAuthReturn();

  document.querySelector(".auth-intro p:last-child").textContent =
    "Nhập email tài khoản Cloud để nhận liên kết đặt lại mật khẩu.";
  requestButton.textContent = "Gửi email đặt lại mật khẩu";
  code.disabled = true;
  code.closest(".field").hidden = true;
  resetForm.querySelector("[data-new-reset-code]").hidden = true;

  if (recovery.error) showStatus(authErrorText({ code: recovery.error }), "error");
  let token = recovery.type === "recovery" ? recovery.token : null;
  if (token) {
    requestForm.hidden = true;
    resetForm.hidden = false;
    showStatus("Nhập mật khẩu mới cho tài khoản của bạn.", "info");
    password.focus();
  }

  requestForm.onsubmit = async (event) => {
    event.preventDefault();
    if (!requestForm.reportValidity()) return;
    requestButton.disabled = true;
    try {
      await requestPasswordReset(requestForm.elements.email.value);
      showStatus("Nếu email có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu.", "success");
      cooldown(requestButton);
    } catch (error) {
      showStatus(authErrorText(error), "error");
      if (error.status === 429) cooldown(requestButton);
      else requestButton.disabled = false;
    }
  };

  const validateMatch = () => confirm.setCustomValidity(
    confirm.value && confirm.value !== password.value ? "Mật khẩu xác nhận chưa trùng khớp." : "",
  );
  password.addEventListener("input", validateMatch);
  confirm.addEventListener("input", validateMatch);
  resetForm.onsubmit = async (event) => {
    event.preventDefault();
    validateMatch();
    if (!token || !resetForm.reportValidity()) return;
    resetButton.disabled = true;
    try {
      await finishCloudPasswordReset(password.value, token);
      token = null;
      resetForm.reset();
      location.replace("login.html?password=updated");
    } catch (error) {
      showStatus(authErrorText(error), "error");
      if (error.status === 401 || ["otp_expired", "session_expired", "bad_jwt"].includes(error.code)) {
        token = null;
        resetForm.hidden = true;
        requestForm.hidden = false;
        requestForm.elements.email.focus();
      }
    } finally {
      resetButton.disabled = false;
    }
  };
}
