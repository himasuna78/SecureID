document.addEventListener("DOMContentLoaded", async () => {
  const profileName = document.getElementById("profileName");

  const profileEmail = document.getElementById("profileEmail");

  const fullName = document.getElementById("fullName");

  const email = document.getElementById("email");

  const phone = document.getElementById("phone");

  const emailVerified = document.getElementById("emailVerified");

  const phoneVerified = document.getElementById("phoneVerified");

  const mfaStatus = document.getElementById("mfaStatus");

  const logoutButton = document.getElementById("logoutButton");

  const logoutButtonText = document.getElementById("logoutButtonText");

  const errorMessage = document.getElementById("errorMessage");

  // =========================================
  // LOAD PROFILE
  // =========================================

  try {
    const response = await fetch("/api/profile", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    console.log("Profile response:", data);

    // =======================================
    // NOT AUTHENTICATED
    // =======================================

    if (!response.ok || !data.success) {
      window.location.href = "/login.html";

      return;
    }

    // =======================================
    // USER DATA
    // =======================================

    const user = data.user;

    profileName.textContent = user.fullName || "User";

    profileEmail.textContent = user.email || "—";

    fullName.textContent = user.fullName || "—";

    email.textContent = user.email || "—";

    phone.textContent = user.phone || "—";

    // =======================================
    // EMAIL STATUS
    // =======================================

    if (user.emailVerified) {
      emailVerified.textContent = "✓ Verified";

      emailVerified.classList.add("verified");
    } else {
      emailVerified.textContent = "✕ Not verified";

      emailVerified.classList.remove("verified");
    }

    // =======================================
    // PHONE STATUS
    // =======================================

    if (user.phoneVerified) {
      phoneVerified.textContent = "✓ Verified";

      phoneVerified.classList.add("verified");
    } else {
      phoneVerified.textContent = "✕ Not verified";

      phoneVerified.classList.remove("verified");
    }

    // =======================================
    // MFA STATUS
    // =======================================

    if (user.mfaEnabled) {
      mfaStatus.textContent = "✓ Enabled";

      mfaStatus.classList.add("verified");
    } else {
      mfaStatus.textContent = "✕ Disabled";

      mfaStatus.classList.remove("verified");
    }
  } catch (error) {
    console.error("Profile loading error:", error);

    window.location.href = "/login.html";
  }

  // =========================================
  // LOGOUT
  // =========================================

  logoutButton.addEventListener("click", async () => {
    errorMessage.textContent = "";

    errorMessage.classList.remove("show");

    logoutButton.disabled = true;

    logoutButton.classList.add("loading");

    logoutButtonText.textContent = "Logging out...";

    try {
      const response = await fetch("/api/logout", {
        method: "POST",

        credentials: "include",

        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      console.log("Logout response:", data);

      if (!response.ok || !data.success) {
        errorMessage.textContent = data.message || "Logout failed.";

        errorMessage.classList.add("show");

        return;
      }

      // ===================================
      // CLEAR SESSION STORAGE
      // ===================================

      sessionStorage.removeItem("loginUserId");

      sessionStorage.removeItem("mfaLoginUserId");

      sessionStorage.removeItem("registrationUserId");

      sessionStorage.removeItem("registrationEmail");

      // ===================================
      // LOGIN PAGE
      // ===================================

      window.location.href = "/login.html";
    } catch (error) {
      console.error("Logout error:", error);

      errorMessage.textContent = "Unable to connect to the server.";

      errorMessage.classList.add("show");
    } finally {
      logoutButton.disabled = false;

      logoutButton.classList.remove("loading");

      logoutButtonText.textContent = "Logout";
    }
  });
});
