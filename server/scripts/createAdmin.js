import "dotenv/config";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import { connectDB } from "../src/config/db.js";

async function createAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in server/.env first.");
  }
  if (ADMIN_PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
  }
  if (Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be 72 UTF-8 bytes or fewer.");
  }

  await connectDB();
  const normalizedEmail = ADMIN_EMAIL.trim().toLowerCase();
  const existingByEmail = await User.findOne({ email: normalizedEmail });
  if (existingByEmail) {
    if (existingByEmail.role !== "superAdmin") {
      throw new Error("ADMIN_EMAIL is already used by a non-admin account.");
    }
    console.log("This Super Admin account already exists; no changes made.");
    return;
  }

  const existingAdmin = await User.findOne({ role: "superAdmin" });
  if (existingAdmin) {
    console.log("A Super Admin already exists; no duplicate account created.");
    return;
  }

  await User.create({
    name: ADMIN_NAME.trim(),
    email: normalizedEmail,
    password: ADMIN_PASSWORD,
    role: "superAdmin",
    shopId: null
  });
  console.log("Super Admin account created.");
}

try {
  await createAdmin();
} catch (error) {
  console.error(`Admin seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
