const functions = require("firebase-functions");
const { onCall } = require("firebase-functions/v2/https");
const nodemailer = require("nodemailer");

// Gmail credentials from Firebase config
const gmailEmail = functions.config().gmail.email;
const gmailPassword = functions.config().gmail.password;

// Configure nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: gmailEmail, pass: gmailPassword }
});

// OTP email function
exports.sendOtpEmail = onCall(async (data) => {
  const { email, otp } = data;

  if (!email || !otp) {
    return { success: false, error: "Email and OTP are required." };
  }

  const mailOptions = {
    from: gmailEmail,
    to: email,
    subject: "Your OTP Code",
    text: `Your OTP code is: ${otp}`
  };

  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error("Error sending email:", error);
    return { success: false, error: error.message };
  }
});
