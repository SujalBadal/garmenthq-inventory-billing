import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { authCookieName } from "../utils/authToken.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireAuthentication = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[authCookieName()];
  if (!token) {
    const error = new Error("Authentication is required.");
    error.statusCode = 401;
    throw error;
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    const error = new Error("Your session is invalid or expired. Please log in again.");
    error.statusCode = 401;
    throw error;
  }

  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user || !user.isActive || payload.tokenVersion !== user.tokenVersion) {
    const error = new Error("Your session is no longer valid. Please log in again.");
    error.statusCode = 401;
    throw error;
  }

  req.user = user;
  next();
});
