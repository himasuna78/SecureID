const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const bcrypt = require("bcryptjs");
const validator = require("validator");

const User = require("../models/User");
const OTPChallenge = require("../models/OTPChallenge");

const {
  createOtpChallenge,
  resendOtpChallenge,
} = require("../services/otpService");

const MAX_LOGIN_ATTEMPTS = 50;
const LOGIN_LOCK_MINUTES = 15;

// ============================================================
// HELPER: SAVE SESSION
// ============================================================

function saveSession(req, res, successResponse) {
  return req.session.save((err) => {
    if (err) {
      console.error("Session save error:", err);

      return res.status(500).json({
        success: false,
        message: "Unable to save authentication session.",
      });
    }

    return res.status(200).json(successResponse);
  });
}

// ============================================================
// REGISTRATION
// ============================================================

const register = async (req, res) => {
  try {
    const { fullName, email, phone, password } = req.body;

    // -----------------------------
    // VALIDATION
    // -----------------------------

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    const cleanName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, "");

    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Full name must contain at least 2 characters.",
      });
    }

    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    if (cleanPhone.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number.",
      });
    }

    // -----------------------------
    // EXISTING USER
    // -----------------------------

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { phone: cleanPhone }],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email or phone number is already registered.",
      });
    }

    // -----------------------------
    // HASH PASSWORD
    // -----------------------------

    const passwordHash = await bcrypt.hash(password, 12);

    // -----------------------------
    // CREATE USER
    // -----------------------------

    const user = await User.create({
      fullName: cleanName,
      email: normalizedEmail,
      phone: cleanPhone,
      password: passwordHash,
      emailVerified: false,
      phoneVerified: false,
      mfaEnabled: false,
      mfaSecret: null,
    });

    // -----------------------------
    // CREATE EMAIL OTP
    // -----------------------------

    const challenge = await createOtpChallenge(user._id, "email");

    // -----------------------------
    // REGISTRATION SESSION
    // -----------------------------

    req.session.registrationUserId = user._id.toString();

    req.session.registrationPending = true;

    // IMPORTANT:
    // This is used by flowGuard.js
    req.session.registrationStep = "emailOtp";

    // User is NOT authenticated.
    req.session.authenticated = false;

    delete req.session.userId;

    return req.session.save((err) => {
      if (err) {
        console.error("Registration session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start registration session.",
        });
      }

      return res.status(201).json({
        success: true,
        message: "Registration started. Verify your email.",
        userId: user._id.toString(),
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
      });
    });
  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY REGISTRATION EMAIL OTP
// ============================================================

const verifyEmailOtp = async (req, res) => {
  try {
    const { challengeId, otp } = req.body;

    // -----------------------------
    // SESSION CHECK
    // -----------------------------

    if (
      !req.session ||
      !req.session.registrationPending ||
      !req.session.registrationUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    // -----------------------------
    // FLOW CHECK
    // -----------------------------

    if (req.session.registrationStep !== "emailOtp") {
      return res.status(403).json({
        success: false,
        message: "Invalid registration step.",
      });
    }

    // -----------------------------
    // INPUT
    // -----------------------------

    if (!challengeId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Challenge ID and OTP are required.",
      });
    }

    const userId = req.session.registrationUserId;

    // -----------------------------
    // FIND CHALLENGE
    // -----------------------------

    const challenge = await OTPChallenge.findOne({
      challengeId,
      channel: "email",
      userId,
    });

    if (!challenge) {
      return res.status(404).json({
        success: false,
        message: "OTP challenge not found.",
      });
    }

    if (challenge.verified) {
      return res.status(400).json({
        success: false,
        message: "OTP has already been used.",
      });
    }

    if (new Date() > challenge.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired.",
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts reached. Please request a new OTP.",
      });
    }

    // -----------------------------
    // VERIFY OTP
    // -----------------------------

    const isValid = await bcrypt.compare(otp.toString(), challenge.otpHash);

    if (!isValid) {
      challenge.attempts += 1;

      await challenge.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        attemptsRemaining: challenge.maxAttempts - challenge.attempts,
      });
    }

    // -----------------------------
    // MARK VERIFIED
    // -----------------------------

    challenge.verified = true;

    await challenge.save();

    // -----------------------------
    // FIND USER
    // -----------------------------

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.emailVerified = true;

    await user.save();

    // -----------------------------
    // CREATE SMS OTP
    // -----------------------------

    const mobileChallenge = await createOtpChallenge(user._id, "sms");

    // -----------------------------
    // MOVE REGISTRATION FLOW
    // -----------------------------

    req.session.registrationStep = "smsOtp";

    return req.session.save((err) => {
      if (err) {
        console.error("Email verification session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to continue registration.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Email verified successfully.",
        nextStep: "mobile-verification",
        userId: user._id.toString(),
        mobileChallengeId: mobileChallenge.challengeId,
        mobileOtpExpiresAt: mobileChallenge.expiresAt,
      });
    });
  } catch (error) {
    console.error("Email OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// RESEND REGISTRATION EMAIL OTP
// ============================================================

const resendEmailOtp = async (req, res) => {
  try {
    // IMPORTANT:
    // Do NOT trust userId from req.body.
    // Get it from the server-side session.

    if (
      !req.session ||
      !req.session.registrationPending ||
      !req.session.registrationUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    if (req.session.registrationStep !== "emailOtp") {
      return res.status(403).json({
        success: false,
        message: "Email verification is not the current registration step.",
      });
    }

    const userId = req.session.registrationUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified.",
      });
    }

    const challenge = await resendOtpChallenge(user._id, "email");

    return res.status(201).json({
      success: true,
      message: "New email OTP sent successfully.",
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
    });
  } catch (error) {
    console.error("Resend email OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// SEND REGISTRATION SMS OTP
// ============================================================

const sendMobileOtp = async (req, res) => {
  try {
    if (
      !req.session ||
      !req.session.registrationPending ||
      !req.session.registrationUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    if (req.session.registrationStep !== "smsOtp") {
      return res.status(403).json({
        success: false,
        message: "Mobile verification is not the current step.",
      });
    }

    const userId = req.session.registrationUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email must be verified first.",
      });
    }

    if (user.phoneVerified) {
      return res.status(400).json({
        success: false,
        message: "Phone number is already verified.",
      });
    }

    const challenge = await createOtpChallenge(user._id, "sms");

    return res.status(201).json({
      success: true,
      message: "SMS OTP sent successfully.",
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
    });
  } catch (error) {
    console.error("Mobile OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY REGISTRATION SMS OTP
// ============================================================

const verifyMobileOtp = async (req, res) => {
  try {
    const { challengeId, otp } = req.body;

    if (
      !req.session ||
      !req.session.registrationPending ||
      !req.session.registrationUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    if (req.session.registrationStep !== "smsOtp") {
      return res.status(403).json({
        success: false,
        message: "Invalid registration step.",
      });
    }

    if (!challengeId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Challenge ID and OTP are required.",
      });
    }

    const userId = req.session.registrationUserId;

    const challenge = await OTPChallenge.findOne({
      challengeId,
      channel: "sms",
      userId,
    });

    if (!challenge) {
      return res.status(404).json({
        success: false,
        message: "OTP challenge not found.",
      });
    }

    if (challenge.verified) {
      return res.status(400).json({
        success: false,
        message: "OTP has already been used.",
      });
    }

    if (new Date() > challenge.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired.",
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts reached. Please request a new OTP.",
      });
    }

    const isValid = await bcrypt.compare(otp.toString(), challenge.otpHash);

    if (!isValid) {
      challenge.attempts += 1;

      await challenge.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        attemptsRemaining: challenge.maxAttempts - challenge.attempts,
      });
    }

    challenge.verified = true;

    await challenge.save();

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.phoneVerified = true;

    await user.save();

    // -----------------------------
    // START MFA SETUP
    // -----------------------------

    req.session.mfaSetupUserId = user._id.toString();

    req.session.mfaSetupPending = true;

    req.session.registrationStep = "mfaSetup";

    req.session.authenticated = false;

    delete req.session.userId;

    return req.session.save((err) => {
      if (err) {
        console.error("MFA setup session save error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start MFA setup.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Mobile number verified successfully.",
        nextStep: "mfa-setup",
      });
    });
  } catch (error) {
    console.error("Mobile OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// RESEND REGISTRATION SMS OTP
// ============================================================

const resendMobileOtp = async (req, res) => {
  try {
    if (
      !req.session ||
      !req.session.registrationPending ||
      !req.session.registrationUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    if (req.session.registrationStep !== "smsOtp") {
      return res.status(403).json({
        success: false,
        message: "Mobile verification is not the current step.",
      });
    }

    const userId = req.session.registrationUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email must be verified first.",
      });
    }

    if (user.phoneVerified) {
      return res.status(400).json({
        success: false,
        message: "Phone number is already verified.",
      });
    }

    const challenge = await resendOtpChallenge(user._id, "sms");

    return res.status(201).json({
      success: true,
      message: "New mobile OTP sent successfully.",
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
    });
  } catch (error) {
    console.error("Resend mobile OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// MFA SETUP
// ============================================================

const setupMfa = async (req, res) => {
  try {
    if (
      !req.session ||
      !req.session.mfaSetupPending ||
      !req.session.mfaSetupUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "MFA setup session expired. Please start registration again.",
      });
    }

    if (req.session.registrationStep !== "mfaSetup") {
      return res.status(403).json({
        success: false,
        message: "Invalid registration step.",
      });
    }

    const userId = req.session.mfaSetupUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.emailVerified || !user.phoneVerified) {
      return res.status(400).json({
        success: false,
        message: "Email and mobile must be verified first.",
      });
    }

    if (user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: "MFA is already enabled.",
      });
    }

    let secret;

    // Reuse secret if setup page refreshes.
    if (user.mfaSecret) {
      secret = {
        base32: user.mfaSecret,
        otpauth_url:
          `otpauth://totp/SecureID:${encodeURIComponent(user.email)}` +
          `?secret=${user.mfaSecret}&issuer=SecureID`,
      };
    } else {
      secret = speakeasy.generateSecret({
        name: `SecureID:${user.email}`,
        issuer: "SecureID",
        length: 20,
      });

      user.mfaSecret = secret.base32;

      await user.save();
    }

    const qrCode = await QRCode.toDataURL(secret.otpauth_url);

    return res.status(200).json({
      success: true,
      message: "MFA setup initiated.",
      qrCode,
      setupKey: secret.base32,
    });
  } catch (error) {
    console.error("MFA setup error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY MFA DURING REGISTRATION
// ============================================================

const verifyMfa = async (req, res) => {
  try {
    if (
      !req.session ||
      !req.session.mfaSetupPending ||
      !req.session.mfaSetupUserId
    ) {
      return res.status(401).json({
        success: false,
        message: "MFA setup session expired. Please start registration again.",
      });
    }

    if (req.session.registrationStep !== "mfaSetup") {
      return res.status(403).json({
        success: false,
        message: "Invalid registration step.",
      });
    }

    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: "MFA code is required.",
      });
    }

    const cleanCode = code.toString().replace(/\D/g, "");

    if (cleanCode.length !== 6) {
      return res.status(400).json({
        success: false,
        message: "MFA code must contain 6 digits.",
      });
    }

    const userId = req.session.mfaSetupUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.emailVerified || !user.phoneVerified) {
      return res.status(400).json({
        success: false,
        message: "Email and mobile must be verified first.",
      });
    }

    if (!user.mfaSecret) {
      return res.status(400).json({
        success: false,
        message: "MFA setup has not been initiated.",
      });
    }

    if (user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: "MFA is already enabled.",
      });
    }

    const verified = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: "base32",
      token: cleanCode,
      window: 1,
    });

    if (!verified) {
      return res.status(400).json({
        success: false,
        message: "Invalid MFA code.",
      });
    }

    user.mfaEnabled = true;

    await user.save();

    // -----------------------------
    // REGISTRATION COMPLETE
    // -----------------------------

    delete req.session.registrationUserId;
    delete req.session.registrationPending;
    delete req.session.registrationStep;

    delete req.session.mfaSetupUserId;
    delete req.session.mfaSetupPending;

    delete req.session.userId;

    req.session.authenticated = false;
    req.session.registrationComplete = true;

    return req.session.save((err) => {
      if (err) {
        console.error("MFA cleanup error:", err);

        return res.status(500).json({
          success: false,
          message: "MFA was enabled, but session cleanup failed.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "MFA enabled successfully. Please login.",
        nextStep: "registration-success",
      });
    });
  } catch (error) {
    console.error("MFA verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// LOGIN
// ============================================================

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
      const seconds = Math.ceil(
        (user.accountLockedUntil.getTime() - Date.now()) / 1000,
      );

      return res.status(423).json({
        success: false,
        message: `Account temporarily locked. Please try again in ${seconds} seconds.`,
      });
    }

    // Automatically clear an expired lock.
    if (user.accountLockedUntil && user.accountLockedUntil <= new Date()) {
      user.accountLockedUntil = null;
      user.failedLoginAttempts = 0;
      await user.save();
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.accountLockedUntil = new Date(
          Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000,
        );

        await user.save();

        return res.status(423).json({
          success: false,
          message: `Too many failed login attempts. Account locked for ${LOGIN_LOCK_MINUTES} minutes.`,
        });
      }

      await user.save();

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
        attemptsRemaining: MAX_LOGIN_ATTEMPTS - user.failedLoginAttempts,
      });
    }

    // Successful password verification resets the failed-login counter.
    user.failedLoginAttempts = 0;
    user.accountLockedUntil = null;
    await user.save();

    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email first.",
      });
    }

    if (!user.phoneVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your mobile number first.",
      });
    }

    // -----------------------------
    // TEMPORARY LOGIN SESSION
    // -----------------------------

    req.session.mfaUserId = user._id.toString();

    req.session.mfaPending = true;
    req.session.mfaAttempts = 0;

    req.session.loginStep = "chooseMethod";

    req.session.authenticated = false;

    delete req.session.userId;

    return req.session.save((err) => {
      if (err) {
        console.error("Login session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start verification.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Password verified. Choose a verification method.",
        verificationRequired: true,
        userId: user._id.toString(),

        methods: {
          email: true,
          sms: true,
          authenticator: user.mfaEnabled === true,
        },
      });
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// LOGIN - SEND EMAIL OTP
// ============================================================

const sendLoginEmailOtp = async (req, res) => {
  try {
    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (!["chooseMethod", "emailOtp", "smsOtp", "authenticator"].includes(req.session.loginStep)) {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const userId = req.session.mfaUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is not verified.",
      });
    }

    const challenge = await createOtpChallenge(user._id, "email");

    req.session.loginStep = "emailOtp";

    return req.session.save((err) => {
      if (err) {
        console.error("Email OTP login session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start email verification.",
        });
      }

      return res.status(201).json({
        success: true,
        message: "Email OTP sent successfully.",
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        email: user.email,
      });
    });
  } catch (error) {
    console.error("Login email OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// LOGIN - SEND SMS OTP
// ============================================================

const sendLoginSmsOtp = async (req, res) => {
  try {
    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (!["chooseMethod", "emailOtp", "smsOtp", "authenticator"].includes(req.session.loginStep)) {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const userId = req.session.mfaUserId;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.phoneVerified) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is not verified.",
      });
    }

    const challenge = await createOtpChallenge(user._id, "sms");

    const maskedPhone =
      user.phone && user.phone.length > 4
        ? `${"*".repeat(user.phone.length - 4)}${user.phone.slice(-4)}`
        : user.phone;

    req.session.loginStep = "smsOtp";

    return req.session.save((err) => {
      if (err) {
        console.error("SMS OTP login session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start SMS verification.",
        });
      }

      return res.status(201).json({
        success: true,
        message: "SMS OTP sent successfully.",
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        phone: maskedPhone,
      });
    });
  } catch (error) {
    console.error("Login SMS OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY LOGIN EMAIL OTP
// ============================================================

const verifyLoginEmailOtp = async (req, res) => {
  try {
    const { challengeId, otp } = req.body;

    if (!challengeId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Challenge ID and OTP are required.",
      });
    }

    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (req.session.loginStep !== "emailOtp") {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const challenge = await OTPChallenge.findOne({
      challengeId,
      channel: "email",
      userId: req.session.mfaUserId,
    });

    if (!challenge) {
      return res.status(404).json({
        success: false,
        message: "OTP challenge not found.",
      });
    }

    if (challenge.verified) {
      return res.status(400).json({
        success: false,
        message: "OTP has already been used.",
      });
    }

    if (new Date() > challenge.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired.",
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts reached.",
      });
    }

    const isValid = await bcrypt.compare(otp.toString(), challenge.otpHash);

    if (!isValid) {
      challenge.attempts += 1;

      await challenge.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        attemptsRemaining: challenge.maxAttempts - challenge.attempts,
      });
    }

    challenge.verified = true;

    await challenge.save();

    const user = await User.findById(req.session.mfaUserId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // -----------------------------
    // AUTHENTICATE
    // -----------------------------

    req.session.userId = user._id.toString();

    req.session.authenticated = true;

    delete req.session.mfaUserId;
    delete req.session.mfaPending;
    delete req.session.mfaAttempts;
    delete req.session.loginStep;

    return req.session.save((err) => {
      if (err) {
        console.error("Login email session save error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to create login session.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Email OTP verified. Login successful.",
        userId: user._id.toString(),
      });
    });
  } catch (error) {
    console.error("Login email OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY LOGIN SMS OTP
// ============================================================

const verifyLoginSmsOtp = async (req, res) => {
  try {
    const { challengeId, otp } = req.body;

    if (!challengeId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Challenge ID and OTP are required.",
      });
    }

    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (req.session.loginStep !== "smsOtp") {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const challenge = await OTPChallenge.findOne({
      challengeId,
      channel: "sms",
      userId: req.session.mfaUserId,
    });

    if (!challenge) {
      return res.status(404).json({
        success: false,
        message: "OTP challenge not found.",
      });
    }

    if (challenge.verified) {
      return res.status(400).json({
        success: false,
        message: "OTP has already been used.",
      });
    }

    if (new Date() > challenge.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired.",
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts reached.",
      });
    }

    const isValid = await bcrypt.compare(otp.toString(), challenge.otpHash);

    if (!isValid) {
      challenge.attempts += 1;

      await challenge.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        attemptsRemaining: challenge.maxAttempts - challenge.attempts,
      });
    }

    challenge.verified = true;

    await challenge.save();

    const user = await User.findById(req.session.mfaUserId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.phoneVerified) {
      return res.status(403).json({
        success: false,
        message: "Mobile number is not verified.",
      });
    }

    req.session.userId = user._id.toString();

    req.session.authenticated = true;

    delete req.session.mfaUserId;
    delete req.session.mfaPending;
    delete req.session.mfaAttempts;
    delete req.session.loginStep;

    return req.session.save((err) => {
      if (err) {
        console.error("Login SMS session save error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to create login session.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "SMS OTP verified. Login successful.",
        userId: user._id.toString(),
      });
    });
  } catch (error) {
    console.error("Login SMS OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// AUTHENTICATOR STATUS
// ============================================================

const getAuthenticatorStatus = async (req, res) => {
  try {
    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (!["chooseMethod", "emailOtp", "smsOtp", "authenticator"].includes(req.session.loginStep)) {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const user = await User.findById(req.session.mfaUserId).select(
      "mfaEnabled",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      mfaEnabled: user.mfaEnabled === true,
      message: user.mfaEnabled
        ? "Authenticator is available."
        : "Authenticator is not configured for this account.",
    });
  } catch (error) {
    console.error("Authenticator status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to check authenticator status.",
    });
  }
};

// ============================================================
// SELECT AUTHENTICATOR LOGIN METHOD
// ============================================================

const selectLoginAuthenticator = async (req, res) => {
  try {
    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "Login verification session expired. Please login again.",
      });
    }

    if (!["chooseMethod", "emailOtp", "smsOtp", "authenticator"].includes(req.session.loginStep)) {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const user = await User.findById(req.session.mfaUserId).select(
      "mfaEnabled mfaSecret",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      return res.status(400).json({
        success: false,
        message:
          "Authenticator verification is not available. Please complete MFA setup first.",
      });
    }

    req.session.loginStep = "authenticator";

    return req.session.save((err) => {
      if (err) {
        console.error("Authenticator selection session error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to start authenticator verification.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Authenticator verification started.",
      });
    });
  } catch (error) {
    console.error("Select authenticator error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// VERIFY LOGIN AUTHENTICATOR OTP
// ============================================================

const verifyLoginMfa = async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: "MFA code is required.",
      });
    }

    if (!req.session || !req.session.mfaPending || !req.session.mfaUserId) {
      return res.status(401).json({
        success: false,
        message: "MFA login session expired. Please login again.",
      });
    }

    if (req.session.loginStep !== "authenticator") {
      return res.status(403).json({
        success: false,
        message: "Invalid login verification step.",
      });
    }

    const cleanCode = code.toString().replace(/\D/g, "");

    if (cleanCode.length !== 6) {
      return res.status(400).json({
        success: false,
        message: "MFA code must contain 6 digits.",
      });
    }

    const user = await User.findById(req.session.mfaUserId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      return res.status(400).json({
        success: false,
        message: "MFA is not enabled.",
      });
    }

    if ((req.session.mfaAttempts || 0) >= MAX_LOGIN_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Maximum authenticator attempts reached. Please login again.",
      });
    }

    const isValid = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: "base32",
      token: cleanCode,
      window: 1,
    });

    if (!isValid) {
      req.session.mfaAttempts = (req.session.mfaAttempts || 0) + 1;

      return res.status(401).json({
        success: false,
        message:
          req.session.mfaAttempts >= MAX_LOGIN_ATTEMPTS
            ? "Maximum authenticator attempts reached. Please login again."
            : "Invalid MFA code.",
        attemptsRemaining: Math.max(
          0,
          MAX_LOGIN_ATTEMPTS - req.session.mfaAttempts,
        ),
      });
    }

    // -----------------------------
    // AUTHENTICATE USER
    // -----------------------------

    req.session.userId = user._id.toString();

    req.session.authenticated = true;

    delete req.session.mfaUserId;
    delete req.session.mfaPending;
    delete req.session.mfaAttempts;
    delete req.session.loginStep;

    return req.session.save((err) => {
      if (err) {
        console.error("MFA login session save error:", err);

        return res.status(500).json({
          success: false,
          message: "Unable to create login session.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Login successful.",
        userId: user._id.toString(),
      });
    });
  } catch (error) {
    console.error("Login MFA verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// PROFILE
// ============================================================

const profile = async (req, res) => {
  try {
    if (!req.session || !req.session.authenticated || !req.session.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(req.session.userId).select(
      "-password -mfaSecret",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// LOGOUT
// ============================================================

const logout = async (req, res) => {
  try {
    if (!req.session) {
      return res.status(401).json({
        success: false,
        message: "No active session.",
      });
    }

    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);

        return res.status(500).json({
          success: false,
          message: "Logout failed.",
        });
      }

      res.clearCookie("connect.sid");

      return res.status(200).json({
        success: true,
        message: "Logout successful.",
      });
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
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

  verifyLoginEmailOtp,
  verifyLoginSmsOtp,

  getAuthenticatorStatus,
  selectLoginAuthenticator,
  verifyLoginMfa,

  profile,
  logout,
};
