import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import shopRoutes from "./routes/shopRoutes.js";
import productLookupRoutes from "./routes/productLookupRoutes.js";
import billingRoutes from "./routes/billingRoutes.js";
import { notFoundHandler, errorHandler } from "./middleware/errorMiddleware.js";
import { clientOrigin } from "./config/env.js";
import { requireTrustedOrigin } from "./middleware/trustedOriginMiddleware.js";

const app = express();
app.disable("x-powered-by");

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

app.use(cors({
  origin: clientOrigin(),
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(requireTrustedOrigin);

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/products", productLookupRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/shop", shopRoutes);
app.use("/api/shops", shopRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

