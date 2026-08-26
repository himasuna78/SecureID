document.addEventListener("DOMContentLoaded", () => {
  // =====================================================
  // ELEMENTS
  // =====================================================

  const form = document.getElementById("registerForm");

  const fullNameInput = document.getElementById("fullName");
  const emailInput = document.getElementById("email");
  const phoneInput = document.getElementById("phone");
  const passwordInput = document.getElementById("password");

  const termsInput = document.getElementById("terms");

  const togglePassword = document.getElementById("togglePassword");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const registerButton = document.getElementById("registerButton");

  const registerButtonText = document.getElementById("registerButtonText");

  // =====================================================
  // PASSWORD REQUIREMENTS
  // =====================================================

  const reqLength = document.getElementById("reqLength");

  const reqUppercase = document.getElementById("reqUppercase");

  const reqNumber = document.getElementById("reqNumber");

  const reqSpecial = document.getElementById("reqSpecial");

  // =====================================================
  // CHECK FORM
  // =====================================================

  if (!form) {
    console.error("registerForm not found.");
    return;
  }

  // =====================================================
  // PASSWORD REQUIREMENT UI
  // =====================================================

  function updateRequirement(element, valid) {
    if (!element) return;

    element.classList.toggle("valid", valid);
  }

  function updatePasswordRequirements(password) {
    const hasLength = password.length >= 8;

    const hasUppercase = /[A-Z]/.test(password);

    const hasNumber = /[0-9]/.test(password);

    const hasSpecial = /[^A-Za-z0-9]/.test(password);

    updateRequirement(reqLength, hasLength);

    updateRequirement(reqUppercase, hasUppercase);

    updateRequirement(reqNumber, hasNumber);

    updateRequirement(reqSpecial, hasSpecial);

    return hasLength && hasUppercase && hasNumber && hasSpecial;
  }

  // =====================================================
  // PASSWORD LIVE VALIDATION
  // =====================================================

  if (passwordInput) {
    passwordInput.addEventListener("input", () => {
      updatePasswordRequirements(passwordInput.value);

      // Remove old password error while typing
      if (errorMessage && errorMessage.classList.contains("show")) {
        errorMessage.classList.remove("show");
      }
    });
  }

  // =====================================================
  // SHOW / HIDE PASSWORD
  // =====================================================

  if (togglePassword && passwordInput) {
    togglePassword.addEventListener("click", () => {
      if (passwordInput.type === "password") {
        passwordInput.type = "text";

        togglePassword.textContent = "◉";

        togglePassword.setAttribute("aria-label", "Hide password");
      } else {
        passwordInput.type = "password";

        togglePassword.textContent = "◉";

        togglePassword.setAttribute("aria-label", "Show password");
      }
    });
  }

  // =====================================================
  // PHONE INPUT
  // =====================================================

  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      let value = phoneInput.value.replace(/\D/g, "");

      // Only 10 digits
      value = value.slice(0, 10);

      phoneInput.value = value;
    });
  }

  // =====================================================
  // ERROR MESSAGE
  // =====================================================

  function showError(message) {
    if (errorMessage) {
      errorMessage.textContent = message;

      errorMessage.classList.add("show");
    }

    if (successMessage) {
      successMessage.textContent = "";

      successMessage.classList.remove("show");
    }
  }

  // =====================================================
  // SUCCESS MESSAGE
  // =====================================================

  function showSuccess(message) {
    if (successMessage) {
      successMessage.textContent = message;

      successMessage.classList.add("show");
    }

    if (errorMessage) {
      errorMessage.textContent = "";

      errorMessage.classList.remove("show");
    }
  }

  // =====================================================
  // CLEAR MESSAGES
  // =====================================================

  function clearMessages() {
    if (errorMessage) {
      errorMessage.textContent = "";

      errorMessage.classList.remove("show");
    }

    if (successMessage) {
      successMessage.textContent = "";

      successMessage.classList.remove("show");
    }
  }

  // =====================================================
  // REGISTER FORM
  // =====================================================

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearMessages();

    // =================================================
    // GET VALUES
    // =================================================

    const fullName = fullNameInput.value.trim();

    const email = emailInput.value.trim();

    const phone = phoneInput.value.replace(/\D/g, "");

    const password = passwordInput.value;

    // =================================================
    // REQUIRED FIELDS
    // =================================================

    if (!fullName || !email || !phone || !password) {
      showError("Please fill in all fields.");

      return;
    }

    // =================================================
    // FULL NAME
    // =================================================

    if (fullName.length < 2) {
      showError("Full name must contain at least 2 characters.");

      fullNameInput.focus();

      return;
    }

    // =================================================
    // EMAIL
    // =================================================

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      showError("Please provide a valid email address.");

      emailInput.focus();

      return;
    }

    // =================================================
    // PHONE
    // =================================================

    if (phone.length !== 10) {
      showError("Please provide a valid 10-digit mobile number.");

      phoneInput.focus();

      return;
    }

    // =================================================
    // PASSWORD
    // =================================================

    const passwordValid = updatePasswordRequirements(password);

    if (!passwordValid) {
      showError(
        "Password must contain at least 8 characters, 1 uppercase letter, 1 number, and 1 special character.",
      );

      passwordInput.focus();

      return;
    }

    // =================================================
    // TERMS & CONDITIONS
    // =================================================

    if (!termsInput.checked) {
      showError("Please agree to the Terms & Conditions.");

      termsInput.focus();

      return;
    }

    // =================================================
    // LOADING STATE
    // =================================================

    registerButton.disabled = true;

    registerButton.classList.add("loading");

    registerButtonText.textContent = "Creating account...";

    try {
      // ===============================================
      // API REQUEST
      // ===============================================

      const response = await fetch("/api/register", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
        }),
      });

      // ===============================================
      // RESPONSE
      // ===============================================

      const data = await response.json();

      console.log("Registration response:", data);

      // ===============================================
      // REGISTRATION ERROR
      // ===============================================

      if (!response.ok || !data.success) {
        showError(data.message || "Unable to create your account.");

        return;
      }

      // ===============================================
      // SAVE REGISTRATION DATA
      // ===============================================

      if (data.userId) {
        sessionStorage.setItem("registrationUserId", data.userId);
      }

      sessionStorage.setItem("registrationEmail", email);

      sessionStorage.setItem("registrationMobile", phone);

      if (data.challengeId) {
        sessionStorage.setItem("emailChallengeId", data.challengeId);
      }

      if (data.expiresAt) {
        sessionStorage.setItem("emailOtpExpiresAt", data.expiresAt);
      }

      // ===============================================
      // SUCCESS
      // ===============================================

      showSuccess("Account created. Verify your email.");

      // ===============================================
      // REDIRECT TO EMAIL OTP
      // ===============================================

      setTimeout(() => {
        window.location.href = "/email-otp.html";
      }, 700);
    } catch (error) {
      console.error("Registration error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      // ===============================================
      // RESET BUTTON
      // ===============================================

      registerButton.disabled = false;

      registerButton.classList.remove("loading");

      registerButtonText.textContent = "Create Account";
    }
  });
});
