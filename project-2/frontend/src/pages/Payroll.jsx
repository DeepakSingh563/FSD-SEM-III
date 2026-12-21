import { useEffect, useState, useCallback } from "react";
import { Plus, FileText, Printer, CheckCircle2, Trash2 } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  MONTH_NAMES,
} from "../utils/formatters";

const now = new Date();
const EMPTY_FORM = {
  employee: "",
  month: now.getMonth() + 1,
  year: now.getFullYear(),
  basicSalary: "",
  allowances: 0,
  deductions: 0,
  status: "Draft",
};

const Payroll = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [payrolls, setPayrolls] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [slip, setSlip] = useState(null);

  const loadPayrolls = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/payroll");
      setPayrolls(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load payroll records"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayrolls();
    if (isAdmin) {
      api
        .get("/employees")
        .then((res) => setEmployees(res.data.data || []))
        .catch(() => {});
    }
  }, [loadPayrolls, isAdmin]);

  const handleEmployeeSelect = (empId) => {
    const selected = employees.find((e) => e._id === empId);
    setForm((prev) => ({
      ...prev,
      employee: empId,
      basicSalary: selected ? selected.salary : "",
    }));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post("/payroll", form);
      setMessage("Payroll generated successfully.");
      setModalOpen(false);
      setForm(EMPTY_FORM);
      loadPayrolls();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to generate payroll"));
    } finally {
      setSaving(false);
    }
  };

  const markPaid = async (record) => {
    setError("");
    setMessage("");
    try {
      await api.put(`/payroll/${record._id}`, { status: "Paid" });
      setMessage(
        `Marked ${record.employee?.name}'s ${MONTH_NAMES[record.month - 1]} salary as Paid.`
      );
      loadPayrolls();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to mark payroll as paid"));
    }
  };

  const handleDelete = async (record) => {
    if (!window.confirm("Delete this payroll record?")) return;
    try {
      await api.delete(`/payroll/${record._id}`);
      setMessage("Payroll record deleted.");
      loadPayrolls();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete payroll"));
    }
  };

  const previewNet = Math.max(
    0,
    (Number(form.basicSalary) || 0) +
      (Number(form.allowances) || 0) -
      (Number(form.deductions) || 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "Generate monthly payroll, track payments, and print salary slips."
              : "View and print your monthly salary slips."}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM);
              setError("");
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Generate Payroll
          </button>
        )}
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

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3 text-right">Basic</th>
                <th className="px-4 py-3 text-right">Allowances</th>
                <th className="px-4 py-3 text-right">Deductions</th>
                <th className="px-4 py-3 text-right">Net Pay</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading payroll records...
                  </td>
                </tr>
              ) : payrolls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No payroll records found.
                  </td>
                </tr>
              ) : (
                payrolls.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {p.employee?.name || "—"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {p.employee?.employeeId}
                        {p.employee?.department?.name
                          ? ` • ${p.employee.department.name}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {MONTH_NAMES[p.month - 1]} {p.year}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatCurrency(p.basicSalary)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700">
                      +{formatCurrency(p.allowances)}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-600">
                      -{formatCurrency(p.deductions)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatCurrency(p.netPay)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSlip(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <FileText className="h-3.5 w-3.5" /> Slip
                        </button>
                        {isAdmin && p.status !== "Paid" && (
                          <button
                            type="button"
                            onClick={() => markPaid(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Payroll Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Generate Monthly Payroll"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Employee
            </label>
            <select
              required
              value={form.employee}
              onChange={(e) => handleEmployeeSelect(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">— Select employee —</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} ({emp.employeeId}) — {formatCurrency(emp.salary)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Month
              </label>
              <select
                value={form.month}
                onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {MONTH_NAMES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Year
              </label>
              <input
                type="number"
                required
                min={2000}
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Basic Salary (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                value={form.basicSalary}
                onChange={(e) => setForm({ ...form, basicSalary: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Allowances (₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.allowances}
                onChange={(e) => setForm({ ...form, allowances: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Deductions (₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.deductions}
                onChange={(e) => setForm({ ...form, deductions: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3">
            <span className="text-sm font-medium text-indigo-800">
              Estimated Net Pay
            </span>
            <span className="text-lg font-bold text-indigo-900">
              {formatCurrency(previewNet)}
            </span>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Initial Status
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="Draft">Draft</option>
              <option value="Paid">Paid</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "Generating..." : "Generate"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Salary Slip Modal */}
      <Modal
        open={Boolean(slip)}
        onClose={() => setSlip(null)}
        title="Salary Slip"
        maxWidth="max-w-xl"
      >
        {slip && (
          <div>
            <div className="printable-slip rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">HRMS Portal</h3>
                  <p className="text-xs text-slate-500">Monthly Salary Statement</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-indigo-700">
                    {MONTH_NAMES[slip.month - 1]} {slip.year}
                  </p>
                  <StatusBadge value={slip.status} className="mt-1" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Employee Name</p>
                  <p className="font-semibold text-slate-900">
                    {slip.employee?.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Employee ID</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {slip.employee?.employeeId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Department</p>
                  <p className="font-medium text-slate-800">
                    {slip.employee?.department?.name || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Designation</p>
                  <p className="font-medium text-slate-800">
                    {slip.employee?.designation}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="text-slate-700">{slip.employee?.email}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Payment Date</p>
                  <p className="text-slate-700">
                    {slip.paidAt ? formatDate(slip.paidAt) : "Pending"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden text-sm">
                <div className="flex justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <span>Component</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600">Basic Salary</span>
                    <span className="font-medium">{formatCurrency(slip.basicSalary)}</span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600">Allowances</span>
                    <span className="font-medium text-emerald-700">
                      +{formatCurrency(slip.allowances)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600">Deductions</span>
                    <span className="font-medium text-rose-600">
                      -{formatCurrency(slip.deductions)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-3 bg-indigo-50 font-bold text-indigo-900">
                    <span>Net Pay</span>
                    <span>{formatCurrency(slip.netPay)}</span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                This is a system-generated salary slip. No signature required.
              </p>
            </div>

            <div className="mt-4 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setSlip(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Payroll;
