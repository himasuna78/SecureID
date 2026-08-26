document.addEventListener("DOMContentLoaded", () => {
  // =====================================================
  // ELEMENTS
  // =====================================================

  const form = document.getElementById("otpForm");

  const inputs = [...document.querySelectorAll(".otp-input")];

  const otpInputs = document.getElementById("otpInputs");

  const verificationIcon = document.getElementById("verificationIcon");

  const emailDisplay = document.getElementById("emailDisplay");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const timer = document.getElementById("timer");

  const resendButton = document.getElementById("resendButton");

  const resendTimer = document.getElementById("resendTimer");

  // =====================================================
  // SESSION DATA
  // =====================================================

  const userId = sessionStorage.getItem("registrationUserId");

  let challengeId = sessionStorage.getItem("emailChallengeId");

  let expiresAt = sessionStorage.getItem("emailOtpExpiresAt");

  const registeredEmail = sessionStorage.getItem("registrationEmail");

  // =====================================================
  // DISPLAY EMAIL
  // =====================================================

  if (registeredEmail) {
    emailDisplay.textContent = registeredEmail;
  } else {
    emailDisplay.textContent = "your registered email";
  }

  // =====================================================
  // SHOW ERROR
  // =====================================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    // RED EMAIL ICON

    verificationIcon.classList.add("otp-error");

    // RED OTP BOXES

    otpInputs.classList.add("otp-error");
  }

  // =====================================================
  // SHOW SUCCESS
  // =====================================================

  function showSuccess(message) {
    successMessage.textContent = message;

    successMessage.classList.add("show");

    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    verificationIcon.classList.remove("otp-error");

    otpInputs.classList.remove("otp-error");
  }

  // =====================================================
  // CLEAR MESSAGES
  // =====================================================

  function clearMessages() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    verificationIcon.classList.remove("otp-error");

    otpInputs.classList.remove("otp-error");
  }

  // =====================================================
  // SESSION CHECK
  // =====================================================

  if (!userId || !challengeId) {
    showError("Your verification session is missing. Please register again.");

    resendButton.disabled = true;

    return;
  }

  // =====================================================
  // GET OTP
  // =====================================================

  function getOtp() {
    return inputs.map((input) => input.value).join("");
  }

  // =====================================================
  // VERIFY LOCK
  // =====================================================

  let verifying = false;

  // =====================================================
  // VERIFY EMAIL OTP
  // =====================================================

  async function verifyEmailOtp() {
    if (verifying) {
      return;
    }

    const otp = getOtp();

    // Must contain 6 digits

    if (otp.length !== 6) {
      return;
    }

    verifying = true;

    clearMessages();

    try {
      const response = await fetch("/api/verify-email-otp", {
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

      console.log("Email OTP response:", data);

      // =================================================
      // WRONG OTP
      // =================================================

      if (!response.ok || !data.success) {
        showError(data.message || "Incorrect code. Please try again.");

        // Clear OTP

        inputs.forEach((input) => {
          input.value = "";
        });

        // Focus first box

        inputs[0].focus();

        return;
      }

      // =================================================
      // USER ID CHECK
      // =================================================

      if (!data.userId) {
        showError("User information is missing. Please register again.");

        return;
      }

      // =================================================
      // MOBILE CHALLENGE CHECK
      // =================================================

      if (!data.mobileChallengeId) {
        showError("Mobile verification challenge was not created.");

        return;
      }

      // =================================================
      // SAVE USER
      // =================================================

      sessionStorage.setItem("registrationUserId", data.userId);

      // =================================================
      // SAVE MOBILE CHALLENGE
      // =================================================

      sessionStorage.setItem("mobileChallengeId", data.mobileChallengeId);

      // =================================================
      // SAVE MOBILE OTP EXPIRY
      // =================================================

      if (data.mobileOtpExpiresAt) {
        sessionStorage.setItem(
          "mobileOtpExpiresAt",
          new Date(data.mobileOtpExpiresAt).toISOString(),
        );
      }

      // =================================================
      // SUCCESS
      // =================================================

      showSuccess("Email verified successfully.");

      // =================================================
      // REMOVE EMAIL SESSION
      // =================================================

      sessionStorage.removeItem("emailChallengeId");

      sessionStorage.removeItem("emailOtpExpiresAt");

      // =================================================
      // GO TO MOBILE OTP
      // =================================================

      setTimeout(() => {
        window.location.href = "/mobile-otp.html";
      }, 500);
    } catch (error) {
      console.error("Email OTP verification error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      verifying = false;
    }
  }

  // =====================================================
  // OTP INPUT
  // =====================================================

  inputs.forEach((input, index) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 1);

      clearMessages();

      // NEXT BOX

      if (input.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }

      // =================================================
      // AUTO VERIFY
      // =================================================

      if (getOtp().length === 6) {
        verifyEmailOtp();
      }
    });

    // =================================================
    // BACKSPACE
    // =================================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }
    });

    // =================================================
    // LEFT ARROW
    // =================================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" && index > 0) {
        inputs[index - 1].focus();
      }
    });

    // =================================================
    // RIGHT ARROW
    // =================================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }
    });
  });

  // =====================================================
  // PASTE OTP
  // =====================================================

  if (inputs.length > 0) {
    inputs[0].addEventListener("paste", (event) => {
      event.preventDefault();

      const pasted = event.clipboardData
        .getData("text")
        .replace(/\D/g, "")
        .slice(0, 6);

      pasted.split("").forEach((digit, index) => {
        if (inputs[index]) {
          inputs[index].value = digit;
        }
      });

      clearMessages();

      if (pasted.length === 6) {
        inputs[5].focus();

        verifyEmailOtp();
      } else if (pasted.length > 0) {
        inputs[Math.min(pasted.length, inputs.length - 1)].focus();
      }
    });
  }

  // =====================================================
  // FORM SUBMIT
  // =====================================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    verifyEmailOtp();
  });

  // =====================================================
  // OTP TIMER
  // =====================================================

  let timerInterval = null;

  function startTimer() {
    clearInterval(timerInterval);

    if (!expiresAt) {
      timer.textContent = "05:00";

      return;
    }

    function updateTimer() {
      const expiry = new Date(expiresAt).getTime();

      const remaining = Math.max(0, expiry - Date.now());

      const totalSeconds = Math.floor(remaining / 1000);

      const minutes = Math.floor(totalSeconds / 60);

      const seconds = totalSeconds % 60;

      timer.textContent =
        `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`;

      if (remaining <= 0) {
        clearInterval(timerInterval);

        timer.textContent = "Expired";

        showError("This code has expired. Please request a new code.");

        resendButton.disabled = false;
      }
    }

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);
  }

  startTimer();

  // =====================================================
  // RESEND TIMER
  // =====================================================

  let resendSeconds = 25;

  let resendInterval = null;

  function startResendTimer() {
    clearInterval(resendInterval);

    resendButton.disabled = true;

    resendSeconds = 25;

    resendButton.textContent = "(00:25)";

    resendInterval = setInterval(() => {
      resendSeconds--;

      resendButton.textContent = `(00:${String(resendSeconds).padStart(
        2,
        "0",
      )})`;

      if (resendSeconds <= 0) {
        clearInterval(resendInterval);

        resendButton.disabled = false;

        resendButton.textContent = "Resend";
      }
    }, 1000);
  }

  startResendTimer();

  // =====================================================
  // RESEND EMAIL OTP
  // =====================================================

  resendButton.addEventListener("click", async () => {
    clearMessages();

    resendButton.disabled = true;

    try {
      const response = await fetch("/api/resend-email-otp", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          userId,
        }),
      });

      const data = await response.json();

      console.log("Resend email OTP response:", data);

      if (!response.ok || !data.success) {
        showError(data.message || "Unable to resend OTP.");

        resendButton.disabled = false;

        return;
      }

      // =================================================
      // NEW CHALLENGE
      // =================================================

      challengeId = data.challengeId;

      expiresAt = new Date(data.expiresAt).toISOString();

      sessionStorage.setItem("emailChallengeId", challengeId);

      sessionStorage.setItem("emailOtpExpiresAt", expiresAt);

      // =================================================
      // CLEAR OTP
      // =================================================

      inputs.forEach((input) => {
        input.value = "";
      });

      inputs[0].focus();

      // =================================================
      // RESTART TIMERS
      // =================================================

      startTimer();

      startResendTimer();

      // =================================================
      // SUCCESS
      // =================================================

      showSuccess("A new email OTP has been sent.");
    } catch (error) {
      console.error("Resend email OTP error:", error);

      showError("Unable to connect to the server.");

      resendButton.disabled = false;
    }
  });

  // =====================================================
  // INITIAL FOCUS
  // =====================================================

  if (inputs[0]) {
    inputs[0].focus();
  }
});
