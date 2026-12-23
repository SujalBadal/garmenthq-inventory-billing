export function requireRoles(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      const error = new Error("You do not have permission to access this resource.");
      error.statusCode = 403;
      return next(error);
    }
    next();
  };
}
