const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const User = require("../models/User");
const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const { createHttpError, getManagedDepartmentIds } = require("../utils/helpers");

// @desc    Apply for leave
// @route   POST /api/leaves
// @access  Private
const applyLeave = asyncHandler(async (req, res) => {
  const employeeId = req.user.employee?._id;
  if (!employeeId) {
    throw createHttpError(400, "No employee profile linked to this account");
  }

  const { leaveType, startDate, endDate, reason } = req.body;

  if (!leaveType || !startDate || !endDate || !reason) {
    throw createHttpError(
      400,
      "Leave type, start date, end date, and reason are required"
    );
  }

  if (!["Casual", "Sick", "Earned"].includes(leaveType)) {
    throw createHttpError(400, "Invalid leave type");
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());

  if (Number.isNaN(startUtc) || Number.isNaN(endUtc)) {
    throw createHttpError(400, "Invalid start or end date");
  }

  if (endUtc < startUtc) {
    throw createHttpError(400, "End date cannot be before start date");
  }

  const totalDays = Math.floor((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
  const employee = await Employee.findById(employeeId);
  const balanceKey = leaveType.toLowerCase();
  const available = employee.leaveBalance?.[balanceKey] ?? 0;

  if (totalDays > available) {
    throw createHttpError(
      400,
      `Insufficient ${leaveType} leave balance. Available: ${available} day(s), Requested: ${totalDays} day(s)`
    );
  }

  const leave = await Leave.create({
    employee: employeeId,
    leaveType,
    startDate: start,
    endDate: end,
    reason: reason.trim(),
    status: "Pending",
  });

  // Notify admins & department manager
  const notifyUserIds = new Set();
  const admins = await User.find({ role: "admin", isActive: true }).select("_id");
  admins.forEach((a) => notifyUserIds.add(a._id.toString()));

  if (employee.department) {
    const dept = await Department.findById(employee.department).select("manager");
    if (dept?.manager) {
      const managerUser = await User.findOne({ employee: dept.manager }).select("_id");
      if (managerUser) notifyUserIds.add(managerUser._id.toString());
    }
  }

  notifyUserIds.delete(req.user._id.toString());

  if (notifyUserIds.size > 0) {
    await Notification.insertMany(
      Array.from(notifyUserIds).map((recipient) => ({
        recipient,
        message: `${employee.name} applied for ${totalDays} day(s) of ${leaveType} leave.`,
        type: "leave",
      }))
    );
  }

  const populated = await Leave.findById(leave._id).populate({
    path: "employee",
    select: "name employeeId department leaveBalance",
    populate: { path: "department", select: "name" },
  });

  res.status(201).json({
    success: true,
    message: "Leave request submitted successfully",
    data: populated,
  });
});

// @desc    Get leave requests (role-scoped)
// @route   GET /api/leaves
// @access  Private
const getLeaves = asyncHandler(async (req, res) => {
  const { status, mine } = req.query;
  const filter = {};

  if (req.user.role === "employee" || mine === "true") {
    filter.employee = req.user.employee?._id;
  } else if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    const teamEmps = await Employee.find({
      $or: [{ department: { $in: managedIds } }, { _id: req.user.employee?._id }],
    }).select("_id");
    filter.employee = { $in: teamEmps.map((e) => e._id) };
  }

  if (status && ["Pending", "Approved", "Rejected"].includes(status)) {
    filter.status = status;
  }

  const leaves = await Leave.find(filter)
    .populate({
      path: "employee",
      select: "name employeeId designation department leaveBalance",
      populate: { path: "department", select: "name" },
    })
    .populate("reviewedBy", "name employeeId")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, count: leaves.length, data: leaves });
});

// @desc    Approve or reject a leave request
// @route   PUT /api/leaves/:id/status
// @access  Private (admin, manager of employee's dept)
const updateLeaveStatus = asyncHandler(async (req, res) => {
  const { status, reviewComment } = req.body;

  if (!["Approved", "Rejected"].includes(status)) {
    throw createHttpError(400, "Status must be Approved or Rejected");
  }

  const leave = await Leave.findById(req.params.id).populate("employee");
  if (!leave) throw createHttpError(404, "Leave request not found");

  if (leave.status !== "Pending") {
    throw createHttpError(400, `Leave request is already ${leave.status}`);
  }

  // Prevent self-approval
  if (
    req.user.employee?._id &&
    leave.employee._id.toString() === req.user.employee._id.toString()
  ) {
    throw createHttpError(403, "You cannot approve or reject your own leave request");
  }

  if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    const inManagedDept =
      leave.employee.department &&
      managedIds.some((id) => id.toString() === leave.employee.department.toString());
    if (!inManagedDept) {
      throw createHttpError(403, "You can only review leave requests from your team");
    }
  }

  if (status === "Approved") {
    const balanceKey = leave.leaveType.toLowerCase();
    const employee = await Employee.findById(leave.employee._id);
    const available = employee.leaveBalance?.[balanceKey] ?? 0;

    if (leave.totalDays > available) {
      throw createHttpError(
        400,
        `Insufficient ${leave.leaveType} leave balance to approve (${available} left)`
      );
    }

    employee.leaveBalance[balanceKey] = available - leave.totalDays;
    await employee.save();
  }

  leave.status = status;
  leave.reviewedBy = req.user.employee?._id || null;
  leave.reviewComment = reviewComment?.trim() || "";
  await leave.save();

  // Notify employee
  const empUser = await User.findOne({ employee: leave.employee._id }).select("_id");
  if (empUser) {
    await Notification.create({
      recipient: empUser._id,
      message: `Your ${leave.leaveType} leave request (${leave.totalDays} day(s)) was ${status.toLowerCase()}.`,
      type: "leave",
    });
  }

  const populated = await Leave.findById(leave._id)
    .populate({
      path: "employee",
      select: "name employeeId designation department leaveBalance",
      populate: { path: "department", select: "name" },
    })
    .populate("reviewedBy", "name employeeId");

  res.json({
    success: true,
    message: `Leave request ${status.toLowerCase()}`,
    data: populated,
  });
});

module.exports = { applyLeave, getLeaves, updateLeaveStatus };
