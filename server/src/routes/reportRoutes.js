import { Router } from "express";
import { getShopReports } from "../controllers/reportController.js";
const router = Router();
router.get("/", getShopReports);
export default router;
