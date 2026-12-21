const mongoose = require("mongoose");

const leaveSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee reference is required"],
    },
    leaveType: {
      type: String,
      enum: ["Casual", "Sick", "Earned"],
      required: [true, "Leave type is required"],
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
    },
    totalDays: {
      type: Number,
      min: [1, "Leave must be at least 1 day"],
    },
    reason: {
      type: String,
      required: [true, "Reason for leave is required"],
      trim: true,
      maxlength: [400, "Reason cannot exceed 400 characters"],
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

// Validate dates and calculate inclusive totalDays automatically
leaveSchema.pre("save", function (next) {
  const start = new Date(this.startDate);
  const end = new Date(this.endDate);

  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());

  if (endUtc < startUtc) {
    const error = new Error("End date cannot be before start date");
    error.statusCode = 400;
    return next(error);
  }

  const diffDays = Math.floor((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
  this.totalDays = diffDays;
  next();
});

// Speed up role-scoped lists and pending leave badges
leaveSchema.index({ employee: 1, status: 1 });
leaveSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Leave", leaveSchema);
