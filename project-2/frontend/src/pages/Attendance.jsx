import { useEffect, useState, useCallback } from "react";
import { LogIn, LogOut, Clock, FileSpreadsheet } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { formatTime, getErrorMessage } from "../utils/formatters";

const currentMonth = () => new Date().toISOString().slice(0, 7);

const Attendance = () => {
  const { user } = useAuth();
  const canViewReport = user?.role === "admin" || user?.role === "manager";

  const [tab, setTab] = useState("history");
  const [month, setMonth] = useState(currentMonth());
  const [todayRecord, setTodayRecord] = useState(null);
  const [records, setRecords] = useState([]);
  const [report, setReport] = useState([]);
  const [mineOnly, setMineOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadToday = useCallback(async () => {
    try {
      const res = await api.get("/attendance/today");
      setTodayRecord(res.data.data);
    } catch {
      // ignore
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month };
      if (mineOnly) params.mine = "true";
      const res = await api.get("/attendance", { params });
      setRecords(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load attendance"));
    } finally {
      setLoading(false);
    }
  }, [month, mineOnly]);

  const loadReport = useCallback(async () => {
    if (!canViewReport) return;
    setLoading(true);
    try {
      const res = await api.get("/attendance/report", { params: { month } });
      setReport(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load monthly report"));
    } finally {
      setLoading(false);
    }
  }, [month, canViewReport]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  useEffect(() => {
    if (tab === "history") loadHistory();
    else loadReport();
  }, [tab, loadHistory, loadReport]);

  const handleCheckIn = async () => {
    setActing(true);
    setError("");
    setMessage("");
    try {
      const res = await api.post("/attendance/checkin");
      setMessage(res.data.message);
      await Promise.all([loadToday(), tab === "history" ? loadHistory() : loadReport()]);
    } catch (err) {
      setError(getErrorMessage(err, "Check-in failed"));
    } finally {
      setActing(false);
    }
  };

  const handleCheckOut = async () => {
    setActing(true);
    setError("");
    setMessage("");
    try {
      const res = await api.post("/attendance/checkout");
      setMessage(res.data.message);
      await Promise.all([loadToday(), tab === "history" ? loadHistory() : loadReport()]);
    } catch (err) {
      setError(getErrorMessage(err, "Check-out failed"));
    } finally {
      setActing(false);
    }
  };

  const hasCheckedIn = Boolean(todayRecord?.checkIn);
  const hasCheckedOut = Boolean(todayRecord?.checkOut);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500">
            Mark daily check-in/out, track working hours, and inspect monthly reports.
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
        />
      </div>

      {/* Today Check-In / Check-Out Card */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-indigo-50 p-3.5 text-indigo-600">
            <Clock className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Today — {new Date().toISOString().slice(0, 10)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
              <span className="text-slate-700">
                Check-in:{" "}
                <strong className="text-slate-900">
                  {formatTime(todayRecord?.checkIn)}
                </strong>
              </span>
              <span className="text-slate-700">
                Check-out:{" "}
                <strong className="text-slate-900">
                  {formatTime(todayRecord?.checkOut)}
                </strong>
              </span>
              {todayRecord?.workingHours > 0 && (
                <span className="text-slate-700">
                  Hours:{" "}
                  <strong className="text-indigo-700">
                    {todayRecord.workingHours} hrs
                  </strong>
                </span>
              )}
              {todayRecord && <StatusBadge value={todayRecord.status} />}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!hasCheckedIn && (
            <button
              type="button"
              disabled={acting}
              onClick={handleCheckIn}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              Check In
            </button>
          )}
          {hasCheckedIn && !hasCheckedOut && (
            <button
              type="button"
              disabled={acting}
              onClick={handleCheckOut}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              Check Out
            </button>
          )}
          {hasCheckedIn && hasCheckedOut && (
            <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-sm font-medium text-emerald-700">
              Completed for today
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {/* Tabs */}
      {canViewReport && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === "history"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Attendance History
            </button>
            <button
              type="button"
              onClick={() => setTab("report")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === "report"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Monthly Report
            </button>
          </div>

          {tab === "history" && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={mineOnly}
                onChange={(e) => setMineOnly(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Show only my records
            </label>
          )}
        </div>
      )}

      {/* Tables */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {tab === "history" ? (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Check-in</th>
                  <th className="px-4 py-3">Check-out</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Loading attendance records...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No attendance records for {month}.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {rec.date}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {rec.employee?.name || "—"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {rec.employee?.employeeId}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {rec.employee?.department?.name || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatTime(rec.checkIn)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatTime(rec.checkOut)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {rec.workingHours || 0} hrs
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={rec.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-center">Present Days</th>
                  <th className="px-4 py-3 text-center">Half Days</th>
                  <th className="px-4 py-3 text-center">Absent Days</th>
                  <th className="px-4 py-3 text-right">Total Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Generating monthly report...
                    </td>
                  </tr>
                ) : report.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No employees found for this report.
                    </td>
                  </tr>
                ) : (
                  report.map((row) => (
                    <tr key={row.employee._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {row.employee.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.employee.employeeId} • {row.employee.designation}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {row.employee.department?.name || "—"}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-emerald-700">
                        {row.presentDays}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-amber-600">
                        {row.halfDays}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-rose-600">
                        {row.absentDays}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {row.totalHours} hrs
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default Attendance;
