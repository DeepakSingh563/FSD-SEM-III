const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Department = require("../models/Department");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Leave = require("../models/Leave");
const Payroll = require("../models/Payroll");
const Notification = require("../models/Notification");

dotenv.config();

const shouldReset = process.argv.includes("--reset");

const seed = async () => {
  try {
    await connectDB();

    if (mongoose.connection.readyState !== 1) {
      throw new Error("Database not connected. Check MONGO_URI in backend/.env");
    }

    if (shouldReset) {
      console.log("Resetting existing collections...");
      await Promise.all([
        Notification.deleteMany({}),
        Payroll.deleteMany({}),
        Leave.deleteMany({}),
        Attendance.deleteMany({}),
        User.deleteMany({}),
        Employee.deleteMany({}),
        Department.deleteMany({}),
      ]);
    }

    // Avoid duplicating seed data if already seeded
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      console.log("Database already has data. Run with --reset to re-seed cleanly.");
      process.exit(0);
    }

    // 1. Departments
    const [hrDept, itDept, financeDept] = await Department.insertMany([
      { name: "HR", description: "Human Resources and recruitment operations" },
      { name: "IT", description: "Software engineering and technical support" },
      { name: "Finance", description: "Accounting, budgets, and payroll" },
    ]);

    // 2. Employees
    const [adminEmp, managerEmp, devEmp, analystEmp] = await Employee.insertMany([
      {
        employeeId: "EMP101",
        name: "Ananya Verma",
        email: "admin@hrms.com",
        phone: "9876543210",
        department: hrDept._id,
        designation: "HR Manager",
        joiningDate: new Date("2025-01-15"),
        salary: 75000,
        status: "Active",
      },
      {
        employeeId: "EMP102",
        name: "Rohan Mehta",
        email: "manager@hrms.com",
        phone: "9876543211",
        department: itDept._id,
        designation: "Engineering Manager",
        joiningDate: new Date("2025-03-01"),
        salary: 85000,
        status: "Active",
      },
      {
        employeeId: "EMP103",
        name: "Rahul Sharma",
        email: "rahul@hrms.com",
        phone: "9876543212",
        department: itDept._id,
        designation: "Software Developer",
        joiningDate: new Date("2026-01-10"),
        salary: 45000,
        status: "Active",
      },
      {
        employeeId: "EMP104",
        name: "Priya Nair",
        email: "priya@hrms.com",
        phone: "9876543213",
        department: financeDept._id,
        designation: "Financial Analyst",
        joiningDate: new Date("2025-08-20"),
        salary: 52000,
        status: "Active",
      },
    ]);

    // 3. Link managers back to departments
    hrDept.manager = adminEmp._id;
    itDept.manager = managerEmp._id;
    await Promise.all([hrDept.save(), itDept.save()]);

    // 4. User login accounts (User.create runs pre("save") bcrypt hashing)
    const [adminUser, managerUser, devUser, analystUser] = await Promise.all([
      User.create({
        name: adminEmp.name,
        email: adminEmp.email,
        password: "password123",
        role: "admin",
        employee: adminEmp._id,
      }),
      User.create({
        name: managerEmp.name,
        email: managerEmp.email,
        password: "password123",
        role: "manager",
        employee: managerEmp._id,
      }),
      User.create({
        name: devEmp.name,
        email: devEmp.email,
        password: "password123",
        role: "employee",
        employee: devEmp._id,
      }),
      User.create({
        name: analystEmp.name,
        email: analystEmp.email,
        password: "password123",
        role: "employee",
        employee: analystEmp._id,
      }),
    ]);

    // 5. Sample Attendance (today)
    const today = new Date().toISOString().slice(0, 10);
    await Attendance.insertMany([
      {
        employee: adminEmp._id,
        date: today,
        checkIn: new Date(`${today}T09:00:00.000Z`),
        checkOut: new Date(`${today}T17:30:00.000Z`),
        workingHours: 8.5,
        status: "Present",
      },
      {
        employee: managerEmp._id,
        date: today,
        checkIn: new Date(`${today}T09:15:00.000Z`),
        status: "Present",
      },
      {
        employee: devEmp._id,
        date: today,
        checkIn: new Date(`${today}T09:30:00.000Z`),
        status: "Present",
      },
    ]);

    // 6. Sample Leave requests (use Leave.create so totalDays pre("save") runs)
    await Leave.create([
      {
        employee: devEmp._id,
        leaveType: "Casual",
        startDate: new Date("2026-12-24"),
        endDate: new Date("2026-12-25"),
        reason: "Family function",
        status: "Pending",
      },
      {
        employee: analystEmp._id,
        leaveType: "Sick",
        startDate: new Date("2026-12-10"),
        endDate: new Date("2026-12-10"),
        reason: "Medical checkup",
        status: "Approved",
        reviewedBy: adminEmp._id,
        reviewComment: "Approved. Get well soon!",
      },
    ]);

    // 7. Sample Payroll (use Payroll.create so netPay pre("save") runs)
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    await Payroll.create([
      {
        employee: adminEmp._id,
        month,
        year,
        basicSalary: 75000,
        allowances: 10000,
        deductions: 5000,
        status: "Paid",
        paidAt: now,
      },
      {
        employee: managerEmp._id,
        month,
        year,
        basicSalary: 85000,
        allowances: 12000,
        deductions: 6000,
        status: "Paid",
        paidAt: now,
      },
      {
        employee: devEmp._id,
        month,
        year,
        basicSalary: 45000,
        allowances: 5000,
        deductions: 2500,
        status: "Draft",
      },
    ]);

    // 8. Sample Notifications
    await Notification.insertMany([
      {
        recipient: managerUser._id,
        message: "Rahul Sharma applied for 2 days of Casual leave.",
        type: "leave",
      },
      {
        recipient: analystUser._id,
        message: "Your Sick leave for 2026-12-10 was approved.",
        type: "leave",
      },
      {
        recipient: adminUser._id,
        message: "Welcome to HRMS! Sample data is ready.",
        type: "general",
      },
      {
        recipient: devUser._id,
        message: "Your payroll draft for this month is ready to review.",
        type: "payroll",
      },
    ]);

    console.log("Seed complete!");
    console.log("Demo accounts (all use password: password123):");
    console.log("  Admin   : admin@hrms.com");
    console.log("  Manager : manager@hrms.com");
    console.log("  Employee: rahul@hrms.com");
    console.log("  Employee: priya@hrms.com");
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seed();
