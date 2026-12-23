import { databaseStatus } from "../middleware/errorMiddleware.js";

export function getHealth(_req, res) {
  const db = databaseStatus();
  res.status(db === "connected" ? 200 : 503).json({
    success: db === "connected",
    service: "garment-management-api",
    database: db
  });
}
