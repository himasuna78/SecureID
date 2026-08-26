// =========================================
// REGISTRATION FLOW GUARD
// =========================================

function requireRegistrationStep(requiredStep) {
  return (req, res, next) => {
    const registrationStep = req.session.registrationStep;

    // No registration flow started
    if (!registrationStep) {
      return res.redirect("/");
    }

    // User is trying to access the wrong step
    if (registrationStep !== requiredStep) {
      return res.redirect("/");
    }

    next();
  };
}

// =========================================
// LOGIN FLOW GUARD
// =========================================

function requireLoginStep(requiredStep) {
  return (req, res, next) => {
    const loginStep = req.session.loginStep;

    // No login flow started
    if (!loginStep) {
      return res.redirect("/login.html");
    }

    // A page can optionally allow several states. This is useful for
    // returning from an OTP screen to the method-selection screen.
    const allowedSteps = Array.isArray(requiredStep)
      ? requiredStep
      : [requiredStep];

    if (!allowedSteps.includes(loginStep)) {
      return res.redirect("/login.html");
    }

    next();
  };
}

// =========================================
// AUTHENTICATED USER GUARD
// =========================================

function requireAuthenticated(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/login.html");
  }

  next();
}

// =========================================
// EXPORT
// =========================================

module.exports = {
  requireRegistrationStep,
  requireLoginStep,
  requireAuthenticated,
};
