const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { sendEmailOtp } = require("./emailService");
const { sendSmsOtp } = require("./smsService");
const OTPChallenge = require("../models/OTPChallenge");

const { generateOtp, generateChallengeId } = require("../utils/generateOtp");

// =========================================
// CONSTANTS
// =========================================

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;

// =========================================
// CREATE OTP CHALLENGE
// =========================================

async function createOtpChallenge(userId, channel) {
  // Generate OTP
  const otp = generateOtp();

  // Hash OTP before storing it
  const otpHash = await bcrypt.hash(otp, 12);

  // Generate unique challenge ID
  const challengeId = generateChallengeId();

  // OTP expiry
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Save challenge
  await OTPChallenge.create({
    challengeId,
    userId,
    channel,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    verified: false,
  });

  // Get user
  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found");
  }

  // Send OTP
  if (channel === "email") {
    await sendEmailOtp(user.email, otp);
  } else if (channel === "sms") {
    await sendSmsOtp(user.phone, otp);
  }

  return {
    challengeId,
    expiresAt,
  };
}
// =========================================
// RESEND OTP
// =========================================

async function resendOtpChallenge(userId, channel) {
  // ---------------------------------------
  // Invalidate previous challenges
  // ---------------------------------------

  await OTPChallenge.updateMany(
    {
      userId,

      channel,

      verified: false,
    },

    {
      $set: {
        expiresAt: new Date(),

        attempts: MAX_ATTEMPTS,
      },
    },
  );

  // ---------------------------------------
  // Create new challenge
  // ---------------------------------------

  return await createOtpChallenge(userId, channel);
}

// =========================================
// EXPORT
// =========================================

module.exports = {
  createOtpChallenge,
  resendOtpChallenge,
};
