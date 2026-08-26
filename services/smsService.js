const { Textbee } = require("@textbee/sdk");

const textbee = new Textbee({
  apiKey: process.env.TEXTBEE_API_KEY,
});

async function sendSmsOtp(phone, otp) {
  try {
    let formattedPhone = phone.replace(/\D/g, "");

    if (formattedPhone.length === 10) {
      formattedPhone = `+91${formattedPhone}`;
    } else if (!formattedPhone.startsWith("+")) {
      formattedPhone = `+${formattedPhone}`;
    }

    const message = `SecureID code: ${otp}`;

    await textbee.sendSms({
      recipients: [formattedPhone],
      message,
    });

    return true;
  } catch (error) {
    console.error("TextBee SMS error:", error);
    throw new Error("Unable to send SMS OTP");
  }
}

module.exports = {
  sendSmsOtp,
};
