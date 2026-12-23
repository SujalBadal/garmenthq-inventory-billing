import crypto from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Shop from "../models/Shop.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authCookieName, clearAuthCookie, createAuthToken, setAuthCookie } from "../utils/authToken.js";

const genericResetMessage = "If an account exists for that email, password reset instructions will be sent.";

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    shopId: user.shopId,
    isActive: user.isActive
  };
}

function issueSession(res, user) {
  setAuthCookie(res, createAuthToken(user));
}

export const registerShopkeeper = asyncHandler(async (req, res) => {
  const { name, email, password, shopName, phone, address, shopEmail } = req.body;
  if (![name, email, password, shopName, phone, address].every(value => typeof value === "string" && value.trim())) {
    throw badRequest("Name, email, password, shop name, phone, and address are required.");
  }
  if (password.length < 8) throw badRequest("Password must be at least 8 characters long.");
  if (Buffer.byteLength(password, "utf8") > 72) throw badRequest("Password must be 72 UTF-8 bytes or fewer.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw badRequest("Enter a valid email address.");
  if (await User.exists({ email: email.trim().toLowerCase() })) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }

  const session = await mongoose.startSession();
  let createdUser;
  let createdShop;
  try {
    await session.withTransaction(async () => {
      const [user] = await User.create([{
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: "shopOwner",
        shopId: null
      }], { session });
      const [shop] = await Shop.create([{
        shopName: shopName.trim(),
        ownerId: user._id,
        phone: phone.trim(),
        email: typeof shopEmail === "string" && shopEmail.trim() ? shopEmail.trim().toLowerCase() : user.email,
        address: address.trim(),
        status: "pending"
      }], { session });
      user.shopId = shop._id;
      await user.save({ session });
      createdUser = user;
      createdShop = shop;
    });
  } finally {
    await session.endSession();
  }

  issueSession(res, createdUser);
  res.status(201).json({
    success: true,
    message: "Registration received. Your shop is pending approval.",
    user: publicUser(createdUser),
    shop: { id: createdShop._id, shopName: createdShop.shopName, status: createdShop.status }
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    throw badRequest("Email and password are required.");
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    const error = new Error("Email or password is incorrect.");
    error.statusCode = 401;
    throw error;
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password +tokenVersion");
  if (!user || !(await user.comparePassword(password))) {
    const error = new Error("Email or password is incorrect.");
    error.statusCode = 401;
    throw error;
  }
  if (!user.isActive) {
    const error = new Error("This account is inactive.");
    error.statusCode = 403;
    throw error;
  }

  const shop = user.role === "shopOwner" && user.shopId
    ? await Shop.findById(user.shopId).select("shopName status")
    : null;
  issueSession(res, user);
  res.json({ success: true, user: publicUser(user), shop });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[authCookieName()];
  let payload;
  if (token && process.env.JWT_SECRET) {
    try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }); } catch { /* Always clear invalid or expired cookies. */ }
  }
  clearAuthCookie(res);
  if (payload?.sub && mongoose.isValidObjectId(payload.sub)) await User.updateOne({ _id: payload.sub }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: "You have been logged out." });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  const shop = req.user.role === "shopOwner" && req.user.shopId
    ? await Shop.findById(req.user.shopId).select("shopName status")
    : null;
  res.json({ success: true, user: publicUser(req.user), shop });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (email) {
    const user = await User.findOne({ email }).select("+passwordResetTokenHash +passwordResetExpiresAt");
    if (user) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      user.passwordResetTokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      // Email delivery is intentionally left for the mail-service phase; never return the raw token here.
    }
  }
  res.json({ success: true, message: genericResetMessage });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  if (typeof token !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
    throw badRequest("A reset token and a new password of 8 to 72 UTF-8 bytes are required.");
  }
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() }
  }).select("+passwordResetTokenHash +passwordResetExpiresAt +tokenVersion");
  if (!user) {
    const error = new Error("This password reset token is invalid or expired.");
    error.statusCode = 400;
    throw error;
  }
  user.password = newPassword;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.tokenVersion += 1;
  await user.save();
  clearAuthCookie(res);
  res.json({ success: true, message: "Password changed. Please log in again." });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(currentPassword, "utf8") > 72 || Buffer.byteLength(newPassword, "utf8") > 72) {
    throw badRequest("Current password and a new password of 8 to 72 UTF-8 bytes are required.");
  }
  const user = await User.findById(req.user._id).select("+password +tokenVersion");
  if (!user || !(await user.comparePassword(currentPassword))) {
    const error = new Error("Current password is incorrect.");
    error.statusCode = 401;
    throw error;
  }
  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();
  issueSession(res, user);
  res.json({ success: true, message: "Password changed successfully.", user: publicUser(user) });
});


