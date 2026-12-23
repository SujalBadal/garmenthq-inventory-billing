import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: {
    type: String, required: true, minlength: 8, select: false,
    validate: { validator: value => Buffer.byteLength(value, "utf8") <= 72, message: "Password must be 72 UTF-8 bytes or fewer." }
  },
  role: { type: String, enum: ["superAdmin", "shopOwner"], default: "shopOwner", required: true },
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", default: null },
  isActive: { type: Boolean, default: true },
  // Existing users without this field remain trusted; new shop registrations set it to false.
  emailVerified: { type: Boolean, default: true },
  emailVerifiedAt: { type: Date, default: null },
  tokenVersion: { type: Number, default: 0, select: false },
  signupOtpHash: { type: String, select: false },
  signupOtpExpiresAt: { type: Date, select: false },
  signupOtpAttempts: { type: Number, default: 0, select: false },
  signupOtpLastSentAt: { type: Date, select: false },
  passwordResetOtpHash: { type: String, select: false },
  passwordResetOtpExpiresAt: { type: Date, select: false },
  passwordResetOtpAttempts: { type: Number, default: 0, select: false },
  passwordResetOtpLastSentAt: { type: Date, select: false }
}, { timestamps: true });

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;
