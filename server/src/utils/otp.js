import crypto from "node:crypto";

export function createOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(purpose, userId, otp) {
  const secret = process.env.OTP_SECRET;
  if (!secret || secret.length < 32) throw new Error("OTP_SECRET must be configured with at least 32 characters.");
  return crypto.createHmac("sha256", secret).update(`${purpose}:${userId}:${otp}`).digest("hex");
}

export function otpMatches(storedHash, candidateHash) {
  if (typeof storedHash !== "string" || typeof candidateHash !== "string") return false;
  const stored = Buffer.from(storedHash, "hex");
  const candidate = Buffer.from(candidateHash, "hex");
  return stored.length === candidate.length && stored.length > 0 && crypto.timingSafeEqual(stored, candidate);
}

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function isValidOtp(value) {
  return typeof value === "string" && /^\d{6}$/.test(value);
}
