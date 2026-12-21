const express = require("express");
const {
  checkIn,
  checkOut,
  getTodayStatus,
  getAttendance,
  getMonthlyReport,
} = require("../controllers/attendanceController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.post("/checkin", checkIn);
router.post("/checkout", checkOut);
router.get("/today", getTodayStatus);
router.get("/report", authorize("admin", "manager"), getMonthlyReport);
router.get("/", getAttendance);

module.exports = router;
