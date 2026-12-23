import mongoose from "mongoose";

const invoiceItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
  productId: { type: String, required: true, trim: true },
  productName: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  sellingPrice: { type: Number, required: true, min: 0 },
  purchasePrice: { type: Number, required: true, min: 0 },
  subtotal: { type: Number, required: true, min: 0 },
  costTotal: { type: Number, required: true, min: 0 },
  profit: { type: Number, required: true }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true },
  invoiceNumber: { type: String, required: true, trim: true },
  idempotencyKey: { type: String, required: true, trim: true },
  customer: {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30, default: "" }
  },
  paymentMethod: { type: String, enum: ["cash", "upi", "card"], required: true },
  items: { type: [invoiceItemSchema], required: true, validate: value => value.length > 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  totalCost: { type: Number, required: true, min: 0 },
  profit: { type: Number, required: true }
}, { timestamps: true });

invoiceSchema.index({ shopId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ shopId: 1, idempotencyKey: 1 }, { unique: true });
invoiceSchema.index({ shopId: 1, createdAt: -1 });
invoiceSchema.index({ shopId: 1, "customer.name": 1 });

const Invoice = mongoose.model("Invoice", invoiceSchema);
export default Invoice;
