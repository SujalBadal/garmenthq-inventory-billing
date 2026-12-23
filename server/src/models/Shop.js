import mongoose from "mongoose";

const shopSchema = new mongoose.Schema({
  shopName: { type: String, required: true, trim: true, maxlength: 150 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  address: { type: String, required: true, trim: true, maxlength: 500 },
  businessTimezone: { type: String, default: process.env.SHOP_TIMEZONE || "Asia/Kolkata", trim: true },
  logo: { type: String, default: "" },
  logoPublicId: { type: String, default: "", select: false },
  status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending", required: true }
}, { timestamps: true });

const Shop = mongoose.model("Shop", shopSchema);
export default Shop;



