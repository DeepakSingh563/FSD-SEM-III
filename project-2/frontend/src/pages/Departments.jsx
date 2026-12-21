import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Users, Building2 } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import { getErrorMessage } from "../utils/formatters";

const EMPTY_FORM = { name: "", description: "", manager: "" };

const Departments = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const canViewRoster = user?.role === "admin" || user?.role === "manager";

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [rosterDept, setRosterDept] = useState(null);
  const [rosterEmployees, setRosterEmployees] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const requests = [api.get("/departments")];
      if (isAdmin) requests.push(api.get("/employees"));
      const responses = await Promise.all(requests);
      setDepartments(responses[0].data.data || []);
      if (isAdmin && responses[1]) setEmployees(responses[1].data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load departments"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isAdmin]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({
      name: dept.name || "",
      description: dept.description || "",
      manager: dept.manager?._id || "",
    });
    setError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (editing) {
        await api.put(`/departments/${editing._id}`, form);
        setMessage("Department updated successfully.");
      } else {
        await api.post("/departments", form);
        setMessage("Department created successfully.");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save department"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    setError("");
    setMessage("");
    try {
      await api.delete(`/departments/${dept._id}`);
      setMessage("Department deleted.");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete department"));
    }
  };

  const openRoster = async (dept) => {
    setRosterDept(dept);
    setRosterLoading(true);
    setRosterEmployees([]);
    setError("");
    try {
      const res = await api.get(`/departments/${dept._id}/employees`);
      setRosterEmployees(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Cannot load employees for this department"));
      setRosterDept(null);
    } finally {
      setRosterLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500">
            Organize teams, assign managers, and view department-wise employees.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Department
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

      {loading ? (
        <p className="text-sm text-slate-500">Loading departments...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <div
              key={dept._id}
              className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {dept.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {dept.employeeCount} member(s)
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(dept)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(dept)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-600 min-h-[2.5rem]">
                  {dept.description || "No description provided."}
                </p>

                <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500">Manager: </span>
                  <span className="font-semibold text-slate-800">
                    {dept.manager ? `${dept.manager.name} (${dept.manager.employeeId})` : "Unassigned"}
                  </span>
                </div>
              </div>

              {canViewRoster && (
                <button
                  type="button"
                  onClick={() => openRoster(dept)}
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                >
                  <Users className="h-4 w-4" />
                  View Employees
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Department" : "Create Department"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Department Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Marketing"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What does this department handle?"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Assign Manager
            </label>
            <select
              value={form.manager}
              onChange={(e) => setForm({ ...form, manager: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">— No manager assigned —</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} ({emp.employeeId}) — {emp.designation}
                </option>
              ))}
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
              {saving ? "Saving..." : editing ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Roster Modal */}
      <Modal
        open={Boolean(rosterDept)}
        onClose={() => setRosterDept(null)}
        title={rosterDept ? `${rosterDept.name} — Employees` : "Employees"}
        maxWidth="max-w-2xl"
      >
        {rosterLoading ? (
          <p className="text-sm text-slate-500">Loading employees...</p>
        ) : rosterEmployees.length === 0 ? (
          <p className="text-sm text-slate-500">
            No employees assigned to this department yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Designation</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rosterEmployees.map((emp) => (
                  <tr key={emp._id}>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                      {emp.employeeId}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {emp.name}
                      <p className="text-xs font-normal text-slate-500">{emp.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{emp.designation}</td>
                    <td className="py-2.5">
                      <StatusBadge value={emp.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Departments;
