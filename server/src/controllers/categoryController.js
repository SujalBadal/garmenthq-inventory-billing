import mongoose from "mongoose";
import Category from "../models/Category.js";
import Subcategory from "../models/Subcategory.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const productCollection = () => mongoose.connection.db.collection("products");
const nameLimit = 80;

function requestError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function readName(value, field = "Name") {
  if (typeof value !== "string" || !value.trim()) throw requestError(`${field} is required.`);
  const name = value.trim();
  if (name.length > nameLimit) throw requestError(`${field} must be ${nameLimit} characters or fewer.`);
  return name;
}

function readObjectId(value, field) {
  if (!mongoose.isValidObjectId(value)) throw requestError(`${field} is invalid.`);
  return new mongoose.Types.ObjectId(value);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function ensureCategoryOwned(categoryId, shopId) {
  const exists = await Category.exists({ _id: categoryId, shopId });
  if (!exists) throw requestError("Category was not found for this shop.", 404);
}

export const listCategories = asyncHandler(async (req, res) => {
  const shopId = req.user.shopId;
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 80) : "";
  const filter = { shopId };
  if (search) filter.name = new RegExp(escapeRegex(search), "i");
  const categories = await Category.find(filter).sort({ name: 1 }).lean();
  res.json({ success: true, categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create({ shopId: req.user.shopId, name: readName(req.body.name, "Category name") });
  res.status(201).json({ success: true, message: "Category created.", category });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const categoryId = readObjectId(req.params.id, "Category ID");
  const category = await Category.findOneAndUpdate(
    { _id: categoryId, shopId: req.user.shopId },
    { $set: { name: readName(req.body.name, "Category name") } },
    { new: true, runValidators: true }
  ).lean();
  if (!category) throw requestError("Category was not found for this shop.", 404);
  res.json({ success: true, message: "Category updated.", category });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const categoryId = readObjectId(req.params.id, "Category ID");
  const filter = { _id: categoryId, shopId: req.user.shopId };
  const category = await Category.findOne(filter).lean();
  if (!category) throw requestError("Category was not found for this shop.", 404);

  const [hasSubcategories, linkedProduct] = await Promise.all([
    Subcategory.exists({ shopId: req.user.shopId, categoryId }),
    productCollection().findOne({ shopId: req.user.shopId, categoryId }, { projection: { _id: 1 } })
  ]);
  if (hasSubcategories || linkedProduct) {
    throw requestError("This category is in use. Remove its subcategories and linked products before deleting it.", 409);
  }

  await Category.deleteOne(filter);
  res.json({ success: true, message: "Category deleted." });
});

export const listSubcategories = asyncHandler(async (req, res) => {
  const shopId = req.user.shopId;
  const filter = { shopId };
  if (req.query.categoryId) {
    const categoryId = readObjectId(req.query.categoryId, "Category ID");
    await ensureCategoryOwned(categoryId, shopId);
    filter.categoryId = categoryId;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    filter.name = new RegExp(escapeRegex(req.query.search.trim().slice(0, 80)), "i");
  }
  const subcategories = await Subcategory.find(filter).populate("categoryId", "name").sort({ name: 1 }).lean();
  res.json({ success: true, subcategories });
});

export const createSubcategory = asyncHandler(async (req, res) => {
  const categoryId = readObjectId(req.body.categoryId, "Parent category");
  await ensureCategoryOwned(categoryId, req.user.shopId);
  const subcategory = await Subcategory.create({
    shopId: req.user.shopId,
    categoryId,
    name: readName(req.body.name, "Subcategory name")
  });
  res.status(201).json({ success: true, message: "Subcategory created.", subcategory });
});

export const updateSubcategory = asyncHandler(async (req, res) => {
  const subcategoryId = readObjectId(req.params.id, "Subcategory ID");
  const update = { name: readName(req.body.name, "Subcategory name") };
  if (req.body.categoryId !== undefined) {
    update.categoryId = readObjectId(req.body.categoryId, "Parent category");
    await ensureCategoryOwned(update.categoryId, req.user.shopId);
  }
  const subcategory = await Subcategory.findOneAndUpdate(
    { _id: subcategoryId, shopId: req.user.shopId },
    { $set: update },
    { new: true, runValidators: true }
  ).populate("categoryId", "name").lean();
  if (!subcategory) throw requestError("Subcategory was not found for this shop.", 404);
  res.json({ success: true, message: "Subcategory updated.", subcategory });
});

export const deleteSubcategory = asyncHandler(async (req, res) => {
  const subcategoryId = readObjectId(req.params.id, "Subcategory ID");
  const filter = { _id: subcategoryId, shopId: req.user.shopId };
  const subcategory = await Subcategory.findOne(filter).lean();
  if (!subcategory) throw requestError("Subcategory was not found for this shop.", 404);

  const linkedProduct = await productCollection().findOne(
    { shopId: req.user.shopId, subcategoryId },
    { projection: { _id: 1 } }
  );
  if (linkedProduct) throw requestError("This subcategory is linked to products. Reassign or remove those products before deleting it.", 409);

  await Subcategory.deleteOne(filter);
  res.json({ success: true, message: "Subcategory deleted." });
});
