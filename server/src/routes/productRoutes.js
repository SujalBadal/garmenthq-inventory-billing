import { Router } from "express";
import { createProduct, deleteProduct, getProduct, listProducts, updateProduct } from "../controllers/productController.js";
import { parseProductImage } from "../middleware/uploadMiddleware.js";

const router = Router();
router.get("/", listProducts);
router.post("/", parseProductImage, createProduct);
router.get("/:id", getProduct);
router.patch("/:id", parseProductImage, updateProduct);
router.delete("/:id", deleteProduct);
export default router;
