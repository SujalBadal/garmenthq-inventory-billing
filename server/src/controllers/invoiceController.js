import mongoose from "mongoose";
import PDFDocument from "pdfkit";
import Counter from "../models/Counter.js";
import Invoice from "../models/Invoice.js";
import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function httpError(message, statusCode = 400) { const error = new Error(message); error.statusCode = statusCode; return error; }
function asShopId(req) { return new mongoose.Types.ObjectId(req.user.shopId); }
function safePattern(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

async function initializeCounter(shopId) {
  try { await Counter.updateOne({ shopId, key: "invoice" }, { $setOnInsert: { seq: 0 } }, { upsert: true, setDefaultsOnInsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
}

export const createInvoice = asyncHandler(async (req, res) => {
  const shopId = asShopId(req);
  const key = String(req.get("Idempotency-Key") || req.body.idempotencyKey || "").trim();
  if (!key || key.length > 100) throw httpError("A valid Idempotency-Key is required.");
  const existing = await Invoice.findOne({ shopId, idempotencyKey: key });
  if (existing) return res.status(200).json({ success: true, duplicate: true, invoice: existing });

  const customerName = typeof req.body.customer?.name === "string" ? req.body.customer.name.trim() : "";
  const customerPhone = typeof req.body.customer?.phone === "string" ? req.body.customer.phone.trim() : "";
  const paymentMethod = req.body.paymentMethod;
  if (!customerName || customerName.length > 120) throw httpError("Customer name is required and must be 120 characters or fewer.");
  if (customerPhone.length > 30) throw httpError("Customer phone must be 30 characters or fewer.");
  if (!["cash", "upi", "card"].includes(paymentMethod)) throw httpError("Payment method must be cash, upi, or card.");
  if (!Array.isArray(req.body.items) || req.body.items.length === 0 || req.body.items.length > 100) throw httpError("Provide between 1 and 100 cart items.");

  const quantities = new Map();
  for (const item of req.body.items) {
    if (!item || !mongoose.isValidObjectId(item.productId) || !Number.isSafeInteger(item.quantity) || item.quantity < 1) throw httpError("Each item needs a valid product ID and positive whole quantity.");
    const id = String(item.productId);
    quantities.set(id, (quantities.get(id) || 0) + item.quantity);
  }
  await initializeCounter(shopId);
  const session = await mongoose.startSession();
  let saved;
  try {
    await session.withTransaction(async () => {
      const productIds = [...quantities.keys()].map(id => new mongoose.Types.ObjectId(id));
      const products = await Product.find({ shopId, _id: { $in: productIds } }).session(session);
      if (products.length !== productIds.length) throw httpError("One or more products are invalid or unavailable in this shop.", 404);
      const byId = new Map(products.map(product => [String(product._id), product]));
      const snapshots = [];
      let totalAmount = 0;
      let totalCost = 0;
      for (const [id, quantity] of quantities) {
        const product = byId.get(id);
        if (product.qty < quantity) throw httpError(`Insufficient stock for ${product.productId}. Available: ${product.qty}.`, 409);
        const subtotal = Number((product.sellingPrice * quantity).toFixed(2));
        const costTotal = Number((product.purchasePrice * quantity).toFixed(2));
        totalAmount += subtotal;
        totalCost += costTotal;
        snapshots.push({ product: product._id, productId: product.productId, productName: product.name, quantity, sellingPrice: product.sellingPrice, purchasePrice: product.purchasePrice, subtotal, costTotal, profit: Number((subtotal - costTotal).toFixed(2)) });
      }
      totalAmount = Number(totalAmount.toFixed(2));
      totalCost = Number(totalCost.toFixed(2));
      for (const [id, quantity] of quantities) {
        const result = await Product.updateOne({ _id: id, shopId, qty: { $gte: quantity } }, { $inc: { qty: -quantity } }, { session });
        if (result.modifiedCount !== 1) throw httpError("Stock changed during checkout. Review the cart and try again.", 409);
      }
      const counter = await Counter.findOneAndUpdate({ shopId, key: "invoice" }, { $inc: { seq: 1 } }, { new: true, session, runValidators: true });
      if (!counter) throw new Error("Unable to reserve invoice number.");
      const invoiceNumber = `INV-${String(counter.seq).padStart(6, "0")}`;
      [saved] = await Invoice.create([{
        shopId, invoiceNumber, idempotencyKey: key,
        customer: { name: customerName, phone: customerPhone }, paymentMethod, items: snapshots,
        totalAmount, totalCost, profit: Number((totalAmount - totalCost).toFixed(2))
      }], { session });
    });
  } catch (error) {
    if (error.code === 11000) {
      const prior = await Invoice.findOne({ shopId, idempotencyKey: key });
      if (prior) return res.status(200).json({ success: true, duplicate: true, invoice: prior });
    }
    throw error;
  } finally { await session.endSession(); }
  res.status(201).json({ success: true, invoice: saved });
});

export const listInvoices = asyncHandler(async (req, res) => {
  const shopId = asShopId(req);
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const filter = { shopId };
  if (search) {
    const pattern = new RegExp(safePattern(search), "i");
    filter.$or = [{ invoiceNumber: pattern }, { "customer.name": pattern }, { "customer.phone": pattern }];
  }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [invoices, total] = await Promise.all([Invoice.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Invoice.countDocuments(filter)]);
  res.json({ success: true, invoices, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getInvoice = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError("Invoice ID is invalid.");
  const invoice = await Invoice.findOne({ _id: req.params.id, shopId: asShopId(req) }).lean();
  if (!invoice) throw httpError("Invoice was not found for this shop.", 404);
  res.json({ success: true, invoice });
});

export const downloadInvoicePdf = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError("Invoice ID is invalid.");
  const invoice = await Invoice.findOne({ _id: req.params.id, shopId: asShopId(req) }).lean();
  if (!invoice) throw httpError("Invoice was not found for this shop.", 404);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  doc.pipe(res);
  doc.fontSize(22).text("GARMENT STORE", { align: "center" }).moveDown(0.3);
  doc.fontSize(11).text(`Invoice: ${invoice.invoiceNumber}`).text(`Date: ${new Date(invoice.createdAt).toLocaleString("en-IN")}`).moveDown();
  doc.text(`Customer: ${invoice.customer.name}`).text(`Phone: ${invoice.customer.phone || "—"}`).text(`Payment: ${invoice.paymentMethod.toUpperCase()}`).moveDown();
  doc.font("Helvetica-Bold").text("Product                          Qty       Price          Subtotal").moveDown(0.3).font("Helvetica");
  for (const item of invoice.items) doc.text(`${item.productName} (${item.productId})     ${item.quantity}       Rs ${item.sellingPrice.toFixed(2)}       Rs ${item.subtotal.toFixed(2)}`);
  doc.moveDown().font("Helvetica-Bold").text(`Total: Rs ${invoice.totalAmount.toFixed(2)}`, { align: "right" }).font("Helvetica").text("Thank you for your purchase.", { align: "center" }).end();
});

