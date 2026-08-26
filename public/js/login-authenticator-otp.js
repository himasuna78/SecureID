document.addEventListener("DOMContentLoaded", () => {
  // =========================================
  // ELEMENTS
  // =========================================

  const form = document.getElementById("otpForm");

  const inputs = [...document.querySelectorAll(".otp-input")];

  const otpInputs = document.getElementById("otpInputs");

  const securityIcon = document.getElementById("securityIcon");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  // =========================================
  // CHECK ELEMENTS
  // =========================================

  if (
    !form ||
    inputs.length !== 6 ||
    !otpInputs ||
    !securityIcon ||
    !errorMessage ||
    !successMessage
  ) {
    console.error("Authenticator OTP page elements not found.");

    return;
  }

  // =========================================
  // LOGIN MFA DATA
  // =========================================

  const challengeId = sessionStorage.getItem("loginMfaChallengeId");

  // =========================================
  // STATE
  // =========================================

  let verifying = false;

  // =========================================
  // SHOW ERROR
  // =========================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    securityIcon.classList.add("auth-error");

    otpInputs.classList.add("otp-error");
  }

  // =========================================
  // SHOW SUCCESS
  // =========================================

  function showSuccess(message) {
    successMessage.textContent = message;

    successMessage.classList.add("show");

    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    securityIcon.classList.remove("auth-error");

    otpInputs.classList.remove("otp-error");
  }

  // =========================================
  // CLEAR MESSAGES
  // =========================================

  function clearMessages() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    securityIcon.classList.remove("auth-error");

    otpInputs.classList.remove("otp-error");

    otpInputs.classList.remove("verifying");
  }

  // =========================================
  // GET OTP
  // =========================================

  function getOtp() {
    return inputs.map((input) => input.value).join("");
  }

  // =========================================
  // CLEAR OTP
  // =========================================

  function clearOtp() {
    inputs.forEach((input) => {
      input.value = "";
    });

    inputs[0].focus();
  }

  // =========================================
  // ENABLE INPUTS
  // =========================================

  function enableInputs() {
    inputs.forEach((input) => {
      input.disabled = false;
    });

    otpInputs.classList.remove("verifying");
  }

  // =========================================
  // DISABLE INPUTS
  // =========================================

  function disableInputs() {
    inputs.forEach((input) => {
      input.disabled = true;
    });

    otpInputs.classList.add("verifying");
  }

  // =========================================
  // INPUT HANDLING
  // =========================================

  inputs.forEach((input, index) => {
    // =======================================
    // INPUT
    // =======================================

    input.addEventListener("input", async () => {
      if (verifying) {
        return;
      }

      clearMessages();

      // Only numbers

      input.value = input.value.replace(/\D/g, "").slice(0, 1);

      // Move to next box

      if (input.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }

      // =====================================
      // AUTO VERIFY
      // =====================================

      const otp = getOtp();

      if (otp.length === 6) {
        await verifyAuthenticator();
      }
    });

    // =======================================
    // BACKSPACE
    // =======================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }
    });

    // =======================================
    // LEFT ARROW
    // =======================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" && index > 0) {
        inputs[index - 1].focus();
      }
    });

    // =======================================
    // RIGHT ARROW
    // =======================================

    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }
    });

    // =======================================
    // PASTE
    // =======================================

    input.addEventListener("paste", (event) => {
      event.preventDefault();

      if (verifying) {
        return;
      }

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

      // =====================================
      // AUTO VERIFY PASTED CODE
      // =====================================

      if (pasted.length === 6) {
        verifyAuthenticator();
      } else {
        const nextIndex = Math.min(pasted.length, inputs.length - 1);

        inputs[nextIndex].focus();
      }
    });
  });

  // =========================================
  // VERIFY AUTHENTICATOR
  // =========================================

  async function verifyAuthenticator() {
    if (verifying) {
      return;
    }

    const otp = getOtp();

    // =======================================
    // MUST BE 6 DIGITS
    // =======================================

    if (otp.length !== 6) {
      return;
    }

    // =======================================
    // CHECK LOGIN SESSION
    // =======================================

    if (!challengeId) {
      /*
       * The current backend normally identifies
       * the temporary login user through the
       * session.
       *
       * Therefore challengeId is optional.
       */
    }

    // =======================================
    // START VERIFICATION
    // =======================================

    verifying = true;

    clearMessages();

    disableInputs();

    try {
      // =====================================
      // REQUEST BODY
      // =====================================

      const requestBody = {
        code: otp,
      };

      // Send challenge ID only if available

      if (challengeId) {
        requestBody.challengeId = challengeId;
      }

      // =====================================
      // API REQUEST
      // =====================================

      const response = await fetch("/api/login/verify-mfa", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify(requestBody),
      });

      // =====================================
      // READ RESPONSE
      // =====================================

      let data;

      try {
        data = await response.json();
      } catch (jsonError) {
        console.error("Invalid server response:", jsonError);

        showError("Invalid response from server. Please try again.");

        enableInputs();

        return;
      }

      // =====================================
      // WRONG OTP
      // =====================================

      if (!response.ok || !data.success) {
        showError(
          data.message || "Invalid authenticator code. Please try again.",
        );

        // Clear incorrect code

        setTimeout(() => {
          clearOtp();

          enableInputs();
        }, 300);

        return;
      }

      // =====================================
      // CORRECT OTP
      // =====================================

      showSuccess("Authenticator verified successfully.");

      // =====================================
      // CLEAN SESSION STORAGE
      // =====================================

      sessionStorage.removeItem("loginMfaChallengeId");

      // =====================================
      // REDIRECT
      // =====================================

      setTimeout(() => {
        window.location.href = "/profile.html";
      }, 500);
    } catch (error) {
      console.error("Authenticator verification error:", error);

      showError("Unable to connect to the server. Please try again.");

      enableInputs();
    } finally {
      verifying = false;
    }
  }

  // =========================================
  // FORM SUBMIT
  // =========================================

  /*
   * There is no Verify button anymore,
   * but keeping form submission allows
   * keyboard/browser submission to work.
   */

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    verifyAuthenticator();
  });

  // =========================================
  // AUTO FOCUS
  // =========================================

  inputs[0].focus();
});
