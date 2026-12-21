import { useEffect, useState, useCallback } from "react";
import { Plus, Check, X } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import { formatDate, getErrorMessage } from "../utils/formatters";

const EMPTY_FORM = {
  leaveType: "Casual",
  startDate: "",
  endDate: "",
  reason: "",
};

const Leaves = () => {
  const { user, refreshUser } = useAuth();
  const canReview = user?.role === "admin" || user?.role === "manager";

  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [mineOnly, setMineOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [reviewLeave, setReviewLeave] = useState(null);
  const [reviewAction, setReviewAction] = useState("Approved");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (mineOnly) params.mine = "true";
      const res = await api.get("/leaves", { params });
      setLeaves(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load leaves"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, mineOnly]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.post("/leaves", form);
      setMessage("Leave request submitted successfully.");
      setApplyOpen(false);
      setForm(EMPTY_FORM);
      loadLeaves();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to apply for leave"));
    } finally {
      setSubmitting(false);
    }
  };

  const openReview = (leave, action) => {
    setReviewLeave(leave);
    setReviewAction(action);
    setReviewComment("");
    setError("");
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewing(true);
    setError("");
    setMessage("");
    try {
      const res = await api.put(`/leaves/${reviewLeave._id}/status`, {
        status: reviewAction,
        reviewComment,
      });
      setMessage(res.data.message);
      setReviewLeave(null);
      await Promise.all([loadLeaves(), refreshUser()]);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update leave status"));
    } finally {
      setReviewing(false);
    }
  };

  const balance = user?.employee?.leaveBalance || { casual: 0, sick: 0, earned: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leave Management</h1>
          <p className="text-sm text-slate-500">
            Apply for leave, track balances, and manage approvals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY_FORM);
            setError("");
            setApplyOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Apply for Leave
        </button>
      </div>

      {/* Leave Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Casual Leave Balance", value: balance.casual, accent: "border-l-indigo-600" },
          { label: "Sick Leave Balance", value: balance.sick, accent: "border-l-emerald-600" },
          { label: "Earned Leave Balance", value: balance.earned, accent: "border-l-amber-500" },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-2xl bg-white p-5 border border-slate-200 border-l-4 ${item.accent} shadow-sm`}
          >
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {item.value} <span className="text-sm font-medium text-slate-500">days left</span>
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {["", "Pending", "Approved", "Rejected"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                statusFilter === st
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st || "All"}
            </button>
          ))}
        </div>

        {canReview && (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={mineOnly}
              onChange={(e) => setMineOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Only my requests
          </label>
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

      {/* Leave Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                {canReview && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading leave requests...
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No leave requests found.
                  </td>
                </tr>
              ) : (
                leaves.map((lv) => {
                  const isOwn = lv.employee?._id === user?.employee?._id;
                  return (
                    <tr key={lv._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {lv.employee?.name || "—"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {lv.employee?.department?.name || lv.employee?.employeeId}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {lv.leaveType}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(lv.startDate)} → {formatDate(lv.endDate)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {lv.totalDays}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs">
                        <p className="truncate">{lv.reason}</p>
                        {lv.reviewComment && (
                          <p className="text-xs text-slate-400 italic mt-0.5 truncate">
                            Note: {lv.reviewComment}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={lv.status} />
                      </td>
                      {canReview && (
                        <td className="px-4 py-3 text-right">
                          {lv.status === "Pending" && !isOwn ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openReview(lv, "Approved")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => openReview(lv, "Rejected")}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {lv.reviewedBy ? `By ${lv.reviewedBy.name}` : "—"}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Leave Type
            </label>
            <select
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="Casual">Casual ({balance.casual} left)</option>
              <option value="Sick">Sick ({balance.sick} left)</option>
              <option value="Earned">Earned ({balance.earned} left)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason
            </label>
            <textarea
              rows={3}
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Briefly explain your leave request..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApplyOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Leave Modal */}
      <Modal
        open={Boolean(reviewLeave)}
        onClose={() => setReviewLeave(null)}
        title={`${reviewAction === "Approved" ? "Approve" : "Reject"} Leave Request`}
      >
        {reviewLeave && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm space-y-1">
              <p className="font-semibold text-slate-900">
                {reviewLeave.employee?.name} — {reviewLeave.leaveType} Leave ({reviewLeave.totalDays} day(s))
              </p>
              <p className="text-xs text-slate-600">
                {formatDate(reviewLeave.startDate)} → {formatDate(reviewLeave.endDate)}
              </p>
              <p className="text-xs text-slate-700">{reviewLeave.reason}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Review Comment (optional)
              </label>
              <textarea
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Add a note for the employee..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewLeave(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                  reviewAction === "Approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {reviewing ? "Saving..." : `Confirm ${reviewAction}`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default Leaves;
