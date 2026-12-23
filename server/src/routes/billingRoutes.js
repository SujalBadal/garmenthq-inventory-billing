import { Router } from "express";
import { checkoutBilling, scanBillingProduct } from "../controllers/billingController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireRoles } from "../middleware/roleMiddleware.js";
import { requireApprovedShop } from "../middleware/shopStatusMiddleware.js";

const router = Router();
router.use(requireAuthentication, requireRoles("shopOwner"), requireApprovedShop);
router.post("/scan", scanBillingProduct);
router.post("/checkout", checkoutBilling);

export default router;
