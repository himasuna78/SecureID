document.addEventListener("DOMContentLoaded", () => {
  // =========================================
  // ELEMENTS
  // =========================================

  const form = document.getElementById("loginForm");

  const emailInput = document.getElementById("email");

  const passwordInput = document.getElementById("password");

  const emailWrapper = document.getElementById("emailWrapper");

  const passwordWrapper = document.getElementById("passwordWrapper");

  const mobileLogo = document.getElementById("mobileLogo");

  const brandIcon = document.getElementById("brandIcon");

  const togglePassword = document.getElementById("togglePassword");

  const errorMessage = document.getElementById("errorMessage");

  const loginButton = document.getElementById("loginButton");

  const loginButtonText = document.getElementById("loginButtonText");

  const googleButton = document.getElementById("googleButton");

  const forgotPassword = document.getElementById("forgotPassword");

  // =========================================
  // PASSWORD SHOW / HIDE
  // =========================================

  if (togglePassword) {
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

  // =========================================
  // SHOW ERROR MESSAGE
  // =========================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");
  }

  // =========================================
  // CLEAR ERROR MESSAGE
  // =========================================

  function clearError() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");
  }

  // =========================================
  // EMAIL ERROR
  // =========================================

  function markEmailError() {
    emailWrapper.classList.add("field-error");
  }

  function clearEmailError() {
    emailWrapper.classList.remove("field-error");
  }

  // =========================================
  // PASSWORD ERROR
  // =========================================

  function markPasswordError() {
    passwordWrapper.classList.add("field-error");
  }

  function clearPasswordError() {
    passwordWrapper.classList.remove("field-error");
  }

  // =========================================
  // CLEAR ALL ERROR STATES
  // =========================================

  function clearFieldErrors() {
    clearEmailError();

    clearPasswordError();
  }

  // =========================================
  // CLEAR SHIELD ERROR
  // =========================================

  function clearShieldError() {
    if (mobileLogo) {
      mobileLogo.classList.remove("error-state");
    }

    if (brandIcon) {
      brandIcon.classList.remove("error-state");
    }
  }

  // =========================================
  // SHOW INVALID CREDENTIALS
  // =========================================

  function showInvalidCredentials() {
    // Red email input

    markEmailError();

    // Red password input

    markPasswordError();

    // Red mobile shield

    if (mobileLogo) {
      mobileLogo.classList.add("error-state");
    }

    // Red desktop shield

    if (brandIcon) {
      brandIcon.classList.add("error-state");
    }

    // Error message below password

    showError("Invalid email or password. Please try again.");
  }

  // =========================================
  // EMAIL INPUT
  // =========================================

  emailInput.addEventListener("input", () => {
    clearEmailError();

    clearError();

    clearShieldError();
  });

  // =========================================
  // PASSWORD INPUT
  // =========================================

  passwordInput.addEventListener("input", () => {
    clearPasswordError();

    clearError();

    clearShieldError();
  });

  // =========================================
  // LOGIN FORM
  // =========================================

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Clear previous error

    clearError();

    clearFieldErrors();

    clearShieldError();

    // =====================================
    // GET VALUES
    // =====================================

    const email = emailInput.value.trim().toLowerCase();

    const password = passwordInput.value;

    // =====================================
    // CLIENT VALIDATION
    // =====================================

    if (!email && !password) {
      markEmailError();

      markPasswordError();

      showError("Please enter your email and password.");

      emailInput.focus();

      return;
    }

    if (!email) {
      markEmailError();

      showError("Please enter your email.");

      emailInput.focus();

      return;
    }

    if (!password) {
      markPasswordError();

      showError("Please enter your password.");

      passwordInput.focus();

      return;
    }

    // =====================================
    // LOADING
    // =====================================

    loginButton.disabled = true;

    loginButton.classList.add("loading");

    loginButtonText.textContent = "Signing in...";

    try {
      // ===================================
      // SEND LOGIN REQUEST
      // ===================================

      const response = await fetch("/api/login", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          email,
          password,
        }),
      });

      // ===================================
      // READ RESPONSE
      // ===================================

      const data = await response.json();

      console.log("Login response:", data);

      // ===================================
      // INVALID LOGIN
      // ===================================

      if (!response.ok || !data.success) {
        showInvalidCredentials();

        passwordInput.focus();

        return;
      }

      // ===================================
      // MFA / VERIFICATION REQUIRED
      // ===================================

      if (data.verificationRequired === true) {
        console.log("Password verified. Choose verification method.");

        /*
         * The backend already stores
         * the temporary login user in
         * req.session.mfaUserId.
         *
         * userId is only optional
         * frontend information.
         */

        if (data.userId) {
          sessionStorage.setItem("loginVerificationUserId", data.userId);
        }

        // Go to verification method

        window.location.href = "/choose-method.html";

        return;
      }

      // ===================================
      // UNEXPECTED RESPONSE
      // ===================================

      showError("Unexpected login response.");
    } catch (error) {
      // ===================================
      // NETWORK ERROR
      // ===================================

      console.error("Login error:", error);

      showError("Unable to connect to the server. Please try again.");
    } finally {
      // ===================================
      // RESET LOADING
      // ===================================

      loginButton.disabled = false;

      loginButton.classList.remove("loading");

      loginButtonText.textContent = "Login";
    }
  });

  // =========================================
  // FORGOT PASSWORD
  // =========================================

  if (forgotPassword) {
    forgotPassword.addEventListener("click", (event) => {
      event.preventDefault();

      alert("Password recovery will be added next.");
    });
  }

  // =========================================
  // GOOGLE LOGIN
  // =========================================

  if (googleButton) {
    googleButton.addEventListener("click", () => {
      alert("Google authentication will be added later.");
    });
  }
});
