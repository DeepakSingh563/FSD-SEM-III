const express = require("express");
const {
  getPayrolls,
  getPayrollById,
  createPayroll,
  updatePayroll,
  deletePayroll,
} = require("../controllers/payrollController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/", getPayrolls);
router.post("/", authorize("admin"), createPayroll);
router.get("/:id", getPayrollById);
router.put("/:id", authorize("admin"), updatePayroll);
router.delete("/:id", authorize("admin"), deletePayroll);

module.exports = router;
