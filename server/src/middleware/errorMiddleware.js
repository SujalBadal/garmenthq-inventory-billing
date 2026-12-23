import mongoose from "mongoose";

export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.path}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";
  if (error.code === 11000) {
    statusCode = 409;
    message = "A record with that value already exists.";
  } else if (error.name === "ValidationError" || error.name === "CastError") {
    statusCode = 400;
  }
  if (statusCode < 400 || statusCode > 599) statusCode = 500;
  if (statusCode >= 500 && process.env.NODE_ENV !== "development") message = "Internal server error.";

  res.status(statusCode).json({
    success: false,
    message,
    ...(error.authCode ? { code: error.authCode } : {}),
    ...(process.env.NODE_ENV === "development" ? { stack: error.stack } : {})
  });
}

export function databaseStatus() {
  return mongoose.connection.readyState === 1 ? "connected" : "disconnected";
}
