import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createInvoice } from "./invoiceController.js";

function requestError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export const scanBillingProduct = asyncHandler(async (req, res) => {
  const productId = typeof req.body.productId === "string" ? req.body.productId.trim().toUpperCase() : "";
  if (!/^SAR-\d{6}$/.test(productId)) throw requestError("This QR code does not contain a valid product ID.");

  const product = await Product.findOne({ productId, shopId: req.user.shopId }).select("-qrCode -imagePublicId").lean();
  if (!product) throw requestError("This product was not found in your shop.", 404);
  if (product.qty < 1) throw requestError("This product is out of stock.", 409);
  res.json({ success: true, product });
});

// Keep checkout calculations, stock guards, idempotency and transaction handling in one implementation.
export { createInvoice as checkoutBilling };
