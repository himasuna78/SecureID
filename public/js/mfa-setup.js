document.addEventListener("DOMContentLoaded", () => {
  // =========================================
  // ELEMENTS
  // =========================================

  const qrContainer = document.getElementById("qrContainer");

  const setupKey = document.getElementById("setupKey");

  const copyKeyButton = document.getElementById("copyKeyButton");

  const mfaForm = document.getElementById("mfaForm");

  const mfaCode = document.getElementById("mfaCode");

  const verifyMfaButton = document.getElementById("verifyMfaButton");

  const verifyMfaButtonText = document.getElementById("verifyMfaButtonText");

  const errorMessage = document.getElementById("errorMessage");

  const successMessage = document.getElementById("successMessage");

  const codeError = document.getElementById("codeError");

  const mfaIcon = document.getElementById("mfaIcon");

  const inputLoader = document.getElementById("inputLoader");

  const codeInputWrapper = document.querySelector(".code-input-wrapper");

  const skipButton = document.getElementById("skipButton");

  // =========================================
  // CHECK ELEMENTS
  // =========================================

  if (
    !qrContainer ||
    !setupKey ||
    !mfaForm ||
    !mfaCode ||
    !errorMessage ||
    !successMessage
  ) {
    console.error("MFA setup page elements are missing.");

    return;
  }

  // =========================================
  // VERIFICATION STATE
  // =========================================

  let verifying = false;

  // =========================================
  // SHOW ERROR
  // =========================================

  function showError(message) {
    errorMessage.textContent = message;

    errorMessage.classList.add("show");

    successMessage.classList.remove("show");

    codeError.textContent = "";

    codeError.classList.remove("show");

    mfaIcon?.classList.remove("mfa-success");

    mfaIcon?.classList.add("mfa-error");
  }

  // =========================================
  // SHOW SUCCESS
  // =========================================

  function showSuccess(message) {
    successMessage.textContent = message;

    successMessage.classList.add("show");

    errorMessage.classList.remove("show");

    codeError.textContent = "";

    codeError.classList.remove("show");

    mfaIcon?.classList.remove("mfa-error");

    mfaIcon?.classList.add("mfa-success");
  }

  // =========================================
  // CLEAR MESSAGES
  // =========================================

  function clearMessages() {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    successMessage.textContent = "";

    successMessage.classList.remove("show");

    codeError.textContent = "";

    codeError.classList.remove("show");

    mfaIcon?.classList.remove("mfa-error", "mfa-success");

    mfaCode.classList.remove("input-error", "input-success");
  }

  // =========================================
  // LOAD MFA SETUP
  // =========================================

  async function loadMfaSetup() {
    clearMessages();

    qrContainer.innerHTML = `
      <div class="qr-placeholder">
        Generating QR code...
      </div>
    `;

    setupKey.textContent = "Generating...";

    try {
      const response = await fetch("/api/setup-mfa", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({}),
      });

      let data;

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      console.log("MFA setup response:", data);

      // =====================================
      // SERVER ERROR
      // =====================================

      if (!response.ok || !data.success) {
        qrContainer.innerHTML = `
          <div class="qr-placeholder">
            QR code unavailable
          </div>
        `;

        setupKey.textContent = "Unavailable";

        showError(data.message || "Unable to initialize MFA setup.");

        return;
      }

      // =====================================
      // QR CODE
      // =====================================

      if (data.qrCode) {
        const qrImage = document.createElement("img");

        qrImage.src = data.qrCode;

        qrImage.alt = "MFA setup QR code";

        qrImage.loading = "eager";

        qrContainer.innerHTML = "";

        qrContainer.appendChild(qrImage);
      } else {
        qrContainer.innerHTML = `
          <div class="qr-placeholder">
            QR code unavailable
          </div>
        `;
      }

      // =====================================
      // SETUP KEY
      // =====================================

      if (data.setupKey) {
        setupKey.textContent = data.setupKey;

        sessionStorage.setItem("mfaSetupKey", data.setupKey);
      } else {
        setupKey.textContent = "Unavailable";
      }
    } catch (error) {
      console.error("MFA setup error:", error);

      qrContainer.innerHTML = `
        <div class="qr-placeholder">
          Unable to load QR code
        </div>
      `;

      setupKey.textContent = "Unavailable";

      showError("Unable to connect to the server. Please try again.");
    }
  }

  // =========================================
  // COPY SETUP KEY
  // =========================================

  if (copyKeyButton) {
    copyKeyButton.addEventListener("click", async () => {
      const key = setupKey.textContent.trim();

      if (!key || key === "Unavailable" || key === "Generating...") {
        return;
      }

      try {
        await navigator.clipboard.writeText(key);

        copyKeyButton.textContent = "Copied!";

        copyKeyButton.classList.add("copied");

        setTimeout(() => {
          copyKeyButton.textContent = "Copy";

          copyKeyButton.classList.remove("copied");
        }, 1500);
      } catch (error) {
        console.error("Copy setup key error:", error);

        showError("Unable to copy the setup key.");
      }
    });
  }

  // =========================================
  // GET CODE
  // =========================================

  function getCode() {
    return mfaCode.value.replace(/\D/g, "").slice(0, 6);
  }

  // =========================================
  // VERIFY MFA
  // =========================================

  async function verifyMfa() {
    if (verifying) {
      return;
    }

    const code = getCode();

    // =====================================
    // VALIDATION
    // =====================================

    if (code.length !== 6) {
      return;
    }

    // =====================================
    // START VERIFYING
    // =====================================

    verifying = true;

    clearMessages();

    mfaCode.classList.remove("input-error", "input-success");

    if (codeInputWrapper) {
      codeInputWrapper.classList.add("verifying");
    }

    if (inputLoader) {
      inputLoader.style.display = "block";
    }

    mfaCode.disabled = true;

    try {
      const response = await fetch("/api/verify-mfa", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({
          code,
        }),
      });

      let data;

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      console.log("MFA verification response:", data);

      // =====================================
      // INVALID CODE
      // =====================================

      if (!response.ok || !data.success) {
        showError(data.message || "Invalid MFA code. Please try again.");

        mfaCode.classList.add("input-error");

        mfaCode.value = "";

        mfaCode.disabled = false;

        mfaCode.focus();

        return;
      }

      // =====================================
      // SUCCESS
      // =====================================

      mfaCode.classList.add("input-success");

      showSuccess("MFA enabled successfully!");

      // Prevent more input

      mfaCode.disabled = true;

      // Remove temporary setup data

      sessionStorage.removeItem("mfaSetupKey");

      // =====================================
      // REDIRECT
      // =====================================

      setTimeout(() => {
        window.location.href = "/success.html";
      }, 1200);
    } catch (error) {
      console.error("MFA verification error:", error);

      showError("Unable to connect to the server. Please try again.");

      mfaCode.disabled = false;

      mfaCode.focus();
    } finally {
      verifying = false;

      if (codeInputWrapper) {
        codeInputWrapper.classList.remove("verifying");
      }

      if (inputLoader) {
        inputLoader.style.display = "none";
      }

      if (!successMessage.classList.contains("show")) {
        mfaCode.disabled = false;
      }
    }
  }

  // =========================================
  // MFA CODE INPUT
  // =========================================

  mfaCode.addEventListener("input", () => {
    clearMessages();

    mfaCode.classList.remove("input-error", "input-success");

    // Only numbers

    mfaCode.value = mfaCode.value.replace(/\D/g, "").slice(0, 6);

    // =====================================
    // AUTOMATIC VERIFICATION
    // =====================================

    if (mfaCode.value.length === 6) {
      verifyMfa();
    }
  });

  // =========================================
  // FORM SUBMIT
  // =========================================

  mfaForm.addEventListener("submit", (event) => {
    event.preventDefault();

    verifyMfa();
  });

  // =========================================
  // PASTE CODE
  // =========================================

  mfaCode.addEventListener("paste", (event) => {
    event.preventDefault();

    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);

    mfaCode.value = pasted;

    clearMessages();

    if (pasted.length === 6) {
      verifyMfa();
    } else {
      mfaCode.focus();
    }
  });

  // =========================================
  // SKIP MFA
  // =========================================

  if (skipButton) {
    skipButton.addEventListener("click", () => {
      const confirmed = window.confirm(
        "Are you sure you want to set up MFA later?",
      );

      if (!confirmed) {
        return;
      }

      sessionStorage.removeItem("mfaSetupKey");

      window.location.href = "/profile.html";
    });
  }

  // =========================================
  // AUTO FOCUS
  // =========================================

  setTimeout(() => {
    mfaCode.focus();
  }, 300);

  // =========================================
  // START
  // =========================================

  loadMfaSetup();
});
