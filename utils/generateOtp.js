const crypto = require("crypto");

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

function generateChallengeId() {
  return crypto.randomBytes(24).toString("hex");
}

module.exports = {
  generateOtp,
  generateChallengeId,
};
