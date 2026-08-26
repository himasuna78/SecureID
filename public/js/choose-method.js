document.addEventListener("DOMContentLoaded", () => {
  // =========================================
  // ELEMENTS
  // =========================================

  const form = document.getElementById("methodForm");

  const errorMessage = document.getElementById("errorMessage");

  const continueButton = document.getElementById("continueButton");

  const continueText = document.getElementById("continueText");

  // =========================================
  // CHECK ELEMENTS
  // =========================================

  if (!form || !errorMessage || !continueButton) {
    console.error("Choose method page elements not found.");

    return;
  }

  // =========================================
  // SHOW ERROR
  // =========================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");
  }

  // =========================================
  // CLEAR ERROR
  // =========================================

  function clearError() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");
  }

  // =========================================
  // METHOD SELECTION
  // =========================================

  const methodCards = document.querySelectorAll(".method-card");

  methodCards.forEach((card) => {
    card.addEventListener("click", () => {
      clearError();

      methodCards.forEach((item) => {
        item.classList.remove("selected");
      });

      card.classList.add("selected");
    });
  });

  // =========================================
  // FORM SUBMIT
  // =========================================

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearError();

    // =====================================
    // GET SELECTED METHOD
    // =====================================

    const selectedMethod = document.querySelector(
      'input[name="method"]:checked',
    )?.value;

    // =====================================
    // VALIDATE METHOD
    // =====================================

    if (!selectedMethod) {
      showError("Please select a verification method.");

      return;
    }

    // =====================================
    // LOADING STATE
    // =====================================

    continueButton.disabled = true;

    continueButton.classList.add("loading");

    if (continueText) {
      continueText.textContent = "Please wait...";
    }

    try {
      // ===================================
      // EMAIL OTP
      // ===================================

      if (selectedMethod === "email") {
        const response = await fetch("/api/login/send-email-otp", {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          credentials: "include",
        });

        const data = await response.json();

        console.log("Email OTP request completed.");

        // =================================
        // API ERROR
        // =================================

        if (!response.ok || !data.success) {
          showError(data.message || "Unable to send email OTP.");

          return;
        }

        // =================================
        // STORE EMAIL
        // =================================

        if (data.email) {
          sessionStorage.setItem("loginEmail", data.email);
        }

        // =================================
        // STORE CHALLENGE ID
        // =================================

        if (data.challengeId) {
          sessionStorage.setItem("loginEmailChallengeId", data.challengeId);
        }

        // =================================
        // STORE EXPIRY
        // =================================

        if (data.expiresAt) {
          sessionStorage.setItem("loginEmailOtpExpiresAt", data.expiresAt);
        }

        // =================================
        // OPEN EMAIL OTP PAGE
        // =================================

        window.location.href = "/login-email-otp.html";

        return;
      }

      // ===================================
      // SMS OTP
      // ===================================

      if (selectedMethod === "sms") {
        const response = await fetch("/api/login/send-sms-otp", {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          credentials: "include",
        });

        const data = await response.json();

        console.log("SMS OTP request completed.");

        // =================================
        // API ERROR
        // =================================

        if (!response.ok || !data.success) {
          showError(data.message || "Unable to send SMS OTP.");

          return;
        }

        // =================================
        // STORE SMS CHALLENGE
        // =================================

        if (data.challengeId) {
          sessionStorage.setItem("loginSmsChallengeId", data.challengeId);
        }

        // =================================
        // STORE SMS EXPIRY
        // =================================

        if (data.expiresAt) {
          sessionStorage.setItem("loginSmsOtpExpiresAt", data.expiresAt);
        }

        // =================================
        // STORE PHONE
        // =================================

        if (data.phone) {
          sessionStorage.setItem("loginPhone", data.phone);
        }

        // =================================
        // OPEN SMS OTP PAGE
        // =================================

        window.location.href = "/login-sms-otp.html";

        return;
      }

      // ===================================
      // AUTHENTICATOR
      // ===================================

      if (selectedMethod === "authenticator") {
        const response = await fetch("/api/login/authenticator-status", {
          method: "GET",
          credentials: "include",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          showError(data.message || "Authenticator is not available.");
          return;
        }

        if (!data.mfaEnabled) {
          showError("Authenticator is not configured for this account.");
          return;
        }

        window.location.href = "/login-authenticator-otp.html";
        return;
      }

      // ===================================
      // UNKNOWN METHOD
      // ===================================

      showError("Invalid verification method.");
    } catch (error) {
      // ===================================
      // NETWORK ERROR
      // ===================================

      console.error("Choose verification method error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      // ===================================
      // RESET LOADING
      // ===================================

      continueButton.disabled = false;

      continueButton.classList.remove("loading");

      if (continueText) {
        continueText.textContent = "Continue";
      }
    }
  });
});
