import {
  Building2,
  Copy,
  Edit2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";
import useDebounce from "../hooks/useDebounce";
import useToast from "../hooks/useToast";
import { listDepartments } from "../services/departmentService";
import { createEmployee, deleteEmployee, listEmployees, updateEmployee } from "../services/employeeService";
import { getErrorMessage, getFieldErrors } from "../utils/format";

const STATUS_COLORS = {
  Active: "bg-done-soft text-done",
  Inactive: "bg-danger-soft text-danger",
};

const ROLE_COLORS = {
  admin: "bg-purple-100 text-purple-700",
  manager: "bg-blue-100 text-blue-700",
  user: "bg-paper text-ink-600",
};

function EmployeeForm({ initial = null, departments = [], onSave, onClose }) {
  const isEdit = !!initial;
  const [form, setForm] = useState({
    name: initial?.user?.name || "",
    email: initial?.user?.email || "",
    password: "",
    role: initial?.user?.role || "user",
    phone: initial?.phone || "",
    designation: initial?.designation || "",
    department: initial?.department?._id || "",
    joiningDate: initial?.joiningDate ? initial.joiningDate.slice(0, 10) : "",
    status: initial?.status || "Active",
    address: initial?.address || "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); setServerError(""); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setServerError("");
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (!payload.department) delete payload.department;
      if (!payload.joiningDate) delete payload.joiningDate;
      if (isEdit) {
        await onSave(initial._id, payload);
      } else {
        await onSave(payload);
      }
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {serverError && <ErrorMessage message={serverError} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full Name *" error={errors.name}>
          <input className={`input ${errors.name ? "input-error" : ""}`} value={form.name} onChange={(e) => set("name", e.target.value)} required />
        </FormField>
        <FormField label="Email *" error={errors.email}>
          <input type="email" className={`input ${errors.email ? "input-error" : ""}`} value={form.email} onChange={(e) => set("email", e.target.value)} required disabled={isEdit} />
        </FormField>
        {!isEdit && (
          <FormField label="Initial password (optional)" error={errors.password} hint="For a new account, leave blank to generate a temporary password. Existing accounts keep their current password.">
            <input type="password" className={`input ${errors.password ? "input-error" : ""}`} value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
          </FormField>
        )}
        <FormField label="Account role" error={errors.role}>
          <select className="input" value={form.role} onChange={(e) => set("role", e.target.value)}>
            <option value="user">Employee</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
        </FormField>
        <FormField label="Phone" error={errors.phone}>
          <input className="input" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 99999 99999" />
        </FormField>
        <FormField label="Designation" error={errors.designation}>
          <input className="input" value={form.designation} onChange={(e) => set("designation", e.target.value)} placeholder="e.g. Software Engineer" />
        </FormField>
        <FormField label="Department" error={errors.department}>
          <select className="input" value={form.department} onChange={(e) => set("department", e.target.value)}>
            <option value="">— Select Department —</option>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </FormField>
        <FormField label="Joining Date" error={errors.joiningDate}>
          <input type="date" className="input" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} />
        </FormField>
        {isEdit && (
          <FormField label="Status" error={errors.status}>
            <select className="input" value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </FormField>
        )}
        <FormField label="Address" error={errors.address} className="sm:col-span-2">
          <textarea className="input min-h-[80px]" value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Optional" rows={2} />
        </FormField>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Saving…" : isEdit ? "Update Employee" : "Add Employee"}
        </button>
      </div>
    </form>
  );
}

export default function Employees() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "admin";

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(q, 350);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = { page, limit: 20 };
      if (debouncedQ) params.q = debouncedQ;
      if (statusFilter) params.status = statusFilter;
      if (deptFilter) params.department = deptFilter;
      const data = await listEmployees(params);
      setEmployees(data.employees);
      setPagination(data.pagination);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, [page, debouncedQ, statusFilter, deptFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    listDepartments().then(setDepartments).catch((err) => setError(getErrorMessage(err)));
  }, []);
  useEffect(() => { setPage(1); }, [debouncedQ, statusFilter, deptFilter]);

  const handleCreate = async (data) => {
    const result = await createEmployee(data);
    toast.success(`Employee ${result.employee.user?.name || ""} added successfully`);
    if (result.temporaryPassword) {
      setCreatedCredentials({
        employeeId: result.employee.employeeId,
        name: result.employee.user?.name,
        email: result.employee.user?.email,
        password: result.temporaryPassword,
      });
    }
    setShowForm(false);
    load();
  };

  const handleEdit = async (id, data) => {
    await updateEmployee(id, data);
    toast.success("Employee updated");
    setEditing(null);
    load();
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteEmployee(toDelete._id);
      toast.success("Employee account deactivated; records were retained.");
      setToDelete(null);
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setDeleting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Employees</h1>
          <p className="mt-0.5 text-sm text-ink-500">{pagination.total} total employees</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input className="input pl-9" placeholder="Search by name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setQ("")}><X className="h-4 w-4 text-ink-400" /></button>}
        </div>
        <select className="input w-auto min-w-[140px]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <select className="input w-auto min-w-[160px]" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? <Spinner label="Loading employees" /> : (
        <>
          {employees.length === 0 ? (
            <EmptyState
              icon={User}
              title="No employees found"
              description={isAdmin ? "Add your first employee to get started." : "No employees match your filters."}
              action={isAdmin ? <button className="btn btn-primary" onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Add Employee</button> : null}
            />
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-500">
                      <th className="px-4 py-3 text-left">Employee</th>
                      <th className="px-4 py-3 text-left hidden sm:table-cell">ID</th>
                      <th className="px-4 py-3 text-left hidden md:table-cell">Department</th>
                      <th className="px-4 py-3 text-left hidden lg:table-cell">Designation</th>
                      <th className="px-4 py-3 text-left">Role</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {employees.map((emp) => (
                      <tr key={emp._id} className="hover:bg-paper/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">
                              {emp.user?.name?.[0]?.toUpperCase() || "?"}
                            </div>
                            <div>
                              <Link to={`/employees/${emp._id}`} className="font-semibold text-ink-900 hover:text-brand-700">
                                {emp.user?.name || "—"}
                              </Link>
                              <p className="text-xs text-ink-500">{emp.user?.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell font-mono text-xs text-ink-500">{emp.employeeId}</td>
                        <td className="px-4 py-3 hidden md:table-cell text-ink-600">{emp.department?.name || <span className="text-ink-400">—</span>}</td>
                        <td className="px-4 py-3 hidden lg:table-cell text-ink-600">{emp.designation || <span className="text-ink-400">—</span>}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${ROLE_COLORS[emp.user?.role] || "bg-paper text-ink-600"}`}>
                            {emp.user?.role === "user" ? "Employee" : emp.user?.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[emp.status]}`}>{emp.status}</span>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1">
                              <button className="icon-btn h-8 w-8" onClick={() => setEditing(emp)} title="Edit"><Edit2 className="h-4 w-4" /></button>
                              <button className="icon-btn h-8 w-8 hover:text-danger" onClick={() => setToDelete(emp)} title="Deactivate employee"><Trash2 className="h-4 w-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <div className="flex items-center justify-between border-t border-line px-4 py-3">
                  <p className="text-sm text-ink-500">Page {pagination.page} of {pagination.pages}</p>
                  <div className="flex gap-2">
                    <button className="btn btn-secondary px-3 py-1 text-xs" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
                    <button className="btn btn-secondary px-3 py-1 text-xs" disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)}>Next</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal isOpen={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }} title={editing ? "Edit Employee" : "Add New Employee"} size="lg">
        <EmployeeForm
          initial={editing}
          departments={departments}
          onSave={editing ? handleEdit : handleCreate}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={!!toDelete}
        title="Deactivate Employee"
        message={`Deactivate ${toDelete?.user?.name}? They will no longer be able to log in. Their employee profile and historical records will be retained. You can reactivate them by changing their status to Active.`}
        confirmLabel="Deactivate"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
      <Modal isOpen={!!createdCredentials} title="Employee account created" onClose={() => setCreatedCredentials(null)}>
        {createdCredentials && (
          <div className="space-y-4">
            <p className="text-sm text-ink-600">
              Share these sign-in details with {createdCredentials.name}. The temporary password is shown only once here.
            </p>
            <dl className="grid gap-3 rounded-xl bg-paper p-4 text-sm">
              <div><dt className="text-ink-500">Employee ID</dt><dd className="font-mono font-semibold">{createdCredentials.employeeId}</dd></div>
              <div><dt className="text-ink-500">Email</dt><dd className="font-medium">{createdCredentials.email}</dd></div>
              <div><dt className="text-ink-500">Temporary password</dt><dd className="break-all font-mono font-semibold">{createdCredentials.password}</dd></div>
            </dl>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `Employee ID: ${createdCredentials.employeeId}\nEmail: ${createdCredentials.email}\nTemporary password: ${createdCredentials.password}`
                    );
                    toast.success("Sign-in details copied.");
                  } catch {
                    toast.error("Could not copy details. Please copy them manually.");
                  }
                }}
              >
                <Copy className="h-4 w-4" /> Copy details
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setCreatedCredentials(null)}>Done</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
