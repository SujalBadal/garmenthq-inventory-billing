import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Shop from "../models/Shop.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authCookieName, clearAuthCookie, createAuthToken, setAuthCookie } from "../utils/authToken.js";
import { createOtp, hashOtp, isValidOtp, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS, otpMatches } from "../utils/otp.js";
import { sendOtpEmail } from "../utils/sendEmail.js";

const genericResetMessage = "If an account exists for that email, password reset instructions will be sent.";
const genericSignupOtpMessage = "If this account can be verified, a verification code will be sent.";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    isActive: user.isActive,
    emailVerified: user.emailVerified !== false
  };
}

function issueSession(res, user) {
  setAuthCookie(res, createAuthToken(user));
}

function conflict(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

async function deliverOtp(user, otp, purpose) {
  try {
    await sendOtpEmail(user.email, otp, purpose);
    return true;
  } catch {
    // Never log the address, OTP, or SMTP error; callers keep the response safe.
    return false;
  }
}

function clearSignupOtp(userId, otpHash) {
  return User.updateOne({ _id: userId, signupOtpHash: otpHash }, {
    $unset: { signupOtpHash: 1, signupOtpExpiresAt: 1, signupOtpAttempts: 1, signupOtpLastSentAt: 1 }
  });
}

function clearResetOtp(userId, otpHash) {
  return User.updateOne({ _id: userId, passwordResetOtpHash: otpHash }, {
    $unset: { passwordResetOtpHash: 1, passwordResetOtpExpiresAt: 1, passwordResetOtpAttempts: 1, passwordResetOtpLastSentAt: 1 }
  });
}

export const registerShopkeeper = asyncHandler(async (req, res) => {
  const { name, email, password, shopName, phone, address, shopEmail } = req.body;
  if (![name, email, password, shopName, phone, address].every(value => typeof value === "string" && value.trim())) {
    throw badRequest("Name, email, password, shop name, phone, and address are required.");
  }
  if (password.length < 8) throw badRequest("Password must be at least 8 characters long.");
  if (Buffer.byteLength(password, "utf8") > 72) throw badRequest("Password must be 72 UTF-8 bytes or fewer.");
  if (!emailPattern.test(email.trim())) throw badRequest("Enter a valid email address.");
  if (await User.exists({ email: email.trim().toLowerCase() })) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }

  const session = await mongoose.startSession();
  let createdUser;
  let createdShop;
  const otp = createOtp();
  const now = new Date();
  try {
    await session.withTransaction(async () => {
      const userId = new mongoose.Types.ObjectId();
      const [user] = await User.create([{
        _id: userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: "shopOwner",
        shopId: null,
        emailVerified: false,
        signupOtpHash: hashOtp("signup", userId, otp),
        signupOtpExpiresAt: new Date(now.getTime() + OTP_TTL_MS),
        signupOtpAttempts: 0,
        signupOtpLastSentAt: now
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
  } catch (error) {
    if (error.code === 11000) throw conflict("An account with this email already exists.");
    throw error;
  } finally {
    await session.endSession();
  }

  const delivered = await deliverOtp(createdUser, otp, "signup");
  if (!delivered) await clearSignupOtp(createdUser._id, createdUser.signupOtpHash);
  res.status(201).json({
    success: true,
    message: delivered ? "Registration received. Check your email to verify the account before signing in." : "Your account was created, but the verification email could not be sent. Use resend after email delivery is available.",
    verificationRequired: true,
    emailDeliveryPending: !delivered,
    email: createdUser.email,
    shop: { id: createdShop._id, shopName: createdShop.shopName, status: createdShop.status }
  });
});

export const sendSignupOtp = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!emailPattern.test(email)) return res.json({ success: true, message: genericSignupOtpMessage });
  const user = await User.findOne({ email }).select("+emailVerified +signupOtpHash +signupOtpExpiresAt +signupOtpAttempts +signupOtpLastSentAt");
  if (!user || user.emailVerified === true || user.role !== "shopOwner") {
    return res.json({ success: true, message: genericSignupOtpMessage });
  }

  const now = new Date();
  const otp = createOtp();
  const otpHash = hashOtp("signup", user._id, otp);
  const cutoff = new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS);
  const updated = await User.findOneAndUpdate({
    _id: user._id,
    emailVerified: false,
    $or: [{ signupOtpLastSentAt: { $exists: false } }, { signupOtpLastSentAt: { $lte: cutoff } }]
  }, { $set: {
    signupOtpHash: otpHash,
    signupOtpExpiresAt: new Date(now.getTime() + OTP_TTL_MS),
    signupOtpAttempts: 0,
    signupOtpLastSentAt: now
  } }, { new: true }).select("email");
  if (!updated) {
    const error = new Error("Please wait before requesting another verification code.");
    error.statusCode = 429;
    throw error;
  }

  if (!await deliverOtp(updated, otp, "signup")) {
    await clearSignupOtp(updated._id, otpHash);
    const error = new Error("Email delivery is temporarily unavailable. Please try again later.");
    error.statusCode = 503;
    throw error;
  }
  res.json({ success: true, message: "If this account can be verified, a verification code will be sent." });
});

export const verifySignupOtp = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const { otp } = req.body;
  if (!emailPattern.test(email) || !isValidOtp(otp)) throw badRequest("Enter the email address and six-digit verification code.");
  const user = await User.findOne({ email, role: "shopOwner", emailVerified: false })
    .select("+signupOtpHash +signupOtpExpiresAt +signupOtpAttempts");
  const now = new Date();
  if (!user || !user.signupOtpHash || !user.signupOtpExpiresAt || user.signupOtpExpiresAt <= now || user.signupOtpAttempts >= OTP_MAX_ATTEMPTS) {
    if (user?._id && user.signupOtpExpiresAt && user.signupOtpExpiresAt <= now) await clearSignupOtp(user._id, user.signupOtpHash);
    throw badRequest("The verification code is invalid or expired. Request a new code and try again.");
  }
  const candidateHash = hashOtp("signup", user._id, otp);
  if (!otpMatches(user.signupOtpHash, candidateHash)) {
    const attempt = await User.findOneAndUpdate({ _id: user._id, signupOtpHash: user.signupOtpHash, signupOtpAttempts: { $lt: OTP_MAX_ATTEMPTS } }, { $inc: { signupOtpAttempts: 1 } }, { new: true }).select("+signupOtpAttempts");
    if (attempt?.signupOtpAttempts >= OTP_MAX_ATTEMPTS) {
      await User.updateOne({ _id: user._id, signupOtpHash: user.signupOtpHash }, { $unset: { signupOtpHash: 1, signupOtpExpiresAt: 1, signupOtpAttempts: 1 } });
    }
    throw badRequest("The verification code is invalid or expired. Request a new code and try again.");
  }
  const verified = await User.findOneAndUpdate({
    _id: user._id,
    emailVerified: false,
    signupOtpHash: user.signupOtpHash,
    signupOtpExpiresAt: { $gt: now },
    signupOtpAttempts: { $lt: OTP_MAX_ATTEMPTS }
  }, {
    $set: { emailVerified: true, emailVerifiedAt: now },
    $unset: { signupOtpHash: 1, signupOtpExpiresAt: 1, signupOtpAttempts: 1, signupOtpLastSentAt: 1 }
  }, { new: true }).select("name email role shopId isActive");
  if (!verified) throw badRequest("The verification code is invalid or expired. Request a new code and try again.");
  res.json({ success: true, message: "Email verified. You can now sign in.", email: verified.email });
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
  if (user.role === "shopOwner" && user.emailVerified === false) {
    const error = new Error("Verify your email before signing in.");
    error.statusCode = 403;
    error.authCode = "EMAIL_NOT_VERIFIED";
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
  if (emailPattern.test(email)) {
    const user = await User.findOne({ email }).select("+passwordResetOtpLastSentAt");
    if (user) {
      const now = new Date();
      const cutoff = new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS);
      const otp = createOtp();
      const otpHash = hashOtp("password-reset", user._id, otp);
      const updated = await User.findOneAndUpdate({
        _id: user._id,
        $or: [{ passwordResetOtpLastSentAt: { $exists: false } }, { passwordResetOtpLastSentAt: { $lte: cutoff } }]
      }, { $set: {
        passwordResetOtpHash: otpHash,
        passwordResetOtpExpiresAt: new Date(now.getTime() + OTP_TTL_MS),
        passwordResetOtpAttempts: 0,
        passwordResetOtpLastSentAt: now
      } }, { new: true }).select("email");
      if (updated && !await deliverOtp(updated, otp, "password-reset")) await clearResetOtp(updated._id, otpHash);
    }
  }
  res.json({ success: true, message: genericResetMessage });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const { otp, newPassword } = req.body;
  if (!emailPattern.test(email) || !isValidOtp(otp) || typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
    throw badRequest("Enter a valid email, six-digit code, and a password of 8 to 72 UTF-8 bytes.");
  }
  const user = await User.findOne({ email }).select("+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts");
  const now = new Date();
  const invalidReset = () => badRequest("The reset code is invalid or expired. Request a new code and try again.");
  if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt || user.passwordResetOtpExpiresAt <= now || user.passwordResetOtpAttempts >= OTP_MAX_ATTEMPTS) {
    if (user?._id && user.passwordResetOtpExpiresAt && user.passwordResetOtpExpiresAt <= now) await clearResetOtp(user._id, user.passwordResetOtpHash);
    throw invalidReset();
  }
  const candidateHash = hashOtp("password-reset", user._id, otp);
  if (!otpMatches(user.passwordResetOtpHash, candidateHash)) {
    const attempt = await User.findOneAndUpdate({ _id: user._id, passwordResetOtpHash: user.passwordResetOtpHash, passwordResetOtpAttempts: { $lt: OTP_MAX_ATTEMPTS } }, { $inc: { passwordResetOtpAttempts: 1 } }, { new: true }).select("+passwordResetOtpAttempts");
    if (attempt?.passwordResetOtpAttempts >= OTP_MAX_ATTEMPTS) {
      await User.updateOne({ _id: user._id, passwordResetOtpHash: user.passwordResetOtpHash }, { $unset: { passwordResetOtpHash: 1, passwordResetOtpExpiresAt: 1, passwordResetOtpAttempts: 1 } });
    }
    throw invalidReset();
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await User.updateOne({
    _id: user._id,
    passwordResetOtpHash: user.passwordResetOtpHash,
    passwordResetOtpExpiresAt: { $gt: now },
    passwordResetOtpAttempts: { $lt: OTP_MAX_ATTEMPTS }
  }, {
    $set: { password: passwordHash },
    $unset: { passwordResetOtpHash: 1, passwordResetOtpExpiresAt: 1, passwordResetOtpAttempts: 1, passwordResetOtpLastSentAt: 1 },
    $inc: { tokenVersion: 1 }
  });
  if (result.modifiedCount !== 1) throw invalidReset();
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


