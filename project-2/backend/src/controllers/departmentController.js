const Department = require("../models/Department");
const Employee = require("../models/Employee");
const asyncHandler = require("../utils/asyncHandler");
const { createHttpError, getManagedDepartmentIds } = require("../utils/helpers");

// @desc    Get all departments with employee counts
// @route   GET /api/departments
// @access  Private (all roles)
const getDepartments = asyncHandler(async (req, res) => {
  const departments = await Department.find()
    .populate("manager", "name employeeId email designation")
    .sort({ name: 1 })
    .lean();

  const counts = await Employee.aggregate([
    { $match: { department: { $ne: null } } },
    { $group: { _id: "$department", count: { $sum: 1 } } },
  ]);

  const countMap = {};
  counts.forEach((c) => {
    countMap[c._id.toString()] = c.count;
  });

  const data = departments.map((dept) => ({
    ...dept,
    employeeCount: countMap[dept._id.toString()] || 0,
  }));

  res.json({ success: true, data });
});

// @desc    Get employees belonging to a department
// @route   GET /api/departments/:id/employees
// @access  Private (admin, or manager of that dept)
const getDepartmentEmployees = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.params.id);
  if (!dept) throw createHttpError(404, "Department not found");

  if (req.user.role === "employee") {
    throw createHttpError(403, "Not allowed to view department roster");
  }

  if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    const isAllowed = managedIds.some((id) => id.toString() === dept._id.toString());
    if (!isAllowed) {
      throw createHttpError(403, "You can only view employees in departments you manage");
    }
  }

  const employees = await Employee.find({ department: dept._id })
    .select("employeeId name email phone designation status joiningDate")
    .sort({ name: 1 })
    .lean();

  res.json({ success: true, department: dept, data: employees });
});

// @desc    Create a department
// @route   POST /api/departments
// @access  Private (admin)
const createDepartment = asyncHandler(async (req, res) => {
  const { name, description, manager } = req.body;

  if (!name || !name.trim()) {
    throw createHttpError(400, "Department name is required");
  }

  if (manager) {
    const emp = await Employee.findById(manager);
    if (!emp) throw createHttpError(400, "Selected manager does not exist");
  }

  const department = await Department.create({
    name: name.trim(),
    description: description?.trim() || "",
    manager: manager || null,
  });

  const populated = await Department.findById(department._id).populate(
    "manager",
    "name employeeId email designation"
  );

  res.status(201).json({
    success: true,
    message: "Department created successfully",
    data: populated,
  });
});

// @desc    Update a department
// @route   PUT /api/departments/:id
// @access  Private (admin)
const updateDepartment = asyncHandler(async (req, res) => {
  const { name, description, manager } = req.body;

  const department = await Department.findById(req.params.id);
  if (!department) throw createHttpError(404, "Department not found");

  if (manager) {
    const emp = await Employee.findById(manager);
    if (!emp) throw createHttpError(400, "Selected manager does not exist");
  }

  if (name !== undefined) department.name = name.trim();
  if (description !== undefined) department.description = description.trim();
  if (manager !== undefined) department.manager = manager || null;

  await department.save();

  const populated = await Department.findById(department._id).populate(
    "manager",
    "name employeeId email designation"
  );

  res.json({
    success: true,
    message: "Department updated successfully",
    data: populated,
  });
});

// @desc    Delete a department
// @route   DELETE /api/departments/:id
// @access  Private (admin)
const deleteDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw createHttpError(404, "Department not found");

  const assignedCount = await Employee.countDocuments({ department: department._id });
  if (assignedCount > 0) {
    throw createHttpError(
      400,
      `Cannot delete "${department.name}" while ${assignedCount} employee(s) are assigned to it`
    );
  }

  await department.deleteOne();

  res.json({
    success: true,
    message: "Department deleted successfully",
  });
});

module.exports = {
  getDepartments,
  getDepartmentEmployees,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
