document.addEventListener("DOMContentLoaded", () => {
  const loginButton = document.getElementById("loginButton");

  loginButton.addEventListener("click", () => {
    /*
     * Clear temporary registration data.
     *
     * This does NOT log out the user because
     * registration does not create an
     * authenticated session.
     */

    sessionStorage.removeItem("registrationChallengeId");

    sessionStorage.removeItem("registrationEmail");

    sessionStorage.removeItem("registrationUserId");

    sessionStorage.removeItem("emailVerified");

    sessionStorage.removeItem("mobileVerified");

    window.location.href = "/login.html";
  });
});
