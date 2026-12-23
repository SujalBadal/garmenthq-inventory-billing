import { Router } from "express";
import { createInvoice, downloadInvoicePdf, getInvoice, listInvoices } from "../controllers/invoiceController.js";
const router = Router();
router.get("/", listInvoices);
router.post("/", createInvoice);
router.get("/:id/pdf", downloadInvoicePdf);
router.get("/:id", getInvoice);
export default router;
