const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");
const asyncHandler = require("../utils/asyncHandler");
const {
  createHttpError,
  getTodayString,
  getManagedDepartmentIds,
} = require("../utils/helpers");

// @desc    Check in for today
// @route   POST /api/attendance/checkin
// @access  Private (requires linked employee profile)
const checkIn = asyncHandler(async (req, res) => {
  const employeeId = req.user.employee?._id;
  if (!employeeId) {
    throw createHttpError(400, "No employee profile linked to this account");
  }

  const today = getTodayString();
  const existing = await Attendance.findOne({ employee: employeeId, date: today });

  if (existing && existing.checkIn) {
    throw createHttpError(400, "You have already checked in today");
  }

  const record = await Attendance.create({
    employee: employeeId,
    date: today,
    checkIn: new Date(),
    status: "Present",
  });

  res.status(201).json({
    success: true,
    message: "Checked in successfully",
    data: record,
  });
});

// @desc    Check out for today & calculate working hours
// @route   POST /api/attendance/checkout
// @access  Private
const checkOut = asyncHandler(async (req, res) => {
  const employeeId = req.user.employee?._id;
  if (!employeeId) {
    throw createHttpError(400, "No employee profile linked to this account");
  }

  const today = getTodayString();
  const record = await Attendance.findOne({ employee: employeeId, date: today });

  if (!record || !record.checkIn) {
    throw createHttpError(400, "Please check in before checking out");
  }

  if (record.checkOut) {
    throw createHttpError(400, "You have already checked out today");
  }

  const checkOutTime = new Date();
  const diffHours = (checkOutTime - record.checkIn) / (1000 * 60 * 60);
  const workingHours = Math.max(0, Number(diffHours.toFixed(2)));

  record.checkOut = checkOutTime;
  record.workingHours = workingHours;
  record.status = workingHours < 4 ? "Half-day" : "Present";
  await record.save();

  res.json({
    success: true,
    message: `Checked out successfully (${workingHours} hrs)`,
    data: record,
  });
});

// @desc    Get current user's today attendance status
// @route   GET /api/attendance/today
// @access  Private
const getTodayStatus = asyncHandler(async (req, res) => {
  const employeeId = req.user.employee?._id;
  if (!employeeId) {
    return res.json({ success: true, data: null });
  }

  const record = await Attendance.findOne({
    employee: employeeId,
    date: getTodayString(),
  });

  res.json({ success: true, data: record || null });
});

// @desc    Get attendance history (role-scoped)
// @route   GET /api/attendance
// @access  Private
const getAttendance = asyncHandler(async (req, res) => {
  const { month, employee, mine } = req.query;
  const filter = {};

  if (req.user.role === "employee" || mine === "true") {
    filter.employee = req.user.employee?._id;
  } else if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    const teamEmps = await Employee.find({
      $or: [{ department: { $in: managedIds } }, { _id: req.user.employee?._id }],
    }).select("_id");
    const allowedIds = teamEmps.map((e) => e._id);

    if (employee) {
      const allowed = allowedIds.some((id) => id.toString() === employee);
      if (!allowed) {
        throw createHttpError(403, "Cannot view attendance outside your team");
      }
      filter.employee = employee;
    } else {
      filter.employee = { $in: allowedIds };
    }
  } else if (employee) {
    filter.employee = employee;
  }

  if (month && /^\d{4}-\d{2}$/.test(month)) {
    filter.date = { $regex: `^${month}` };
  }

  const records = await Attendance.find(filter)
    .populate({
      path: "employee",
      select: "name employeeId designation department",
      populate: { path: "department", select: "name" },
    })
    .sort({ date: -1, createdAt: -1 })
    .limit(200)
    .lean();

  res.json({ success: true, count: records.length, data: records });
});

// @desc    Monthly attendance summary report per employee
// @route   GET /api/attendance/report?month=YYYY-MM
// @access  Private (admin, manager)
const getMonthlyReport = asyncHandler(async (req, res) => {
  const month = req.query.month || getTodayString().slice(0, 7);

  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw createHttpError(400, "Month must be in YYYY-MM format");
  }

  const empFilter = { status: "Active" };
  if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    empFilter.$or = [
      { department: { $in: managedIds } },
      { _id: req.user.employee?._id },
    ];
  }

  const employees = await Employee.find(empFilter)
    .populate("department", "name")
    .select("employeeId name designation department")
    .sort({ name: 1 })
    .lean();

  const empIds = employees.map((e) => e._id);
  const records = await Attendance.find({
    employee: { $in: empIds },
    date: { $regex: `^${month}` },
  }).lean();

  const summaryMap = {};
  employees.forEach((emp) => {
    summaryMap[emp._id.toString()] = {
      employee: emp,
      presentDays: 0,
      halfDays: 0,
      absentDays: 0,
      totalHours: 0,
    };
  });

  records.forEach((r) => {
    const entry = summaryMap[r.employee.toString()];
    if (!entry) return;
    if (r.status === "Present") entry.presentDays += 1;
    else if (r.status === "Half-day") entry.halfDays += 1;
    else if (r.status === "Absent") entry.absentDays += 1;
    entry.totalHours = Number((entry.totalHours + (r.workingHours || 0)).toFixed(2));
  });

  res.json({
    success: true,
    month,
    data: Object.values(summaryMap),
  });
});

module.exports = {
  checkIn,
  checkOut,
  getTodayStatus,
  getAttendance,
  getMonthlyReport,
};
