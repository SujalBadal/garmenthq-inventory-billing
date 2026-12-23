import { Router } from "express";
import { getShopDashboard, getShopProfile, updateShopProfile, uploadShopLogo } from "../controllers/shopController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireRoles } from "../middleware/roleMiddleware.js";
import { requireApprovedShop, requireOwnShop } from "../middleware/shopStatusMiddleware.js";
import { parseShopLogo } from "../middleware/uploadMiddleware.js";
import categoryRoutes from "./categoryRoutes.js";
import subcategoryRoutes from "./subcategoryRoutes.js";
import productRoutes from "./productRoutes.js";
import invoiceRoutes from "./invoiceRoutes.js";
import reportRoutes from "./reportRoutes.js";

const router = Router();
router.use(requireAuthentication, requireRoles("shopOwner"), requireOwnShop);
router.get("/dashboard", requireApprovedShop, getShopDashboard);
router.use("/categories", requireApprovedShop, categoryRoutes);
router.use("/subcategories", requireApprovedShop, subcategoryRoutes);
router.use("/products", requireApprovedShop, productRoutes);
router.use("/invoices", requireApprovedShop, invoiceRoutes);
router.use("/reports", requireApprovedShop, reportRoutes);
router.get("/profile", getShopProfile);
router.patch("/profile", updateShopProfile);
router.put("/profile", parseShopLogo, updateShopProfile);
router.post("/profile/logo", parseShopLogo, uploadShopLogo);

export default router;






