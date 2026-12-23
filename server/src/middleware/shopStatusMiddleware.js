import Shop from "../models/Shop.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireOwnShop = asyncHandler(async (req, _res, next) => {
  if (req.user?.role !== "shopOwner" || !req.user.shopId) {
    const error = new Error("A shop owner account is required.");
    error.statusCode = 403;
    throw error;
  }

  const shop = await Shop.findOne({ _id: req.user.shopId, ownerId: req.user._id }).select("+logoPublicId");
  if (!shop) {
    const error = new Error("The shop linked to this account could not be found.");
    error.statusCode = 403;
    throw error;
  }
  if (shop.status === "suspended") {
    const error = new Error("This shop is suspended. Shop-owner APIs are unavailable until an administrator reactivates it.");
    error.statusCode = 403;
    throw error;
  }
  req.shop = shop;
  next();
});

export const requireApprovedShop = asyncHandler(async (req, _res, next) => {
  if (req.user?.role !== "shopOwner" || !req.user.shopId) {
    const error = new Error("An approved shop owner account is required.");
    error.statusCode = 403;
    throw error;
  }

  const shop = await Shop.findOne({ _id: req.user.shopId, ownerId: req.user._id }).select("+logoPublicId");
  if (!shop) {
    const error = new Error("The shop linked to this account could not be found.");
    error.statusCode = 403;
    throw error;
  }
  if (shop.status !== "approved") {
    const messages = {
      pending: "Your shop registration is pending Super Admin approval.",
      rejected: "Your shop registration was rejected.",
      suspended: "Your shop is suspended. Contact the platform administrator."
    };
    const error = new Error(messages[shop.status] || "This shop cannot access owner features.");
    error.statusCode = 403;
    throw error;
  }

  req.shop = shop;
  next();
});



