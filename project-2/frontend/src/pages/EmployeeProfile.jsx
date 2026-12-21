import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Mail, Phone, Building2, Calendar, Wallet, Save } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { formatCurrency, formatDate, getErrorMessage } from "../utils/formatters";

const EmployeeProfile = () => {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const targetId = id || user?.employee?._id;
  const isSelf = targetId === user?.employee?._id;

  const [employee, setEmployee] = useState(null);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!targetId) {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/employees/${targetId}`);
        setEmployee(res.data.data);
        setPhone(res.data.data.phone || "");
      } catch (err) {
        setError(getErrorMessage(err, "Failed to load profile"));
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [targetId]);

  const handleSavePhone = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await api.put(`/employees/${targetId}`, { phone });
      setEmployee((prev) => ({ ...prev, phone: res.data.data.phone }));
      setMessage("Phone number updated.");
      if (isSelf) refreshUser();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update phone number"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading profile...</p>;
  }

  if (error && !employee) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        No employee profile is linked to this account yet.
      </div>
    );
  }

  const balance = employee.leaveBalance || { casual: 0, sick: 0, earned: 0 };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          {id && (user?.role === "admin" || user?.role === "manager") && (
            <Link
              to="/employees"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
            </Link>
          )}
          <h1 className="text-2xl font-bold text-slate-900">
            {isSelf ? "My Profile" : "Employee Profile"}
          </h1>
        </div>
        <StatusBadge value={employee.status} />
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

      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-4 pb-6 border-b border-slate-100">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white">
            {employee.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{employee.name}</h2>
            <p className="text-sm text-slate-600">{employee.designation}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="font-mono text-xs rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                {employee.employeeId}
              </span>
              {employee.account?.role && <StatusBadge value={employee.account.role} />}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-6 text-sm">
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Email</p>
              <p className="font-medium text-slate-800">{employee.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Building2 className="h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-medium text-slate-800">
                {employee.department?.name || "Unassigned"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Joining Date</p>
              <p className="font-medium text-slate-800">
                {formatDate(employee.joiningDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Wallet className="h-4 w-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Basic Salary</p>
              <p className="font-medium text-slate-800">
                {formatCurrency(employee.salary)}
              </p>
            </div>
          </div>
        </div>

        {isSelf && (
          <form
            onSubmit={handleSavePhone}
            className="pt-5 border-t border-slate-100 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
                <Phone className="h-3.5 w-3.5" /> Update Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Phone"}
            </button>
          </form>
        )}
      </div>

      {/* Leave Balances */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Leave Balance Summary
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Casual Leave", value: balance.casual, color: "text-indigo-700 bg-indigo-50 border-indigo-200" },
            { label: "Sick Leave", value: balance.sick, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
            { label: "Earned Leave", value: balance.earned, color: "text-amber-700 bg-amber-50 border-amber-200" },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border p-4 ${item.color}`}
            >
              <p className="text-xs font-medium opacity-80">{item.label}</p>
              <p className="mt-1 text-2xl font-bold">{item.value} days</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default EmployeeProfile;
