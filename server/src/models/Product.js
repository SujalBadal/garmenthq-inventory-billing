import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true },
  productId: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  subcategoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Subcategory", default: null },
  purchasePrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  qty: { type: Number, required: true, min: 0, validate: Number.isInteger },
  rackLocation: { type: String, trim: true, maxlength: 80, default: "" },
  image: { type: String, default: "" },
  imagePublicId: { type: String, select: false, default: "" },
  qrCode: { type: String, required: true }
}, { timestamps: true });

productSchema.index({ shopId: 1, productId: 1 }, { unique: true });
productSchema.index({ shopId: 1, categoryId: 1, name: 1 });
productSchema.index({ shopId: 1, qty: 1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
