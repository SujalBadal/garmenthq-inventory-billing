import mongoose from "mongoose";
import Shop from "../models/Shop.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { cloudinaryConfigured, uploadShopImage, deleteShopImage } from "../utils/cloudinary.js";
import { periodRange, timezoneForShop } from "../utils/reportDates.js";

const productCollection = () => mongoose.connection.db.collection("products");
const invoiceCollection = () => mongoose.connection.db.collection("invoices");
function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function shopProfileResponse(shop, owner) {
  return {
    id: shop._id,
    shopName: shop.shopName,
    phone: shop.phone,
    email: shop.email,
    address: shop.address,
    businessTimezone: shop.businessTimezone || timezoneForShop(shop),
    logo: shop.logo,
    status: shop.status,
    createdAt: shop.createdAt,
    updatedAt: shop.updatedAt,
    owner: owner ? { id: owner._id, name: owner.name, email: owner.email } : null
  };
}

export const getShopDashboard = asyncHandler(async (req, res) => {
  const shopId = req.shop._id;
  const timezone = timezoneForShop(req.shop);
  const range = periodRange("daily", undefined, undefined, timezone);
  const [totalProducts, stockResult, todayResult, lowStockProducts, recentInvoices, bestSellingProducts] = await Promise.all([
    productCollection().countDocuments({ shopId }),
    productCollection().aggregate([{ $match: { shopId } }, { $group: { _id: null, totalStockUnits: { $sum: { $ifNull: ["$qty", 0] } } } }]).toArray(),
    invoiceCollection().aggregate([
      { $match: { shopId, createdAt: { $gte: range.start, $lt: range.end } } },
      { $project: { totalAmount: { $ifNull: ["$totalAmount", 0] }, cogs: { $reduce: { input: { $ifNull: ["$items", []] }, initialValue: 0, in: { $add: ["$$value", { $multiply: ["$$this.purchasePrice", "$$this.quantity"] }] } } } } },
      { $group: { _id: null, turnover: { $sum: "$totalAmount" }, cogs: { $sum: "$cogs" } } },
      { $project: { _id: 0, turnover: 1, grossProfit: { $subtract: ["$turnover", "$cogs"] } } }
    ]).toArray(),
    productCollection().find({ shopId, qty: { $lte: 5 } }, { projection: { productId: 1, name: 1, qty: 1, rackLocation: 1 } }).sort({ qty: 1, name: 1 }).limit(5).toArray(),
    invoiceCollection().find({ shopId }, { projection: { invoiceNumber: 1, "customer.name": 1, "customer.phone": 1, totalAmount: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(5).toArray(),
    invoiceCollection().aggregate([
      { $match: { shopId } }, { $unwind: "$items" },
      { $group: { _id: { productId: "$items.productId", productName: "$items.productName" }, quantitySold: { $sum: "$items.quantity" } } },
      { $sort: { quantitySold: -1 } }, { $limit: 5 },
      { $project: { _id: 0, productId: "$_id.productId", productName: "$_id.productName", quantitySold: 1 } }
    ]).toArray()
  ]);
  res.json({ success: true, timezone, stats: {
    totalProducts, totalStockUnits: stockResult[0]?.totalStockUnits || 0,
    todaySales: todayResult[0]?.turnover || 0, todayGrossProfit: todayResult[0]?.grossProfit || 0,
    lowStockCount: await productCollection().countDocuments({ shopId, qty: { $lte: 5 } })
  }, lowStockProducts, recentInvoices, bestSellingProducts });
});
export const getShopProfile = asyncHandler(async (req, res) => {
  const owner = await User.findById(req.user._id).select("name email").lean();
  res.json({ success: true, shop: shopProfileResponse(req.shop, owner) });
});

export const updateShopProfile = asyncHandler(async (req, res) => {
  const { shopName, ownerName, phone, email, address, businessTimezone } = req.body;
  const values = { shopName, ownerName, phone, email, address, businessTimezone };
  for (const [field, value] of Object.entries(values)) {
    if (value !== undefined && (typeof value !== "string" || !value.trim())) throw badRequest(`${field} cannot be empty.`);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw badRequest("Enter a valid shop email address.");
  if (businessTimezone !== undefined) { try { new Intl.DateTimeFormat("en-US", { timeZone: businessTimezone.trim() }); } catch { throw badRequest("Choose a valid IANA timezone."); } }
  if (!Object.values(values).some(value => value !== undefined) && !req.file) throw badRequest("Provide at least one profile field or a logo to update.");
  if (req.file && !cloudinaryConfigured()) {
    const error = new Error("Cloudinary is not configured. Add its credentials to server/.env.");
    error.statusCode = 503;
    throw error;
  }

  const previousPublicId = req.shop.logoPublicId;
  const uploaded = req.file ? await uploadShopImage(req.file.buffer, req.shop._id.toString()) : null;

  const session = await mongoose.startSession();
  let updatedShop;
  let updatedOwner;
  try {
    await session.withTransaction(async () => {
      const shop = await Shop.findOne({ _id: req.shop._id, ownerId: req.user._id }).session(session);
      const owner = await User.findById(req.user._id).session(session);
      if (!shop || !owner) {
        const error = new Error("The shop profile could not be found.");
        error.statusCode = 404;
        throw error;
      }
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
      updatedOwner = owner;
    });
  } catch (error) {
    if (uploaded) await deleteShopImage(uploaded.public_id).catch(() => {});
    throw error;
  } finally {
    await session.endSession();
  }

  if (uploaded && previousPublicId) await deleteShopImage(previousPublicId).catch(error => console.error(`Could not remove the previous shop logo: ${error.message}`));

  res.json({ success: true, message: "Shop profile updated.", shop: shopProfileResponse(updatedShop, updatedOwner) });
});

export const uploadShopLogo = asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest("Choose an image file to upload.");
  if (!cloudinaryConfigured()) {
    const error = new Error("Cloudinary is not configured. Add its credentials to server/.env.");
    error.statusCode = 503;
    throw error;
  }

  const previousPublicId = req.shop.logoPublicId;
  const uploaded = await uploadShopImage(req.file.buffer, req.shop._id.toString());
  try {
    req.shop.logo = uploaded.secure_url;
    req.shop.logoPublicId = uploaded.public_id;
    await req.shop.save();
  } catch (error) {
    await deleteShopImage(uploaded.public_id).catch(() => {});
    throw error;
  }
  if (previousPublicId) await deleteShopImage(previousPublicId).catch(error => console.error(`Could not remove the previous shop logo: ${error.message}`));
  const owner = await User.findById(req.user._id).select("name email").lean();
  res.json({ success: true, message: "Shop logo updated.", shop: shopProfileResponse(req.shop, owner) });
});



