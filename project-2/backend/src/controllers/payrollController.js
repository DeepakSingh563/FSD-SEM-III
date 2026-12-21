const Payroll = require("../models/Payroll");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const { createHttpError } = require("../utils/helpers");

// @desc    Get payroll records (admin: all, others: own only)
// @route   GET /api/payroll
// @access  Private
const getPayrolls = asyncHandler(async (req, res) => {
  const { month, year, employee } = req.query;
  const filter = {};

  if (req.user.role !== "admin") {
    filter.employee = req.user.employee?._id;
  } else if (employee) {
    filter.employee = employee;
  }

  if (month) filter.month = Number(month);
  if (year) filter.year = Number(year);

  const records = await Payroll.find(filter)
    .populate({
      path: "employee",
      select: "name employeeId email designation joiningDate department salary",
      populate: { path: "department", select: "name" },
    })
    .sort({ year: -1, month: -1, createdAt: -1 })
    .lean();

  res.json({ success: true, count: records.length, data: records });
});

// @desc    Get single payroll / salary slip
// @route   GET /api/payroll/:id
// @access  Private (admin or owner)
const getPayrollById = asyncHandler(async (req, res) => {
  const record = await Payroll.findById(req.params.id).populate({
    path: "employee",
    select: "name employeeId email designation joiningDate department",
    populate: { path: "department", select: "name" },
  });

  if (!record) throw createHttpError(404, "Payroll record not found");

  const isOwner = req.user.employee?._id?.toString() === record.employee._id.toString();
  if (req.user.role !== "admin" && !isOwner) {
    throw createHttpError(403, "You can only view your own salary slips");
  }

  res.json({ success: true, data: record });
});

// @desc    Create monthly payroll record
// @route   POST /api/payroll
// @access  Private (admin)
const createPayroll = asyncHandler(async (req, res) => {
  const { employee, month, year, basicSalary, allowances = 0, deductions = 0, status } =
    req.body;

  if (!employee || !month || !year) {
    throw createHttpError(400, "Employee, month, and year are required");
  }

  const emp = await Employee.findById(employee);
  if (!emp) throw createHttpError(404, "Employee not found");

  const finalBasic = basicSalary !== undefined ? Number(basicSalary) : emp.salary;
  if (finalBasic < 0 || Number(allowances) < 0 || Number(deductions) < 0) {
    throw createHttpError(400, "Salary, allowances, and deductions cannot be negative");
  }

  const isPaid = status === "Paid";

  const record = await Payroll.create({
    employee: emp._id,
    month: Number(month),
    year: Number(year),
    basicSalary: finalBasic,
    allowances: Number(allowances),
    deductions: Number(deductions),
    status: isPaid ? "Paid" : "Draft",
    paidAt: isPaid ? new Date() : null,
  });

  // Notify employee
  const empUser = await User.findOne({ employee: emp._id }).select("_id");
  if (empUser) {
    await Notification.create({
      recipient: empUser._id,
      message: `Payroll for ${month}/${year} has been generated (${isPaid ? "Paid" : "Draft"}).`,
      type: "payroll",
    });
  }

  const populated = await Payroll.findById(record._id).populate({
    path: "employee",
    select: "name employeeId email designation joiningDate department",
    populate: { path: "department", select: "name" },
  });

  res.status(201).json({
    success: true,
    message: "Payroll generated successfully",
    data: populated,
  });
});

// @desc    Update payroll or mark as Paid
// @route   PUT /api/payroll/:id
// @access  Private (admin)
const updatePayroll = asyncHandler(async (req, res) => {
  const record = await Payroll.findById(req.params.id);
  if (!record) throw createHttpError(404, "Payroll record not found");

  const { basicSalary, allowances, deductions, status } = req.body;

  if (basicSalary !== undefined) {
    if (Number(basicSalary) < 0) throw createHttpError(400, "Basic salary cannot be negative");
    record.basicSalary = Number(basicSalary);
  }
  if (allowances !== undefined) {
    if (Number(allowances) < 0) throw createHttpError(400, "Allowances cannot be negative");
    record.allowances = Number(allowances);
  }
  if (deductions !== undefined) {
    if (Number(deductions) < 0) throw createHttpError(400, "Deductions cannot be negative");
    record.deductions = Number(deductions);
  }

  const becamePaid = status === "Paid" && record.status !== "Paid";
  if (status && ["Draft", "Paid"].includes(status)) {
    record.status = status;
    record.paidAt = status === "Paid" ? record.paidAt || new Date() : null;
  }

  await record.save();

  if (becamePaid) {
    const empUser = await User.findOne({ employee: record.employee }).select("_id");
    if (empUser) {
      await Notification.create({
        recipient: empUser._id,
        message: `Your salary for ${record.month}/${record.year} (Net: ₹${record.netPay.toLocaleString("en-IN")}) has been marked Paid.`,
        type: "payroll",
      });
    }
  }

  const populated = await Payroll.findById(record._id).populate({
    path: "employee",
    select: "name employeeId email designation joiningDate department",
    populate: { path: "department", select: "name" },
  });

  res.json({
    success: true,
    message: "Payroll updated successfully",
    data: populated,
  });
});

// @desc    Delete payroll record
// @route   DELETE /api/payroll/:id
// @access  Private (admin)
const deletePayroll = asyncHandler(async (req, res) => {
  const record = await Payroll.findById(req.params.id);
  if (!record) throw createHttpError(404, "Payroll record not found");

  await record.deleteOne();

  res.json({
    success: true,
    message: "Payroll record deleted",
  });
});

module.exports = {
  getPayrolls,
  getPayrollById,
  createPayroll,
  updatePayroll,
  deletePayroll,
};
