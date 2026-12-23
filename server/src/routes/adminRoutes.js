import { Router } from "express";
import { getDashboard, getShopDetails, getShops, updateShopDetails, updateShopStatus } from "../controllers/adminController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireRoles } from "../middleware/roleMiddleware.js";
import { parseShopLogo } from "../middleware/uploadMiddleware.js";

const router = Router();
router.use(requireAuthentication, requireRoles("superAdmin"));
router.get("/dashboard", getDashboard);
router.get("/shops", getShops);
router.get("/shops/:id", getShopDetails);
router.put("/shops/:id", parseShopLogo, updateShopDetails);
router.patch("/shops/:id/status", updateShopStatus);

export default router;
