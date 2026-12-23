import { Router } from "express";
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  registerShopkeeper,
  resetPassword,
} from "../controllers/authController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireApprovedShop } from "../middleware/shopStatusMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.post("/register", registerShopkeeper);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuthentication, getCurrentUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/change-password", requireAuthentication, changePassword);
router.get("/shop-access", requireAuthentication, requireApprovedShop, asyncHandler(async (req, res) => {
  res.json({ success: true, shop: { id: req.shop._id, shopName: req.shop.shopName, status: req.shop.status } });
}));

export default router;

