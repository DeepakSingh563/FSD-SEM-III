const jwt = require("jsonwebtoken");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const { createHttpError } = require("../utils/helpers");

// Verify JWT from Authorization header: "Bearer <token>"
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw createHttpError(401, "Not authorized — please log in");
  }

  const token = authHeader.split(" ")[1];

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw createHttpError(401, "Invalid or expired token — please log in again");
  }

  const user = await User.findById(decoded.id).populate({
    path: "employee",
    populate: { path: "department", select: "name" },
  });

  if (!user) {
    throw createHttpError(401, "User account no longer exists");
  }

  if (!user.isActive) {
    throw createHttpError(403, "Your account is inactive. Contact HR.");
  }

  req.user = user;
  next();
});

// Role-Based Access Control (RBAC): e.g. authorize("admin", "manager")
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        createHttpError(403, "Forbidden — you do not have permission for this action")
      );
    }
    next();
  };
};

module.exports = { protect, authorize };
