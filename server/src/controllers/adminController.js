import mongoose from "mongoose";
import Shop from "../models/Shop.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { cloudinaryConfigured, uploadShopImage, deleteShopImage } from "../utils/cloudinary.js";

const shopStatuses = ["pending", "approved", "rejected", "suspended"];
const productCollection = () => mongoose.connection.db.collection("products");
const invoiceCollection = () => mongoose.connection.db.collection("invoices");

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function notFound(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getShopId(id) {
  if (!mongoose.isValidObjectId(id)) throw badRequest("Shop ID is invalid.");
  return new mongoose.Types.ObjectId(id);
}

export const getDashboard = asyncHandler(async (_req, res) => {
  const [totalShops, pendingShops, approvedShops, rejectedShops, suspendedShops, totalShopkeepers, totalProducts, totalInvoices] = await Promise.all([
    Shop.countDocuments(),
    Shop.countDocuments({ status: "pending" }),
    Shop.countDocuments({ status: "approved" }),
    Shop.countDocuments({ status: "rejected" }),
    Shop.countDocuments({ status: "suspended" }),
    User.countDocuments({ role: "shopOwner" }),
    productCollection().countDocuments(),
    invoiceCollection().countDocuments()
  ]);

  res.json({
    success: true,
    stats: { totalShops, pendingShops, approvedShops, rejectedShops, suspendedShops, totalShopkeepers, totalProducts, totalInvoices }
  });
});

export const getShops = asyncHandler(async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  if (status !== "all" && !shopStatuses.includes(status)) {
    throw badRequest(`Status must be one of: ${shopStatuses.join(", ")}.`);
  }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";

  const pipeline = [
    { $lookup: { from: "users", localField: "ownerId", foreignField: "_id", as: "owner" } },
    { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } }
  ];
  if (status !== "all") pipeline.push({ $match: { status } });
  if (search) {
    const expression = new RegExp(escapeRegex(search), "i");
    pipeline.push({ $match: { $or: [
      { shopName: expression }, { email: expression }, { phone: expression },
      { address: expression }, { "owner.name": expression }, { "owner.email": expression }
    ] } });
  }
  pipeline.push({ $facet: {
    metadata: [{ $count: "total" }],
    shops: [
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: {
        from: "products",
        let: { shop: "$_id" },
        pipeline: [{ $match: { $expr: { $eq: ["$shopId", "$$shop"] } } }, { $count: "count" }],
        as: "productStats"
      } },
      { $lookup: {
        from: "invoices",
        let: { shop: "$_id" },
        pipeline: [{ $match: { $expr: { $eq: ["$shopId", "$$shop"] } } }, { $count: "count" }],
        as: "invoiceStats"
      } },
      { $addFields: {
        productCount: { $ifNull: [{ $arrayElemAt: ["$productStats.count", 0] }, 0] },
        invoiceCount: { $ifNull: [{ $arrayElemAt: ["$invoiceStats.count", 0] }, 0] }
      } },
      { $project: {
        shopName: 1, phone: 1, email: 1, address: 1, status: 1, createdAt: 1,
        productCount: 1, invoiceCount: 1,
        owner: { id: "$owner._id", name: "$owner.name", email: "$owner.email", isActive: "$owner.isActive" }
      } }
    ]
  } });

  const [result] = await Shop.aggregate(pipeline);
  const total = result?.metadata?.[0]?.total || 0;
  res.json({
    success: true,
    shops: result?.shops || [],
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

export const getShopDetails = asyncHandler(async (req, res) => {
  const shopId = getShopId(req.params.id);
  const shop = await Shop.findById(shopId).lean();
  if (!shop) throw notFound("Shop was not found.");

  const [owner, productCount, invoiceCount] = await Promise.all([
    User.findById(shop.ownerId).select("name email isActive createdAt").lean(),
    productCollection().countDocuments({ shopId }),
    invoiceCollection().countDocuments({ shopId })
  ]);
  res.json({
    success: true,
    shop: {
      id: shop._id,
      shopName: shop.shopName,
      phone: shop.phone,
      email: shop.email,
      address: shop.address,
      businessTimezone: shop.businessTimezone,
      logo: shop.logo,
      status: shop.status,
      createdAt: shop.createdAt,
      updatedAt: shop.updatedAt,
      owner: owner ? { id: owner._id, name: owner.name, email: owner.email, isActive: owner.isActive, createdAt: owner.createdAt } : null,
      productCount,
      invoiceCount
    }
  });
});

export const updateShopDetails = asyncHandler(async (req, res) => {
  const shopId = getShopId(req.params.id);
  const { shopName, ownerName, phone, email, address, businessTimezone } = req.body;
  const values = { shopName, ownerName, phone, email, address, businessTimezone };
  for (const [field, value] of Object.entries(values)) {
    if (value !== undefined && (typeof value !== "string" || !value.trim())) throw badRequest(`${field} cannot be empty.`);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw badRequest("Enter a valid shop email address.");
  if (businessTimezone !== undefined) {
    try { new Intl.DateTimeFormat("en-US", { timeZone: businessTimezone.trim() }); }
    catch { throw badRequest("Choose a valid IANA timezone."); }
  }
  if (!Object.values(values).some(value => value !== undefined) && !req.file) throw badRequest("Provide at least one shop field or a logo to update.");
  if (req.file && !cloudinaryConfigured()) {
    const error = new Error("Cloudinary is not configured. Add its credentials to server/.env.");
    error.statusCode = 503;
    throw error;
  }

  const currentShop = await Shop.findById(shopId).select("+logoPublicId");
  if (!currentShop) throw notFound("Shop was not found.");
  const previousPublicId = currentShop.logoPublicId;
  const uploaded = req.file ? await uploadShopImage(req.file.buffer, shopId.toString()) : null;
  const session = await mongoose.startSession();
  let updatedShop;
  let owner;
  try {
    await session.withTransaction(async () => {
      const shop = await Shop.findById(shopId).session(session);
      if (!shop) throw notFound("Shop was not found.");
      owner = await User.findById(shop.ownerId).session(session);
      if (!owner) throw notFound("The shop owner account was not found.");
      if (shopName !== undefined) shop.shopName = shopName.trim();
      if (phone !== undefined) shop.phone = phone.trim();
      if (email !== undefined) shop.email = email.trim().toLowerCase();
      if (address !== undefined) shop.address = address.trim();
      if (businessTimezone !== undefined) shop.businessTimezone = businessTimezone.trim();
      if (ownerName !== undefined) owner.name = ownerName.trim();
      if (uploaded) {
        shop.logo = uploaded.secure_url;
        shop.logoPublicId = uploaded.public_id;
      }
      await shop.save({ session });
      if (ownerName !== undefined) await owner.save({ session });
      updatedShop = shop;
    });
  } catch (error) {
    if (uploaded) await deleteShopImage(uploaded.public_id).catch(() => {});
    throw error;
  } finally {
    await session.endSession();
  }
  if (uploaded && previousPublicId) await deleteShopImage(previousPublicId).catch(error => console.error(`Could not remove the previous shop logo: ${error.message}`));

  const [productCount, invoiceCount] = await Promise.all([
    productCollection().countDocuments({ shopId }),
    invoiceCollection().countDocuments({ shopId })
  ]);
  res.json({ success: true, message: "Shop profile updated.", shop: {
    id: updatedShop._id,
    shopName: updatedShop.shopName,
    phone: updatedShop.phone,
    email: updatedShop.email,
    address: updatedShop.address,
    businessTimezone: updatedShop.businessTimezone,
    logo: updatedShop.logo,
    status: updatedShop.status,
    createdAt: updatedShop.createdAt,
    updatedAt: updatedShop.updatedAt,
    owner: { id: owner._id, name: owner.name, email: owner.email, isActive: owner.isActive, createdAt: owner.createdAt },
    productCount,
    invoiceCount
  } });
});

export const updateShopStatus = asyncHandler(async (req, res) => {
  const shopId = getShopId(req.params.id);
  const nextStatus = req.body.status;
  if (!shopStatuses.includes(nextStatus)) {
    throw badRequest(`Status must be one of: ${shopStatuses.join(", ")}.`);
  }

  const validSources = {
    approved: ["pending", "suspended"],
    rejected: ["pending"],
    suspended: ["approved"]
  };
  const sources = validSources[nextStatus] || [];
  if (sources.length === 0) throw badRequest("Rejected shops cannot change status.");

  const updated = await Shop.findOneAndUpdate(
    { _id: shopId, status: { $in: sources } },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) {
    const existing = await Shop.findById(shopId).select("status").lean();
    if (!existing) throw notFound("Shop was not found.");
    const error = new Error(`Cannot change a ${existing.status} shop to ${nextStatus}.`);
    error.statusCode = 409;
    throw error;
  }

  res.json({
    success: true,
    message: `Shop ${nextStatus === "approved" && updated.status === "approved" ? "status updated" : `marked ${nextStatus}`}.`,
    shop: { id: updated._id, shopName: updated.shopName, status: updated.status, updatedAt: updated.updatedAt }
  });
});
