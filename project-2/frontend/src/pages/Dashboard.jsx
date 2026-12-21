import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  Wallet,
  Clock,
  Building2,
  ArrowRight,
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import {
  formatCurrency,
  formatTime,
  getErrorMessage,
  MONTH_NAMES,
} from "../utils/formatters";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const StatCard = ({ title, value, subtitle, icon: Icon, tone = "indigo" }) => {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    rose: "bg-rose-50 text-rose-600",
    amber: "bg-amber-50 text-amber-600",
    sky: "bg-sky-50 text-sky-600",
  };

  return (
    <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const res = await api.get("/dashboard/summary");
        setSummary(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err, "Failed to load dashboard"));
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  // Employee Dashboard
  if (user?.role === "employee") {
    const trendData = {
      labels: summary.attendanceTrend.map((d) => d.label),
      datasets: [
        {
          label: "Hours Worked",
          data: summary.attendanceTrend.map((d) => d.hours),
          backgroundColor: "#4f46e5",
          borderRadius: 6,
        },
      ],
    };

    const balance = summary.leaveBalance || { casual: 0, sick: 0, earned: 0 };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Employee Dashboard</h1>
            <p className="text-sm text-slate-500">
              Track your attendance, leave balances, and salary slips.
            </p>
          </div>
          <Link
            to="/attendance"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to Check-in / Out <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Today Status"
            value={summary.todayAttendance ? summary.todayAttendance.status : "Not marked"}
            subtitle={
              summary.todayAttendance?.checkIn
                ? `In: ${formatTime(summary.todayAttendance.checkIn)}`
                : "Remember to check in"
            }
            icon={Clock}
            tone={summary.todayAttendance ? "emerald" : "amber"}
          />
          <StatCard
            title="Present This Month"
            value={summary.daysPresentThisMonth}
            subtitle={`${summary.totalHoursThisMonth} total hrs`}
            icon={UserCheck}
            tone="indigo"
          />
          <StatCard
            title="Pending Leaves"
            value={summary.myPendingLeaves}
            subtitle="Awaiting review"
            icon={CalendarClock}
            tone="amber"
          />
          <StatCard
            title="Latest Net Pay"
            value={
              summary.latestPayroll
                ? formatCurrency(summary.latestPayroll.netPay)
                : "—"
            }
            subtitle={
              summary.latestPayroll
                ? `${MONTH_NAMES[summary.latestPayroll.month - 1]} ${summary.latestPayroll.year}`
                : "No slip yet"
            }
            icon={Wallet}
            tone="sky"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Hours Worked (Last 7 Days)
            </h2>
            <div className="h-64">
              <Bar
                data={trendData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: { y: { beginAtZero: true } },
                }}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                Leave Balances
              </h2>
              <div className="space-y-3">
                {[
                  { label: "Casual Leave", value: balance.casual, color: "bg-indigo-600" },
                  { label: "Sick Leave", value: balance.sick, color: "bg-emerald-600" },
                  { label: "Earned Leave", value: balance.earned, color: "bg-amber-500" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                      <span className="text-sm font-medium text-slate-700">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-slate-900">
                      {item.value} days
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {summary.latestPayroll && (
              <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 border border-slate-200">
                <span className="text-xs font-medium text-slate-600">Latest Slip</span>
                <StatusBadge value={summary.latestPayroll.status} />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Admin / Manager Dashboard
  const attendanceChartData = {
    labels: summary.attendanceTrend.map((d) => d.label),
    datasets: [
      {
        label: "Present",
        data: summary.attendanceTrend.map((d) => d.present),
        backgroundColor: "#10b981",
        borderRadius: 6,
      },
      {
        label: "Absent",
        data: summary.attendanceTrend.map((d) => d.absent),
        backgroundColor: "#f43f5e",
        borderRadius: 6,
      },
    ],
  };

  const deptChartData = {
    labels: summary.departmentBreakdown.map((d) => d.name),
    datasets: [
      {
        data: summary.departmentBreakdown.map((d) => d.count),
        backgroundColor: ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6"],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {user?.role === "admin" ? "HR Admin Dashboard" : "Manager Dashboard"}
          </h1>
          <p className="text-sm text-slate-500">
            Live overview of workforce, attendance, leaves, and payroll.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/leaves"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Review Leaves
          </Link>
          <Link
            to="/attendance"
            className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Mark Attendance
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Employees"
          value={summary.totalEmployees}
          subtitle={user?.role === "admin" ? "Active workforce" : "Your team"}
          icon={Users}
          tone="indigo"
        />
        <StatCard
          title="Departments"
          value={summary.departmentCount}
          subtitle="Active units"
          icon={Building2}
          tone="sky"
        />
        <StatCard
          title="Present Today"
          value={summary.presentToday}
          subtitle="Checked in"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          title="Absent Today"
          value={summary.absentToday}
          subtitle="Not checked in"
          icon={UserX}
          tone="rose"
        />
        <StatCard
          title="Pending Leaves"
          value={summary.pendingLeaves}
          subtitle="Need decision"
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Attendance Trend (Last 7 Days)
          </h2>
          <div className="h-72">
            <Bar
              data={attendanceChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: "bottom" } },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Employees by Department
          </h2>
          {summary.departmentBreakdown.length > 0 ? (
            <div className="h-72 flex items-center justify-center">
              <Doughnut
                data={deptChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: "bottom" } },
                }}
              />
            </div>
          ) : (
            <p className="text-sm text-slate-500">No department data yet.</p>
          )}
        </div>
      </div>

      {/* Payroll Summary Card */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Payroll Summary — {MONTH_NAMES[summary.payrollSummary.month - 1]}{" "}
              {summary.payrollSummary.year}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatCurrency(summary.payrollSummary.totalNetPay)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 font-medium text-emerald-700">
            {summary.payrollSummary.paidCount} Paid
          </span>
          <span className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 font-medium text-slate-700">
            {summary.payrollSummary.draftCount} Draft
          </span>
          <Link
            to="/payroll"
            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 ml-2"
          >
            View Payroll <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
