const Employee = require("../models/Employee");
const Department = require("../models/Department");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const {
  createHttpError,
  generateNextEmployeeId,
  getManagedDepartmentIds,
} = require("../utils/helpers");

// @desc    Get employees (search & filter)
// @route   GET /api/employees
// @access  Private (admin: all, manager: team)
const getEmployees = asyncHandler(async (req, res) => {
  if (req.user.role === "employee") {
    throw createHttpError(403, "Employees cannot browse the full employee directory");
  }

  const { search, department, status } = req.query;
  const filter = {};

  if (req.user.role === "manager") {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    filter.$or = [
      { department: { $in: managedIds } },
      { _id: req.user.employee?._id },
    ];
  }

  if (department) {
    filter.department = department;
  }

  if (status && ["Active", "Inactive"].includes(status)) {
    filter.status = status;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), "i");
    const searchCond = [
      { name: regex },
      { email: regex },
      { employeeId: regex },
      { designation: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const employees = await Employee.find(filter)
    .populate("department", "name")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, count: employees.length, data: employees });
});

// @desc    Get single employee profile
// @route   GET /api/employees/:id
// @access  Private (admin, manager of dept, or self)
const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id).populate(
    "department",
    "name description manager"
  );

  if (!employee) throw createHttpError(404, "Employee not found");

  const isSelf = req.user.employee?._id?.toString() === employee._id.toString();

  if (req.user.role === "employee" && !isSelf) {
    throw createHttpError(403, "You can only view your own profile");
  }

  if (req.user.role === "manager" && !isSelf) {
    const managedIds = await getManagedDepartmentIds(req.user.employee?._id);
    const inManagedDept =
      employee.department &&
      managedIds.some((id) => id.toString() === employee.department._id.toString());
    if (!inManagedDept) {
      throw createHttpError(403, "You can only view employees in your managed departments");
    }
  }

  const linkedUser = await User.findOne({ employee: employee._id }).select(
    "email role isActive"
  );

  res.json({
    success: true,
    data: { ...employee.toObject(), account: linkedUser || null },
  });
});

// @desc    Create a new employee (optionally create login account)
// @route   POST /api/employees
// @access  Private (admin)
const createEmployee = asyncHandler(async (req, res) => {
  const {
    employeeId,
    name,
    email,
    phone,
    department,
    designation,
    joiningDate,
    salary,
    status,
    createAccount,
    password,
    role,
  } = req.body;

  if (!name || !email || !designation || salary === undefined) {
    throw createHttpError(
      400,
      "Name, email, designation, and salary are required"
    );
  }

  if (Number(salary) < 0) {
    throw createHttpError(400, "Salary cannot be negative");
  }

  if (department) {
    const dept = await Department.findById(department);
    if (!dept) throw createHttpError(400, "Selected department does not exist");
  }

  if (createAccount) {
    if (!password || password.length < 6) {
      throw createHttpError(
        400,
        "Account password must be at least 6 characters"
      );
    }
    const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (existingUser) {
      throw createHttpError(409, "A login account with this email already exists");
    }
  }

  const finalEmployeeId = employeeId?.trim()
    ? employeeId.trim().toUpperCase()
    : await generateNextEmployeeId();

  const employee = await Employee.create({
    employeeId: finalEmployeeId,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || "",
    department: department || null,
    designation: designation.trim(),
    joiningDate: joiningDate || new Date(),
    salary: Number(salary),
    status: status || "Active",
  });

  if (createAccount) {
    await User.create({
      name: employee.name,
      email: employee.email,
      password,
      role: ["admin", "manager", "employee"].includes(role) ? role : "employee",
      employee: employee._id,
      isActive: employee.status === "Active",
    });
  }

  const populated = await Employee.findById(employee._id).populate(
    "department",
    "name"
  );

  res.status(201).json({
    success: true,
    message: "Employee added successfully",
    data: populated,
  });
});

// @desc    Update employee record (self can update phone only)
// @route   PUT /api/employees/:id
// @access  Private (admin full, employee own phone)
const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw createHttpError(404, "Employee not found");

  const isSelf = req.user.employee?._id?.toString() === employee._id.toString();

  if (req.user.role !== "admin") {
    if (!isSelf) {
      throw createHttpError(403, "Only Admin/HR can update employee records");
    }
    if (req.body.phone !== undefined) {
      employee.phone = req.body.phone.trim();
      await employee.save();
    }
    const updatedSelf = await Employee.findById(employee._id).populate(
      "department",
      "name"
    );
    return res.json({
      success: true,
      message: "Contact number updated",
      data: updatedSelf,
    });
  }

  const {
    name,
    email,
    phone,
    department,
    designation,
    joiningDate,
    salary,
    status,
    role,
  } = req.body;

  if (department) {
    const dept = await Department.findById(department);
    if (!dept) throw createHttpError(400, "Selected department does not exist");
  }

  if (salary !== undefined && Number(salary) < 0) {
    throw createHttpError(400, "Salary cannot be negative");
  }

  if (name !== undefined) employee.name = name.trim();
  if (email !== undefined) employee.email = email.trim().toLowerCase();
  if (phone !== undefined) employee.phone = phone.trim();
  if (department !== undefined) employee.department = department || null;
  if (designation !== undefined) employee.designation = designation.trim();
  if (joiningDate !== undefined) employee.joiningDate = joiningDate;
  if (salary !== undefined) employee.salary = Number(salary);
  if (status && ["Active", "Inactive"].includes(status)) employee.status = status;

  await employee.save();

  // Keep linked User account in sync
  const linkedUser = await User.findOne({ employee: employee._id });
  if (linkedUser) {
    linkedUser.name = employee.name;
    linkedUser.email = employee.email;
    linkedUser.isActive = employee.status === "Active";
    if (role && ["admin", "manager", "employee"].includes(role)) {
      linkedUser.role = role;
    }
    await linkedUser.save();
  }

  const populated = await Employee.findById(employee._id).populate(
    "department",
    "name"
  );

  res.json({
    success: true,
    message: "Employee updated successfully",
    data: populated,
  });
});

// @desc    Delete employee record
// @route   DELETE /api/employees/:id
// @access  Private (admin)
const deleteEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw createHttpError(404, "Employee not found");

  if (req.user.employee?._id?.toString() === employee._id.toString()) {
    throw createHttpError(400, "You cannot delete your own employee profile");
  }

  // Remove manager reference on any department they managed
  await Department.updateMany({ manager: employee._id }, { $set: { manager: null } });

  // Remove linked login account
  await User.deleteOne({ employee: employee._id });
  await employee.deleteOne();

  res.json({
    success: true,
    message: "Employee deleted successfully",
  });
});

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
