import { Router } from "express";
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  registerShopkeeper,
  resetPassword,
  sendSignupOtp,
  verifySignupOtp,
} from "../controllers/authController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireApprovedShop } from "../middleware/shopStatusMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { otpRateLimit } from "../middleware/otpRateLimit.js";

const router = Router();
router.post("/register", otpRateLimit({ max: 5 }), registerShopkeeper);
router.post("/send-signup-otp", otpRateLimit(), sendSignupOtp);
router.post("/resend-signup-otp", otpRateLimit(), sendSignupOtp);
router.post("/verify-signup-otp", otpRateLimit({ max: 20 }), verifySignupOtp);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuthentication, getCurrentUser);
router.post("/forgot-password", otpRateLimit({ max: 5 }), forgotPassword);
router.post("/reset-password", otpRateLimit({ max: 20 }), resetPassword);
router.post("/change-password", requireAuthentication, changePassword);
router.get("/shop-access", requireAuthentication, requireApprovedShop, asyncHandler(async (req, res) => {
  res.json({ success: true, shop: { id: req.shop._id, shopName: req.shop.shopName, status: req.shop.status } });
}));

export default router;

