import * as functions from "firebase-functions";
import { sendOtp } from "./otp/sendOtp";
import { verifyOtp } from "./otp/verifyOtp";

// Callable function to send OTP
export const sendOtpFunction = functions.https.onCall(
  async (data: { email?: string }, context) => {
    const email = data?.email;
    if (!email) throw new functions.https.HttpsError("invalid-argument", "Email is required");

    try {
      await sendOtp(email);
      return { success: true, message: "OTP sent successfully" };
    } catch (err: any) {
      throw new functions.https.HttpsError("internal", err.message);
    }
  }
);

// Callable function to verify OTP
export const verifyOtpFunction = functions.https.onCall(
  async (data: { email?: string; otp?: string }, context) => {
    const email = data?.email;
    const otp = data?.otp;

    if (!email || !otp) throw new functions.https.HttpsError("invalid-argument", "Email and OTP required");

    const valid = await verifyOtp(email, otp);
    if (!valid) throw new functions.https.HttpsError("invalid-argument", "Invalid or expired OTP");

    return { success: true, message: "OTP verified successfully" };
  }
);
    

