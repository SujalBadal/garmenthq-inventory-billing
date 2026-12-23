export function validateEnvironment(env = process.env) {
  const jwtSecret = env.JWT_SECRET || "";
  if (jwtSecret.length < 32 || /replace_with|change_me|example_secret/i.test(jwtSecret)) {
    throw new Error("JWT_SECRET must be replaced with a random secret of at least 32 characters.");
  }
  const otpSecret = env.OTP_SECRET || "";
  if (otpSecret.length < 32 || /replace_with|change_me|example_secret/i.test(otpSecret)) {
    throw new Error("OTP_SECRET must be replaced with a random secret of at least 32 characters.");
  }

  const cookieSameSite = (env.COOKIE_SAME_SITE || "lax").toLowerCase();
  if (!["strict", "lax", "none"].includes(cookieSameSite)) throw new Error("COOKIE_SAME_SITE must be strict, lax, or none.");
  if (env.COOKIE_SECURE !== undefined && !["true", "false"].includes(env.COOKIE_SECURE.toLowerCase())) {
    throw new Error("COOKIE_SECURE must be true or false.");
  }
  if (env.COOKIE_NAME && !/^[A-Za-z0-9._-]+$/.test(env.COOKIE_NAME)) throw new Error("COOKIE_NAME contains unsupported characters.");

  const clientUrl = env.CLIENT_URL || "http://localhost:5173";
  let parsedClientUrl;
  try { parsedClientUrl = new URL(clientUrl); } catch { throw new Error("CLIENT_URL must be a valid absolute URL."); }
  if (!["http:", "https:"].includes(parsedClientUrl.protocol) || parsedClientUrl.hostname === "*") {
    throw new Error("CLIENT_URL must use HTTP or HTTPS and cannot be a wildcard.");
  }
  if (env.NODE_ENV === "production" && parsedClientUrl.protocol !== "https:") {
    throw new Error("CLIENT_URL must use HTTPS in production.");
  }

  if (env.JWT_EXPIRES_IN && !/^\d+(s|m|h|d)$/i.test(env.JWT_EXPIRES_IN) && !/^\d+$/.test(env.JWT_EXPIRES_IN)) {
    throw new Error("JWT_EXPIRES_IN must be seconds or a duration such as 30m, 12h, or 7d.");
  }
  return true;
}

export function clientOrigin(env = process.env) {
  return new URL(env.CLIENT_URL || "http://localhost:5173").origin;
}
