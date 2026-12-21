const express = require("express");
const {
  getDepartments,
  getDepartmentEmployees,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} = require("../controllers/departmentController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/", getDepartments);
router.post("/", authorize("admin"), createDepartment);
router.get("/:id/employees", authorize("admin", "manager"), getDepartmentEmployees);
router.put("/:id", authorize("admin"), updateDepartment);
router.delete("/:id", authorize("admin"), deleteDepartment);

module.exports = router;
