import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: true },
  key: { type: String, required: true, trim: true },
  seq: { type: Number, required: true, min: 0, default: 0 }
}, { timestamps: true });

counterSchema.index({ shopId: 1, key: 1 }, { unique: true });

const Counter = mongoose.model("Counter", counterSchema);
export default Counter;
