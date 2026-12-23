import nodemailer from "nodemailer";

export async function sendEmail({ to, subject, text, html }) {
  const host = process.env.EMAIL_HOST;
  const port = Number(process.env.EMAIL_PORT || 587);
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!host || !Number.isInteger(port) || !user || !pass) {
    throw new Error("Email delivery is not configured.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
  await transporter.sendMail({ from: process.env.EMAIL_FROM || user, to, subject, text, html });
}

export function sendOtpEmail(to, otp, purpose) {
  const action = purpose === "signup" ? "verify your email address" : "reset your password";
  const subject = purpose === "signup" ? "Verify your GarmentHQ email" : "Your GarmentHQ password reset code";
  const text = `Use this six-digit code to ${action}: ${otp}\n\nThe code expires in 10 minutes. If you did not request it, you can ignore this email.`;
  const html = `<p>Use this six-digit code to ${action}:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>`;
  return sendEmail({ to, subject, text, html });
}
