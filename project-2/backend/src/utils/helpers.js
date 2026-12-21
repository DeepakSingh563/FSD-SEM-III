const Employee = require("../models/Employee");

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Local-safe YYYY-MM-DD formatter (uses UTC ISO date consistently across API)
const getTodayString = () => new Date().toISOString().slice(0, 10);

// Generates sequential employee codes like EMP105, EMP106...
const generateNextEmployeeId = async () => {
  const lastEmployee = await Employee.findOne({ employeeId: /^EMP\d+$/ })
    .sort({ employeeId: -1 })
    .select("employeeId");

  if (!lastEmployee) return "EMP101";

  const numericPart = parseInt(lastEmployee.employeeId.replace("EMP", ""), 10);
  if (Number.isNaN(numericPart)) {
    return `EMP${100 + (await Employee.countDocuments()) + 1}`;
  }

  return `EMP${numericPart + 1}`;
};

// Returns department IDs managed by a given employee
const getManagedDepartmentIds = async (employeeId) => {
  if (!employeeId) return [];
  const Department = require("../models/Department");
  const depts = await Department.find({ manager: employeeId }).select("_id");
  return depts.map((d) => d._id);
};

module.exports = {
  createHttpError,
  getTodayString,
  generateNextEmployeeId,
  getManagedDepartmentIds,
};
