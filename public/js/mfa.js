document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("mfaLoginForm");

  const mfaCode = document.getElementById("mfaCode");

  const errorMessage = document.getElementById("errorMessage");

  const verifyButton = document.getElementById("verifyButton");

  const verifyButtonText = document.getElementById("verifyButtonText");

  const securityIcon = document.getElementById("securityIcon");

  // =====================================
  // SHOW ERROR
  // =====================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    mfaCode.classList.add("input-error");

    if (securityIcon) {
      securityIcon.classList.add("mfa-error");
    }
  }

  // =====================================
  // CLEAR ERROR
  // =====================================

  function clearError() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    mfaCode.classList.remove("input-error");

    if (securityIcon) {
      securityIcon.classList.remove("mfa-error");
    }
  }

  // =====================================
  // INPUT
  // =====================================

  mfaCode.addEventListener("input", () => {
    mfaCode.value = mfaCode.value.replace(/\D/g, "").slice(0, 6);

    clearError();
  });

  // =====================================
  // FORM SUBMIT
  // =====================================

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearError();

    const code = mfaCode.value.trim();

    // ===================================
    // VALIDATION
    // ===================================

    if (code.length !== 6) {
      showError("Please enter the complete 6-digit authentication code.");

      mfaCode.focus();

      return;
    }

    // ===================================
    // LOADING
    // ===================================

    verifyButton.disabled = true;

    verifyButton.classList.add("loading");

    verifyButtonText.textContent = "Verifying...";

    try {
      // ================================
      // API REQUEST
      // ================================

      const response = await fetch("/api/login/verify-mfa", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          code,
        }),
      });

      // ================================
      // RESPONSE
      // ================================

      const data = await response.json();

      console.log("Login MFA response:", data);

      // ================================
      // INVALID MFA
      // ================================

      if (!response.ok || !data.success) {
        showError(data.message || "Invalid authentication code.");

        mfaCode.value = "";

        mfaCode.focus();

        return;
      }

      // ================================
      // SUCCESS
      // ================================

      console.log("MFA verified successfully");

      sessionStorage.removeItem("mfaLoginUserId");

      window.location.href = "/profile.html";
    } catch (error) {
      console.error("MFA login error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      verifyButton.disabled = false;

      verifyButton.classList.remove("loading");

      verifyButtonText.textContent = "Verify & Continue";
    }
  });

  // =====================================
  // AUTO FOCUS
  // =====================================

  mfaCode.focus();
});
