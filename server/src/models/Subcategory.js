import mongoose from "mongoose";

const subcategorySchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 }
}, { timestamps: true });

subcategorySchema.index({ shopId: 1, categoryId: 1, name: 1 }, { unique: true });

const Subcategory = mongoose.model("Subcategory", subcategorySchema);
export default Subcategory;


