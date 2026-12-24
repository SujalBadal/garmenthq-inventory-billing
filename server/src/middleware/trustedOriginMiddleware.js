
import { clientOrigin } from "../config/env.js";

const writeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function requireTrustedOrigin(req, _res, next) {
  if (!writeMethods.has(req.method)) return next();

  const origin = req.get("origin");

  if (origin && origin !== clientOrigin()) {
    const error = new Error("This request origin is not allowed.");
    error.statusCode = 403;
    return next(error);
  }

  next();
}
