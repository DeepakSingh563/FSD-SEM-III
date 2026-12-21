const express = require("express");
const {
  applyLeave,
  getLeaves,
  updateLeaveStatus,
} = require("../controllers/leaveController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.post("/", applyLeave);
router.get("/", getLeaves);
router.put("/:id/status", authorize("admin", "manager"), updateLeaveStatus);

module.exports = router;
