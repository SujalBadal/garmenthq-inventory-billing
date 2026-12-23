import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Product from "../models/Product.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { periodRange, timezoneForShop } from "../utils/reportDates.js";

const lowStockLimit = 5;

export function financialSummaryPipeline(shopId, start, end) {
  return [
    { $match: { shopId, createdAt: { $gte: start, $lt: end } } },
    { $project: {
      turnover: { $ifNull: ["$totalAmount", 0] },
      cogs: { $reduce: { input: { $ifNull: ["$items", []] }, initialValue: 0, in: { $add: ["$$value", { $multiply: ["$$this.purchasePrice", "$$this.quantity"] }] } } }
    } },
    { $group: { _id: null, turnover: { $sum: "$turnover" }, cogs: { $sum: "$cogs" }, invoiceCount: { $sum: 1 } } },
    { $project: { _id: 0, turnover: 1, cogs: 1, grossProfit: { $subtract: ["$turnover", "$cogs"] }, invoiceCount: 1 } }
  ];
}

function trendPipeline(shopId, start, end, timezone) {
  return [
    { $match: { shopId, createdAt: { $gte: start, $lt: end } } },
    { $unwind: "$items" },
    { $group: {
      _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone } }, invoice: "$_id" },
      turnover: { $first: "$totalAmount" },
      cogs: { $sum: { $multiply: ["$items.purchasePrice", "$items.quantity"] } }
    } },
    { $group: { _id: "$_id.day", turnover: { $sum: "$turnover" }, cogs: { $sum: "$cogs" }, invoiceCount: { $sum: 1 } } },
    { $project: { _id: 0, date: "$_id", turnover: 1, cogs: 1, grossProfit: { $subtract: ["$turnover", "$cogs"] }, invoiceCount: 1 } },
    { $sort: { date: 1 } }
  ];
}

function bestSellerPipeline(shopId, start, end) {
  return [
    { $match: { shopId, createdAt: { $gte: start, $lt: end } } },
    { $unwind: "$items" },
    { $group: {
      _id: { productId: "$items.productId", productName: "$items.productName" },
      quantitySold: { $sum: "$items.quantity" },
      turnover: { $sum: "$items.subtotal" },
      cogs: { $sum: { $multiply: ["$items.purchasePrice", "$items.quantity"] } }
    } },
    { $project: { _id: 0, productId: "$_id.productId", productName: "$_id.productName", quantitySold: 1, turnover: 1, cogs: 1, grossProfit: { $subtract: ["$turnover", "$cogs"] } } },
    { $sort: { quantitySold: -1, turnover: -1, productName: 1 } }, { $limit: 10 }
  ];
}

export const getShopReports = asyncHandler(async (req, res) => {
  const shopId = new mongoose.Types.ObjectId(req.shop._id);
  const timezone = timezoneForShop(req.shop);
  const period = req.query.period || "daily";
  const range = periodRange(period, req.query.startDate, req.query.endDate, timezone);
  const [summaryResult, trend, bestSellingProducts, lowStockProducts] = await Promise.all([
    Invoice.aggregate(financialSummaryPipeline(shopId, range.start, range.end)),
    Invoice.aggregate(trendPipeline(shopId, range.start, range.end, timezone)),
    Invoice.aggregate(bestSellerPipeline(shopId, range.start, range.end)),
    Product.find({ shopId, qty: { $lte: lowStockLimit } }).select("productId name qty rackLocation categoryId").sort({ qty: 1, name: 1 }).limit(50).lean()
  ]);
  const summary = summaryResult[0] || { turnover: 0, cogs: 0, grossProfit: 0, invoiceCount: 0 };
  res.json({ success: true, timezone, period, range: { startDate: range.startDate, endDate: range.endDate }, summary, trend, bestSellingProducts, lowStockProducts });
});
