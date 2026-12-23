import { Router } from "express";
import { getProduct, listProducts } from "../controllers/productController.js";
import { requireAuthentication } from "../middleware/authMiddleware.js";
import { requireRoles } from "../middleware/roleMiddleware.js";
import { requireApprovedShop } from "../middleware/shopStatusMiddleware.js";

const router = Router();
router.use(requireAuthentication, requireRoles("shopOwner"), requireApprovedShop);
router.get("/search", listProducts);
router.get("/:productId", getProduct);

export default router;
