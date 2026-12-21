const User = require("../models/User");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");
const { createHttpError, generateNextEmployeeId } = require("../utils/helpers");

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  employee: user.employee || null,
});

// @desc    Register a new employee user
// @route   POST /api/auth/register
// @access  Public (always creates "employee" role for security)
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, designation, department } = req.body;

  if (!name || !email || !password) {
    throw createHttpError(400, "Name, email, and password are required");
  }

  if (password.length < 6) {
    throw createHttpError(400, "Password must be at least 6 characters");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw createHttpError(409, "An account with this email already exists");
  }

  let deptId = null;
  if (department) {
    const deptExists = await Department.findById(department);
    if (!deptExists) {
      throw createHttpError(400, "Selected department does not exist");
    }
    deptId = deptExists._id;
  }

  const employeeId = await generateNextEmployeeId();

  // Create linked Employee profile (reuse existing employee record only if unlinked)
  let employee = await Employee.findOne({ email: normalizedEmail });
  if (!employee) {
    employee = await Employee.create({
      employeeId,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone?.trim() || "",
      department: deptId,
      designation: designation?.trim() || "Employee",
      joiningDate: new Date(),
      salary: 0,
      status: "Active",
    });
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: "employee",
    employee: employee._id,
  });

  const populatedUser = await User.findById(user._id).populate({
    path: "employee",
    populate: { path: "department", select: "name" },
  });

  const token = generateToken(user._id, user.role);

  res.status(201).json({
    success: true,
    message: "Registration successful",
    token,
    user: formatUser(populatedUser),
  });
});

// @desc    Login user & return JWT
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw createHttpError(400, "Email and password are required");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail })
    .select("+password")
    .populate({
      path: "employee",
      populate: { path: "department", select: "name" },
    });

  if (!user || !(await user.matchPassword(password))) {
    throw createHttpError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw createHttpError(403, "Your account is inactive. Contact HR.");
  }

  const token = generateToken(user._id, user.role);

  res.json({
    success: true,
    message: "Login successful",
    token,
    user: formatUser(user),
  });
});

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: formatUser(req.user),
  });
});

module.exports = { register, login, getMe };
