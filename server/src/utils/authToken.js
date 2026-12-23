import jwt from "jsonwebtoken";

export function createAuthToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    const error = new Error("JWT_SECRET must be set to a random value at least 32 characters long.");
    error.statusCode = 500;
    throw error;
  }

  const configuredLifetime = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion || 0 },
    secret,
    { expiresIn: /^\d+$/.test(configuredLifetime) ? Number(configuredLifetime) : configuredLifetime, algorithm: "HS256" }
  );
}

export function authCookieName() {
  return process.env.COOKIE_NAME || "garment_token";
}

function tokenLifetimeMs() {
  const value = process.env.JWT_EXPIRES_IN || "7d";
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const match = value.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
  return Number(match[1]) * unitMs;
}

function cookieOptions() {
  const sameSite = (process.env.COOKIE_SAME_SITE || "lax").toLowerCase();
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/"
  };
}

export function setAuthCookie(res, token) {
  res.cookie(authCookieName(), token, {
    ...cookieOptions(),
    maxAge: tokenLifetimeMs()
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(authCookieName(), cookieOptions());
}
