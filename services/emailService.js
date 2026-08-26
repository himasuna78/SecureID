const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

async function sendEmailOtp(email, otp) {
  try {
    const info = await transporter.sendMail({
      from: `"SecureID" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "SecureID - Email Verification Code",

      text: `Your SecureID verification code is ${otp}. This code expires in 5 minutes.`,

      html: `
        <!DOCTYPE html>
        <html>
        <body style="
          margin:0;
          padding:0;
          background:#f5f7ff;
          font-family:Arial,Helvetica,sans-serif;
        ">
          <div style="
            max-width:500px;
            margin:40px auto;
            background:white;
            border-radius:14px;
            padding:35px;
            box-shadow:0 5px 25px rgba(0,0,0,0.08);
          ">

            <h2 style="
              margin:0 0 10px;
              color:#2945d8;
              text-align:center;
            ">
              SecureID
            </h2>

            <p style="
              color:#374151;
              text-align:center;
              font-size:16px;
            ">
              Verify your email address
            </p>

            <p style="
              color:#6b7280;
              text-align:center;
            ">
              Enter the verification code below:
            </p>

            <div style="
              margin:25px 0;
              padding:20px;
              background:#f5f7ff;
              border-radius:10px;
              text-align:center;
            ">
              <span style="
                font-size:32px;
                font-weight:bold;
                letter-spacing:8px;
                color:#2945d8;
              ">
                ${otp}
              </span>
            </div>

            <p style="
              color:#6b7280;
              text-align:center;
              font-size:14px;
            ">
              This code expires in <strong>5 minutes</strong>.
            </p>

            <p style="
              color:#9ca3af;
              text-align:center;
              font-size:12px;
              margin-top:25px;
            ">
              If you did not request this code, you can safely ignore
              this email.
            </p>

          </div>
        </body>
        </html>
      `,
    });

    return true;
  } catch (error) {
    console.error("Email OTP sending error:", error);
    throw error;
  }
}

module.exports = {
  sendEmailOtp,
};
