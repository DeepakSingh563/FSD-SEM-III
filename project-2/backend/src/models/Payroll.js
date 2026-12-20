const mongoose = require("mongoose");

const payrollSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee reference is required"],
    },
    month: {
      type: Number,
      required: [true, "Month is required"],
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: [true, "Year is required"],
      min: 2000,
    },
    basicSalary: {
      type: Number,
      required: [true, "Basic salary is required"],
      min: 0,
    },
    allowances: {
      type: Number,
      default: 0,
      min: 0,
    },
    deductions: {
      type: Number,
      default: 0,
      min: 0,
    },
    netPay: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["Draft", "Paid"],
      default: "Draft",
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Only one payroll record per employee per month & year
payrollSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });

// Always compute netPay on the server so clients cannot tamper with totals
payrollSchema.pre("save", function (next) {
  this.netPay = Math.max(0, this.basicSalary + this.allowances - this.deductions);
  next();
});

module.exports = mongoose.model("Payroll", payrollSchema);
