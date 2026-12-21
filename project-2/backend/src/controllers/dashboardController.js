const Employee = require("../models/Employee");
const Department = require("../models/Department");
const Attendance = require("../models/Attendance");
const Leave = require("../models/Leave");
const Payroll = require("../models/Payroll");
const asyncHandler = require("../utils/asyncHandler");
const { getTodayString, getManagedDepartmentIds } = require("../utils/helpers");

// @desc    Dashboard KPIs and chart data (role-aware)
// @route   GET /api/dashboard/summary
// @access  Private
const getDashboardSummary = asyncHandler(async (req, res) => {
  const today = getTodayString();
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  // Build last 7 dates array (YYYY-MM-DD)
  const last7Dates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    last7Dates.push(d.toISOString().slice(0, 10));
  }

  if (req.user.role === "employee") {
    const empId = req.user.employee?._id;
    const monthPrefix = today.slice(0, 7);

    const [
      todayAttendance,
      monthAttendance,
      recentAttendance,
      myPendingLeaves,
      latestPayroll,
      employeeDoc,
    ] = await Promise.all([
      Attendance.findOne({ employee: empId, date: today }).lean(),
      Attendance.find({ employee: empId, date: { $regex: `^${monthPrefix}` } })
        .select("status workingHours")
        .lean(),
      Attendance.find({ employee: empId, date: { $in: last7Dates } })
        .select("date workingHours")
        .lean(),
      Leave.countDocuments({ employee: empId, status: "Pending" }),
      Payroll.findOne({ employee: empId }).sort({ year: -1, month: -1 }).lean(),
      Employee.findById(empId).select("leaveBalance").lean(),
    ]);

    const recentByDate = new Map(recentAttendance.map((a) => [a.date, a.workingHours || 0]));
    const attendanceTrend = last7Dates.map((date) => ({
      date,
      label: date.slice(5),
      hours: recentByDate.get(date) || 0,
    }));

    const totalHoursThisMonth = Number(
      monthAttendance.reduce((sum, r) => sum + (r.workingHours || 0), 0).toFixed(2)
    );

    return res.json({
      success: true,
      role: "employee",
      data: {
        todayAttendance,
        daysPresentThisMonth: monthAttendance.filter((a) => a.status !== "Absent").length,
        totalHoursThisMonth,
        myPendingLeaves,
        leaveBalance: employeeDoc?.leaveBalance || { casual: 0, sick: 0, earned: 0 },
        latestPayroll,
        attendanceTrend,
      },
    });
  }

  // Admin & Manager summary
  const empFilter = { status: "Active" };
  let managedDeptIds = [];
  if (req.user.role === "manager") {
    managedDeptIds = await getManagedDepartmentIds(req.user.employee?._id);
    empFilter.$or = [
      { department: { $in: managedDeptIds } },
      { _id: req.user.employee?._id },
    ];
  }

  const scopedEmployees = await Employee.find(empFilter).select("_id department").lean();
  const scopedIds = scopedEmployees.map((e) => e._id);
  const totalEmployees = scopedEmployees.length;

  const [
    allDepartments,
    todayPresentRecords,
    pendingLeaves,
    recentAttendance,
    monthPayrolls,
  ] = await Promise.all([
    Department.find().select("name").sort({ name: 1 }).lean(),
    Attendance.find({
      employee: { $in: scopedIds },
      date: today,
      status: { $in: ["Present", "Half-day"] },
    }).select("employee"),
    Leave.countDocuments({ employee: { $in: scopedIds }, status: "Pending" }),
    Attendance.find({
      employee: { $in: scopedIds },
      date: { $in: last7Dates },
      status: { $in: ["Present", "Half-day"] },
    })
      .select("date")
      .lean(),
    Payroll.find({
      ...(req.user.role === "admin" ? {} : { employee: req.user.employee?._id }),
      month: currentMonth,
      year: currentYear,
    }).lean(),
  ]);

  const presentToday = todayPresentRecords.length;
  const absentToday = Math.max(0, totalEmployees - presentToday);

  // Department-wise employee counts
  const deptCountsMap = {};
  scopedEmployees.forEach((emp) => {
    const key = emp.department ? emp.department.toString() : "unassigned";
    deptCountsMap[key] = (deptCountsMap[key] || 0) + 1;
  });

  const departmentBreakdown = allDepartments
    .map((dept) => ({
      name: dept.name,
      count: deptCountsMap[dept._id.toString()] || 0,
    }))
    .filter((item) => (req.user.role === "admin" ? true : item.count > 0));

  // 7-day attendance trend
  const attendanceTrend = last7Dates.map((date) => {
    const present = recentAttendance.filter((a) => a.date === date).length;
    return {
      date,
      label: date.slice(5),
      present,
      absent: Math.max(0, totalEmployees - present),
    };
  });

  // Payroll summary for current month
  const payrollSummary = {
    month: currentMonth,
    year: currentYear,
    totalNetPay: monthPayrolls.reduce((sum, p) => sum + (p.netPay || 0), 0),
    paidCount: monthPayrolls.filter((p) => p.status === "Paid").length,
    draftCount: monthPayrolls.filter((p) => p.status === "Draft").length,
  };

  res.json({
    success: true,
    role: req.user.role,
    data: {
      totalEmployees,
      departmentCount: allDepartments.length,
      presentToday,
      absentToday,
      pendingLeaves,
      payrollSummary,
      departmentBreakdown,
      attendanceTrend,
    },
  });
});

module.exports = { getDashboardSummary };
