const express = require("express");

const router = express.Router();

// =========================================
// CONTROLLERS
// =========================================

const authMiddleware = require("../middleware/authMiddleware");

const {
  register,
  verifyEmailOtp,
  resendEmailOtp,

  sendMobileOtp,
  verifyMobileOtp,
  resendMobileOtp,

  setupMfa,
  verifyMfa,

  login,
  sendLoginEmailOtp,
  sendLoginSmsOtp,
  verifyLoginMfa,
  verifyLoginEmailOtp,
  verifyLoginSmsOtp,
  getAuthenticatorStatus,
  selectLoginAuthenticator,
  profile,

  logout,
} = require("../controllers/authController");

// =========================================
// RATE LIMITERS
// =========================================

const { loginLimiter, otpLimiter } = require("../middleware/rateLimiter");

// =========================================
// REGISTRATION
// =========================================

router.post("/register", register);

// =========================================
// EMAIL OTP
// =========================================

// Verify email OTP
router.post("/verify-email-otp", otpLimiter, verifyEmailOtp);

// Resend email OTP
router.post("/resend-email-otp", otpLimiter, resendEmailOtp);

// =========================================
// MOBILE OTP
// =========================================

// Send mobile OTP
router.post("/send-mobile-otp", otpLimiter, sendMobileOtp);

// Verify mobile OTP
router.post("/verify-mobile-otp", otpLimiter, verifyMobileOtp);

// Resend mobile OTP
router.post("/resend-mobile-otp", otpLimiter, resendMobileOtp);

// =========================================
// MFA SETUP
// =========================================

// Generate MFA secret + QR code
router.post("/setup-mfa", setupMfa);

router.post("/verify-mfa", otpLimiter, verifyMfa);

// =========================================
// LOGIN
// =========================================

// Login with email + password
router.post("/login", loginLimiter, login);

// =========================================
// LOGIN MFA - CHOOSE METHOD
// =========================================

// Send OTP to verified email
router.post("/login/send-email-otp", otpLimiter, sendLoginEmailOtp);

// Send OTP to verified mobile
router.post("/login/send-sms-otp", otpLimiter, sendLoginSmsOtp);

// =========================================
// LOGIN EMAIL OTP
// =========================================

router.post("/login/verify-email-otp", otpLimiter, verifyLoginEmailOtp);

router.post("/login/verify-sms-otp", otpLimiter, verifyLoginSmsOtp);

/// =========================================
// LOGIN MFA
// =========================================

// Check whether authenticator is enabled
router.get("/login/authenticator-status", getAuthenticatorStatus);

router.post(
  "/login/select-authenticator",
  otpLimiter,
  selectLoginAuthenticator,
);

// Verify authenticator code during login
router.post("/login/verify-mfa", otpLimiter, verifyLoginMfa);
// =========================================
// PROFILE
// =========================================

router.get("/profile", authMiddleware, profile);

// =========================================
// LOGOUT
// =========================================

router.post("/logout", logout);

// =========================================
// EXPORT ROUTER
// =========================================

module.exports = router;
