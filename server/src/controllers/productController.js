import mongoose from "mongoose";
import QRCode from "qrcode";
import Category from "../models/Category.js";
import Counter from "../models/Counter.js";
import Product from "../models/Product.js";
import Subcategory from "../models/Subcategory.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { cloudinaryConfigured, deleteProductImage, uploadProductImage } from "../utils/cloudinary.js";

const lowStockLimit = 5;

function createProductQr(productId) {
  return QRCode.toDataURL(productId, { errorCorrectionLevel: "M", margin: 1, width: 320 });
}

function requestError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function objectId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw requestError(`${label} is invalid.`);
  return new mongoose.Types.ObjectId(value);
}

function readText(value, label, maxLength, optional = false) {
  if (optional && (value === undefined || value === null || (typeof value === "string" && !value.trim()))) return "";
  if (typeof value !== "string" || !value.trim()) throw requestError(`${label} is required.`);
  const result = value.trim();
  if (result.length > maxLength) throw requestError(`${label} must be ${maxLength} characters or fewer.`);
  return result;
}

function readNumber(value, label, { integer = false } = {}) {
  if (value === undefined || value === null || value === "") throw requestError(`${label} is required.`);
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0 || (integer && !Number.isInteger(result))) {
    throw requestError(`${label} must be a valid ${integer ? "whole number" : "non-negative number"}.`);
  }
  return result;
}

function safeProduct(product) {
  if (!product) return product;
  const value = typeof product.toObject === "function" ? product.toObject() : { ...product };
  delete value.imagePublicId;
  return value;
}

async function validateClassification(shopId, categoryValue, subcategoryValue) {
  const categoryId = objectId(categoryValue, "Category");
  const category = await Category.exists({ _id: categoryId, shopId });
  if (!category) throw requestError("Category was not found for this shop.", 404);

  let subcategoryId = null;
  if (subcategoryValue !== undefined && subcategoryValue !== null && subcategoryValue !== "") {
    subcategoryId = objectId(subcategoryValue, "Subcategory");
    const subcategory = await Subcategory.exists({ _id: subcategoryId, categoryId, shopId });
    if (!subcategory) throw requestError("Subcategory must belong to the selected category and shop.", 404);
  }
  return { categoryId, subcategoryId };
}

async function ensureProductCounter(shopId) {
  try {
    await Counter.updateOne({ shopId, key: "product" }, { $setOnInsert: { seq: 0 } }, { upsert: true, setDefaultsOnInsert: true });
  } catch (error) {
    // A concurrent first product may win the unique shopId/key insert race.
    if (error.code !== 11000) throw error;
  }
}

async function nextProductSequence(shopId, session) {
  const counter = await Counter.findOneAndUpdate(
    { shopId, key: "product" },
    { $inc: { seq: 1 } },
    { new: true, session, runValidators: true }
  );
  if (!counter) throw new Error("Could not reserve the next product ID.");
  return counter.seq;
}

async function uploadIfRequested(file, shopId) {
  if (!file) return null;
  if (!cloudinaryConfigured()) throw requestError("Cloudinary is not configured. Add its credentials to server/.env.", 503);
  return uploadProductImage(file.buffer, shopId.toString());
}

export const listProducts = asyncHandler(async (req, res) => {
  const shopId = req.user.shopId;
  const filter = { shopId };
  const searchValue = typeof req.query.q === "string" ? req.query.q : req.query.search;
  const search = typeof searchValue === "string" ? searchValue.trim().slice(0, 100) : "";
  if (search) {
    const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ name: new RegExp(safeSearch, "i") }, { productId: new RegExp(safeSearch, "i") }];
  }
  if (req.query.categoryId) filter.categoryId = objectId(req.query.categoryId, "Category");
  if (req.query.lowStock === "true") filter.qty = { $lte: lowStockLimit };

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const [products, total] = await Promise.all([
    Product.find(filter).select("-qrCode").populate("categoryId", "name").populate("subcategoryId", "name").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter)
  ]);
  res.json({ success: true, products: products.map(safeProduct), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getProduct = asyncHandler(async (req, res) => {
  const requestedId = String(req.params.id ?? req.params.productId ?? "").trim();
  const filter = mongoose.isValidObjectId(requestedId)
    ? { _id: new mongoose.Types.ObjectId(requestedId), shopId: req.user.shopId }
    : { productId: requestedId, shopId: req.user.shopId };
  const product = await Product.findOne(filter)
    .select("+imagePublicId").populate("categoryId", "name").populate("subcategoryId", "name").lean();
  if (!product) throw requestError("Product was not found for this shop.", 404);
  // Older records may contain a previous QR format. Always display the SAR number.
  product.qrCode = await createProductQr(product.productId);
  res.json({ success: true, product: safeProduct(product) });
});

export const createProduct = asyncHandler(async (req, res) => {
  const shopId = req.user.shopId;
  const name = readText(req.body.name, "Product name", 150);
  const purchasePrice = readNumber(req.body.purchasePrice, "Purchase price");
  const sellingPrice = readNumber(req.body.sellingPrice, "Selling price");
  const qty = readNumber(req.body.qty, "Quantity", { integer: true });
  const rackLocation = readText(req.body.rackLocation, "Rack location", 80, true);
  const { categoryId, subcategoryId } = await validateClassification(shopId, req.body.categoryId, req.body.subcategoryId);

  let uploaded;
  let session;
  let created;
  try {
    await ensureProductCounter(shopId);
    uploaded = await uploadIfRequested(req.file, shopId);
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const sequence = await nextProductSequence(shopId, session);
      const productId = `SAR-${String(sequence).padStart(6, "0")}`;
      const qrCode = await createProductQr(productId);
      const [product] = await Product.create([{
        shopId, productId, name, categoryId, subcategoryId,
        purchasePrice, sellingPrice, qty, rackLocation,
        image: uploaded?.secure_url || "", imagePublicId: uploaded?.public_id || "", qrCode
      }], { session });
      created = product;
    });
  } catch (error) {
    if (uploaded?.public_id) await deleteProductImage(uploaded.public_id).catch(() => {});
    throw error;
  } finally {
    if (session) await session.endSession();
  }

  res.status(201).json({ success: true, message: "Product created.", product: safeProduct(created) });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const productId = objectId(req.params.id, "Product ID");
  const filter = { _id: productId, shopId: req.user.shopId };
  const product = await Product.findOne(filter).select("+imagePublicId -qrCode");
  if (!product) throw requestError("Product was not found for this shop.", 404);

  const name = readText(req.body.name, "Product name", 150);
  const purchasePrice = readNumber(req.body.purchasePrice, "Purchase price");
  const sellingPrice = readNumber(req.body.sellingPrice, "Selling price");
  const qty = readNumber(req.body.qty, "Quantity", { integer: true });
  const rackLocation = readText(req.body.rackLocation, "Rack location", 80, true);
  const { categoryId, subcategoryId } = await validateClassification(req.user.shopId, req.body.categoryId, req.body.subcategoryId);
  const uploaded = await uploadIfRequested(req.file, req.user.shopId);
  const previousImageId = product.imagePublicId;

  product.name = name;
  product.purchasePrice = purchasePrice;
  product.sellingPrice = sellingPrice;
  product.qty = qty;
  product.rackLocation = rackLocation;
  product.categoryId = categoryId;
  product.subcategoryId = subcategoryId;
  if (uploaded) {
    product.image = uploaded.secure_url;
    product.imagePublicId = uploaded.public_id;
  }
  try {
    await product.save();
  } catch (error) {
    if (uploaded?.public_id) await deleteProductImage(uploaded.public_id).catch(() => {});
    throw error;
  }
  if (uploaded && previousImageId) await deleteProductImage(previousImageId).catch(error => console.error(`Could not remove the previous product image: ${error.message}`));

  res.json({ success: true, message: "Product updated.", product: safeProduct(product) });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const productId = objectId(req.params.id, "Product ID");
  const product = await Product.findOneAndDelete({ _id: productId, shopId: req.user.shopId }).select("+imagePublicId -qrCode");
  if (!product) throw requestError("Product was not found for this shop.", 404);
  if (product.imagePublicId) await deleteProductImage(product.imagePublicId).catch(error => console.error(`Could not remove product image: ${error.message}`));
  res.json({ success: true, message: "Product deleted." });
});




