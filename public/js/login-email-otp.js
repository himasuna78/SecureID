document.addEventListener("DOMContentLoaded", () => {
  const verificationIcon = document.getElementById("verificationIcon");

  const form = document.getElementById("otpForm");

  const inputs = [...document.querySelectorAll(".otp-input")];

  const otpInputs = document.getElementById("otpInputs");

  const emailDisplay = document.getElementById("emailDisplay");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const timer = document.getElementById("timer");

  const timerArea = document.getElementById("timerArea");

  const resendArea = document.getElementById("resendArea");

  const resendButton = document.getElementById("resendButton");

  // =====================================
  // STORED LOGIN DATA
  // =====================================

  const email = sessionStorage.getItem("loginEmail");

  let challengeId = sessionStorage.getItem("loginEmailChallengeId");

  let expiresAt = sessionStorage.getItem("loginEmailOtpExpiresAt");

  // =====================================
  // DISPLAY EMAIL
  // =====================================

  if (email) {
    emailDisplay.textContent = email;
  } else {
    emailDisplay.textContent = "your registered email";
  }

  // =====================================
  // MESSAGES
  // =====================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.classList.remove("show");

    verificationIcon.classList.add("otp-error");

    otpInputs.classList.add("otp-error");
  }

  function showSuccess(message) {
    successMessage.textContent = message;

    successMessage.classList.add("show");

    errorMessage.classList.remove("show");

    verificationIcon.classList.remove("otp-error");

    otpInputs.classList.remove("otp-error");
  }

  function clearMessages() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    verificationIcon.classList.remove("otp-error");

    otpInputs.classList.remove("otp-error");
  }

  // =====================================
  // OTP INPUT
  // =====================================

  inputs.forEach((input, index) => {
    input.addEventListener("input", () => {
      clearMessages();

      input.value = input.value.replace(/\D/g, "").slice(0, 1);

      if (input.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }

      // AUTO VERIFY

      if (getOtp().length === 6) {
        verifyOtp();
      }
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }
    });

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

      if (pasted.length === 6) {
        verifyOtp();
      } else {
        const nextIndex = Math.min(pasted.length, inputs.length - 1);

        inputs[nextIndex].focus();
      }
    });
  });

  // =====================================
  // GET OTP
  // =====================================

  function getOtp() {
    return inputs.map((input) => input.value).join("");
  }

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

      if (remaining <= 0) {
        clearInterval(timerInterval);

        timer.textContent = "Expired";

        timerArea.classList.add("expired");

        otpInputs.classList.add("otp-expired");

        resendArea.classList.add("expired");

        resendButton.disabled = false;

        resendButton.textContent = "Resend New Code";

        return;
      }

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
  // VERIFY OTP
  // =====================================

  async function verifyOtp() {
    clearMessages();

    const otp = getOtp();

    if (otp.length !== 6) {
      return;
    }

    if (!challengeId) {
      showError("OTP session expired. Please login again.");

      return;
    }

    inputs.forEach((input) => {
      input.disabled = true;
    });

    try {
      const response = await fetch("/api/login/verify-email-otp", {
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

      console.log("Login email OTP response:", data);

      // =================================
      // INVALID OTP
      // =================================

      if (!response.ok || !data.success) {
        showError(data.message || "Incorrect code. Please try again.");

        inputs.forEach((input) => {
          input.value = "";

          input.disabled = false;
        });

        inputs[0].focus();

        return;
      }

      // =================================
      // SUCCESS
      // =================================

      showSuccess("Email verified successfully.");

      sessionStorage.removeItem("loginEmailChallengeId");

      sessionStorage.removeItem("loginEmailOtpExpiresAt");

      clearInterval(timerInterval);

      setTimeout(() => {
        window.location.href = "/profile.html";
      }, 500);
    } catch (error) {
      console.error("Email OTP verification error:", error);

      showError("Unable to connect to the server. Please try again.");

      inputs.forEach((input) => {
        input.disabled = false;
      });
    }
  }

  // =====================================
  // FORM SUBMIT
  // =====================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    verifyOtp();
  });

  // =====================================
  // RESEND OTP
  // =====================================

  resendButton.addEventListener("click", async () => {
    clearMessages();

    resendButton.disabled = true;

    try {
      const response = await fetch("/api/login/send-email-otp", {
        method: "POST",

        credentials: "include",

        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      console.log("Resend OTP response:", data);

      if (!response.ok || !data.success) {
        showError(data.message || "Unable to resend OTP.");

        resendButton.disabled = false;

        return;
      }

      // SAVE NEW CHALLENGE

      challengeId = data.challengeId;

      expiresAt = data.expiresAt;

      sessionStorage.setItem("loginEmailChallengeId", challengeId);

      sessionStorage.setItem("loginEmailOtpExpiresAt", expiresAt);

      // RESET UI

      inputs.forEach((input) => {
        input.value = "";

        input.disabled = false;
      });

      otpInputs.classList.remove("otp-error");

      otpInputs.classList.remove("otp-expired");

      timerArea.classList.remove("expired");

      resendArea.classList.remove("expired");

      resendButton.textContent = "(00:25)";

      resendButton.disabled = true;

      startTimer();

      inputs[0].focus();
    } catch (error) {
      console.error("Resend email OTP error:", error);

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
