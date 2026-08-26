document.addEventListener("DOMContentLoaded", () => {
  // =====================================================
  // ELEMENTS
  // =====================================================

  const form = document.getElementById("otpForm");

  const otpInputs = [...document.querySelectorAll(".otp-input")];

  const otpInputsContainer = document.getElementById("otpInputs");

  const verificationIcon = document.getElementById("verificationIcon");

  const mobileDisplay = document.getElementById("mobileDisplay");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const timer = document.getElementById("timer");

  const timerArea = document.getElementById("timerArea");

  const resendButton = document.getElementById("resendButton");

  const resendText = document.getElementById("resendText");

  // =====================================================
  // SESSION DATA
  // =====================================================

  const userId = sessionStorage.getItem("registrationUserId");

  let challengeId = sessionStorage.getItem("mobileChallengeId");

  let expiresAt = sessionStorage.getItem("mobileOtpExpiresAt");

  const registrationMobile = sessionStorage.getItem("registrationMobile");

  // =====================================================
  // MASK MOBILE NUMBER
  // =====================================================

  function maskMobileNumber(phone) {
    const cleanPhone = phone.replace(/\D/g, "");

    if (cleanPhone.length >= 10) {
      const lastFour = cleanPhone.slice(-4);

      return `+91 XXXXX ${lastFour}`;
    }

    return phone;
  }

  // =====================================================
  // DISPLAY MOBILE
  // =====================================================

  if (registrationMobile) {
    mobileDisplay.textContent = maskMobileNumber(registrationMobile);
  } else {
    mobileDisplay.textContent = "+91 XXXXX XXXXX";
  }

  // =====================================================
  // SHOW ERROR
  // =====================================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    // RED PHONE ICON

    verificationIcon.classList.add("otp-error");

    // RED OTP BOXES

    otpInputsContainer.classList.add("otp-error");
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

    otpInputsContainer.classList.remove("otp-error");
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

    otpInputsContainer.classList.remove("otp-error");
  }

  // =====================================================
  // SESSION CHECK
  // =====================================================

  if (!userId || !challengeId) {
    showError(
      "Your mobile verification session is missing. Please register again.",
    );

    resendButton.disabled = true;

    return;
  }

  // =====================================================
  // GET OTP
  // =====================================================

  function getOtp() {
    return otpInputs.map((input) => input.value).join("");
  }

  // =====================================================
  // VERIFICATION LOCK
  // =====================================================

  let verifying = false;

  // =====================================================
  // VERIFY MOBILE OTP
  // =====================================================

  async function verifyMobileOtp() {
    if (verifying) {
      return;
    }

    const otp = getOtp();

    // Do nothing until all 6 digits exist

    if (otp.length !== 6) {
      return;
    }

    if (!challengeId) {
      showError("OTP challenge is missing. Please register again.");

      return;
    }

    verifying = true;

    clearMessages();

    try {
      // =================================================
      // API REQUEST
      // =================================================

      const response = await fetch("/api/verify-mobile-otp", {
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

      console.log("Mobile OTP response:", data);

      // =================================================
      // WRONG OTP
      // =================================================

      if (!response.ok || !data.success) {
        showError(data.message || "Incorrect code. Please try again.");

        // Clear OTP

        otpInputs.forEach((input) => {
          input.value = "";
        });

        // Focus first box

        otpInputs[0].focus();

        return;
      }

      // =================================================
      // SUCCESS
      // =================================================

      showSuccess("Mobile number verified successfully.");

      // =================================================
      // SAVE USER ID
      // =================================================

      if (data.userId) {
        sessionStorage.setItem("mfaSetupUserId", data.userId);
      }

      // =================================================
      // REMOVE OLD MOBILE CHALLENGE
      // =================================================

      sessionStorage.removeItem("mobileChallengeId");

      sessionStorage.removeItem("mobileOtpExpiresAt");

      // =================================================
      // STOP TIMERS
      // =================================================

      clearInterval(timerInterval);

      clearInterval(resendInterval);

      // =================================================
      // GO TO MFA SETUP
      // =================================================

      setTimeout(() => {
        window.location.href = "/mfa-setup.html";
      }, 600);
    } catch (error) {
      console.error("Mobile OTP verification error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      verifying = false;
    }
  }

  // =====================================================
  // OTP INPUT HANDLING
  // =====================================================

  otpInputs.forEach((input, index) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 1);

      clearMessages();

      // Move forward

      if (input.value && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }

      // =================================================
      // AUTO VERIFY AFTER 6TH DIGIT
      // =================================================

      if (getOtp().length === 6) {
        verifyMobileOtp();
      }
    });

    // =================================================
    // KEYBOARD NAVIGATION
    // =================================================

    input.addEventListener("keydown", (event) => {
      // BACKSPACE

      if (event.key === "Backspace" && !input.value && index > 0) {
        otpInputs[index - 1].focus();
      }

      // LEFT

      if (event.key === "ArrowLeft" && index > 0) {
        otpInputs[index - 1].focus();
      }

      // RIGHT

      if (event.key === "ArrowRight" && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });
  });

  // =====================================================
  // PASTE OTP
  // =====================================================

  if (otpInputs[0]) {
    otpInputs[0].addEventListener("paste", (event) => {
      event.preventDefault();

      const pasted = event.clipboardData
        .getData("text")
        .replace(/\D/g, "")
        .slice(0, 6);

      pasted.split("").forEach((digit, index) => {
        if (otpInputs[index]) {
          otpInputs[index].value = digit;
        }
      });

      clearMessages();

      // AUTO VERIFY

      if (pasted.length === 6) {
        otpInputs[5].focus();

        verifyMobileOtp();
      } else if (pasted.length > 0) {
        otpInputs[Math.min(pasted.length, otpInputs.length - 1)].focus();
      }
    });
  }

  // =====================================================
  // FORM SUBMIT
  // =====================================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    verifyMobileOtp();
  });

  // =====================================================
  // OTP TIMER
  // =====================================================

  let timerInterval = null;

  function startOtpTimer() {
    clearInterval(timerInterval);

    timerArea.classList.remove("expired");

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

      // =================================================
      // EXPIRED
      // =================================================

      if (remaining <= 0) {
        clearInterval(timerInterval);

        timer.textContent = "Expired";

        timerArea.classList.add("expired");

        showError("This code has expired.");

        resendButton.disabled = false;
      }
    }

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);
  }

  startOtpTimer();

  // =====================================================
  // RESEND TIMER
  // =====================================================

  let resendInterval = null;

  function startResendTimer() {
    clearInterval(resendInterval);

    let secondsLeft = 25;

    resendButton.disabled = true;

    resendText.textContent = "Resend code";

    resendButton.textContent = "(00:25)";

    resendInterval = setInterval(() => {
      secondsLeft--;

      resendButton.textContent = `(00:${String(secondsLeft).padStart(2, "0")})`;

      if (secondsLeft <= 0) {
        clearInterval(resendInterval);

        resendButton.disabled = false;

        resendButton.textContent = "Resend";
      }
    }, 1000);
  }

  startResendTimer();

  // =====================================================
  // RESEND MOBILE OTP
  // =====================================================

  resendButton.addEventListener("click", async () => {
    clearMessages();

    if (!userId) {
      showError("User session is missing. Please register again.");

      return;
    }

    resendButton.disabled = true;

    resendButton.textContent = "Sending...";

    try {
      const response = await fetch("/api/resend-mobile-otp", {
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

      console.log("Resend mobile OTP response:", data);

      // =================================================
      // RESEND ERROR
      // =================================================

      if (!response.ok || !data.success) {
        showError(data.message || "Unable to resend OTP.");

        resendButton.disabled = false;

        resendButton.textContent = "Resend";

        return;
      }

      // =================================================
      // UPDATE CHALLENGE
      // =================================================

      challengeId = data.challengeId;

      expiresAt = new Date(data.expiresAt).toISOString();

      sessionStorage.setItem("mobileChallengeId", challengeId);

      sessionStorage.setItem("mobileOtpExpiresAt", expiresAt);

      // =================================================
      // CLEAR OTP
      // =================================================

      otpInputs.forEach((input) => {
        input.value = "";
      });

      // =================================================
      // RESET UI
      // =================================================

      clearMessages();

      timerArea.classList.remove("expired");

      // =================================================
      // RESTART TIMERS
      // =================================================

      startOtpTimer();

      startResendTimer();

      // =================================================
      // SUCCESS
      // =================================================

      showSuccess("A new mobile OTP has been sent.");

      otpInputs[0].focus();
    } catch (error) {
      console.error("Resend mobile OTP error:", error);

      showError("Unable to connect to the server. Please try again.");

      resendButton.disabled = false;

      resendButton.textContent = "Resend";
    }
  });

  // =====================================================
  // INITIAL FOCUS
  // =====================================================

  if (otpInputs[0]) {
    otpInputs[0].focus();
  }
});
