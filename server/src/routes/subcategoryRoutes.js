import { Router } from "express";
import { createSubcategory, deleteSubcategory, listSubcategories, updateSubcategory } from "../controllers/categoryController.js";

const router = Router();
router.get("/", listSubcategories);
router.post("/", createSubcategory);
router.patch("/:id", updateSubcategory);
router.delete("/:id", deleteSubcategory);
export default router;
