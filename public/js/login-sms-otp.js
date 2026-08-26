document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("otpForm");

  const inputs = [...document.querySelectorAll(".otp-input")];

  const phoneDisplay = document.getElementById("phoneDisplay");

  const securityIcon = document.getElementById("securityIcon");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const timer = document.getElementById("timer");

  const timerArea = document.getElementById("timerArea");

  const resendButton = document.getElementById("resendButton");

  const resendArea = document.getElementById("resendArea");

  const otpInputs = document.getElementById("otpInputs");

  // =====================================
  // GET STORED LOGIN DATA
  // =====================================

  const phone =
    sessionStorage.getItem("registrationPhone") ||
    sessionStorage.getItem("loginPhone");

  let challengeId = sessionStorage.getItem("loginSmsChallengeId");

  let expiresAt = sessionStorage.getItem("loginSmsOtpExpiresAt");

  // =====================================
  // DISPLAY PHONE
  // =====================================

  if (phone) {
    phoneDisplay.textContent = phone;
  } else {
    phoneDisplay.textContent = "your registered mobile number";
  }

  // =====================================
  // SHOW ERROR
  // =====================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.classList.remove("show");

    otpInputs.classList.add("otp-error");

    otpInputs.classList.remove("otp-expired");

    if (securityIcon) {
      securityIcon.classList.add("sms-error");
    }
  }

  // =====================================
  // SHOW SUCCESS
  // =====================================

  function showSuccess(message) {
    successMessage.textContent = message;

    successMessage.classList.add("show");

    errorMessage.classList.remove("show");

    otpInputs.classList.remove("otp-error");

    if (securityIcon) {
      securityIcon.classList.remove("sms-error");
    }
  }

  // =====================================
  // CLEAR MESSAGES
  // =====================================

  function clearMessages() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    otpInputs.classList.remove("otp-error");

    if (securityIcon) {
      securityIcon.classList.remove("sms-error");
    }
  }

  // =====================================
  // GET OTP
  // =====================================

  function getOtp() {
    return inputs.map((input) => input.value).join("");
  }

  // =====================================
  // CLEAR OTP
  // =====================================

  function clearOtp() {
    inputs.forEach((input) => {
      input.value = "";
      input.disabled = false;
    });

    if (inputs[0]) {
      inputs[0].focus();
    }
  }

  // =====================================
  // OTP INPUT
  // =====================================

  inputs.forEach((input, index) => {
    input.addEventListener("input", async () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 1);

      clearMessages();

      // Move to next input

      if (input.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }

      // Auto verify

      if (getOtp().length === 6) {
        await verifySmsOtp();
      }
    });

    // ===================================
    // BACKSPACE
    // ===================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }
    });

    // ===================================
    // PASTE OTP
    // ===================================

    input.addEventListener("paste", (event) => {
      event.preventDefault();

      const pasted = event.clipboardData
        .getData("text")
        .replace(/\D/g, "")
        .slice(0, 6);

      pasted.split("").forEach((digit, i) => {
        if (inputs[i]) {
          inputs[i].value = digit;
        }
      });

      clearMessages();

      if (pasted.length === 6) {
        verifySmsOtp();
      } else {
        const nextIndex = Math.min(pasted.length, inputs.length - 1);

        inputs[nextIndex].focus();
      }
    });
  });

  // =====================================
  // VERIFY SMS OTP
  // =====================================

  let verifying = false;

  async function verifySmsOtp() {
    if (verifying) {
      return;
    }

    const otp = getOtp();

    if (otp.length !== 6) {
      return;
    }

    if (!challengeId) {
      showError("OTP session expired. Please login again.");

      return;
    }

    verifying = true;

    // Disable inputs during verification

    inputs.forEach((input) => {
      input.disabled = true;
    });

    try {
      const response = await fetch("/api/login/verify-sms-otp", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          challengeId,
          otp,
        }),
      });

      const data = await response.json();

      console.log("Login SMS OTP response:", data);

      // =================================
      // WRONG OTP
      // =================================

      if (!response.ok || !data.success) {
        showError(data.message || "Incorrect code. Please try again.");

        setTimeout(() => {
          inputs.forEach((input) => {
            input.value = "";
            input.disabled = false;
          });

          inputs[0].focus();
        }, 300);

        return;
      }

      // =================================
      // CORRECT OTP
      // =================================

      showSuccess("Mobile number verified successfully.");

      sessionStorage.removeItem("loginSmsChallengeId");

      sessionStorage.removeItem("loginSmsOtpExpiresAt");

      clearInterval(timerInterval);

      setTimeout(() => {
        window.location.href = "/profile.html";
      }, 500);
    } catch (error) {
      console.error("SMS OTP verification error:", error);

      showError("Unable to connect to the server. Please try again.");

      inputs.forEach((input) => {
        input.disabled = false;
      });
    } finally {
      verifying = false;
    }
  }

  // =====================================
  // FORM SUBMIT
  // =====================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    verifySmsOtp();
  });

  // =====================================
  // TIMER
  // =====================================

  let timerInterval;

  function startTimer() {
    clearInterval(timerInterval);

    if (!expiresAt) {
      timer.textContent = "05:00";

      return;
    }

    timerInterval = setInterval(() => {
      const remaining = new Date(expiresAt).getTime() - Date.now();

      // =================================
      // EXPIRED
      // =================================

      if (remaining <= 0) {
        clearInterval(timerInterval);

        timer.textContent = "Expired";

        timerArea.classList.add("expired");

        otpInputs.classList.add("otp-expired");

        resendButton.disabled = false;

        resendArea.classList.add("expired");

        return;
      }

      // =================================
      // COUNTDOWN
      // =================================

      const totalSeconds = Math.floor(remaining / 1000);

      const minutes = Math.floor(totalSeconds / 60);

      const seconds = totalSeconds % 60;

      timer.textContent = `${String(minutes).padStart(2, "0")}:${String(
        seconds,
      ).padStart(2, "0")}`;
    }, 1000);
  }

  startTimer();

  // =====================================
  // RESEND SMS OTP
  // =====================================

  resendButton.addEventListener("click", async () => {
    clearMessages();

    resendButton.disabled = true;

    try {
      const response = await fetch("/api/login/send-sms-otp", {
        method: "POST",

        credentials: "include",

        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      console.log("Resend SMS OTP response:", data);

      // ===============================
      // ERROR
      // ===============================

      if (!response.ok || !data.success) {
        showError(data.message || "Unable to resend OTP.");

        resendButton.disabled = false;

        return;
      }

      // ===============================
      // NEW CHALLENGE
      // ===============================

      challengeId = data.challengeId;

      expiresAt = data.expiresAt;

      sessionStorage.setItem("loginSmsChallengeId", challengeId);

      sessionStorage.setItem("loginSmsOtpExpiresAt", expiresAt);

      if (data.phone) {
        sessionStorage.setItem("loginPhone", data.phone);

        phoneDisplay.textContent = data.phone;
      }

      // ===============================
      // RESET UI
      // ===============================

      clearOtp();

      clearMessages();

      otpInputs.classList.remove("otp-expired");

      timerArea.classList.remove("expired");

      resendArea.classList.remove("expired");

      timer.textContent = "05:00";

      startTimer();

      resendButton.disabled = true;

      inputs[0].focus();
    } catch (error) {
      console.error("Resend SMS OTP error:", error);

      showError("Unable to connect to the server.");

      resendButton.disabled = false;
    }
  });

  // =====================================
  // AUTO FOCUS
  // =====================================

  if (inputs[0]) {
    inputs[0].focus();
  }
});
