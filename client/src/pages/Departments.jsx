import { Building2, Edit2, Plus, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import useToast from "../hooks/useToast";
import { createDepartment, deleteDepartment, listDepartments, updateDepartment } from "../services/departmentService";
import { listEmployees } from "../services/employeeService";
import { getErrorMessage, getFieldErrors } from "../utils/format";

function DeptForm({ initial = null, managers = [], onSave, onClose }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    description: initial?.description || "",
    manager: initial?.manager?._id || "",
    isActive: initial?.isActive ?? true,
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
      await onSave({ ...form, manager: form.manager || null });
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
      <FormField label="Department Name *" error={errors.name}>
        <input className={`input ${errors.name ? "input-error" : ""}`} value={form.name} onChange={(e) => set("name", e.target.value)} required placeholder="e.g. Engineering" />
      </FormField>
      <FormField label="Description" error={errors.description}>
        <textarea className="input min-h-[80px]" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} placeholder="Optional description" />
      </FormField>
      <FormField label="Department Manager" error={errors.manager}>
        <select className="input" value={form.manager} onChange={(e) => set("manager", e.target.value)}>
          <option value="">No manager assigned</option>
          {managers.map((employee) => (
            <option key={employee._id} value={employee._id}>{employee.user?.name} · {employee.employeeId}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Status">
        <select className="input" value={form.isActive ? "true" : "false"} onChange={(e) => set("isActive", e.target.value === "true")}>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </FormField>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? "Saving…" : initial ? "Update" : "Create"}</button>
      </div>
    </form>
  );
}

export default function Departments() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setDepartments(await listDepartments()); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    listEmployees({ limit: 100 })
      .then(({ employees: records }) => setManagers(records.filter((employee) => employee.user?.role === "manager")))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const handleCreate = async (data) => {
    await createDepartment(data);
    toast.success("Department created");
    setShowForm(false); load();
  };
  const handleEdit = async (data) => {
    await updateDepartment(editing._id, data);
    toast.success("Department updated");
    setEditing(null); load();
  };
  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteDepartment(toDelete._id);
      toast.success("Department deleted");
      setToDelete(null); load();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setDeleting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Departments</h1>
          <p className="mt-0.5 text-sm text-ink-500">{departments.length} departments</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4" /> Add Department
        </button>
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? <Spinner label="Loading departments" /> : (
        departments.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No departments yet"
            description="Create departments to organize your employees."
            action={<button className="btn btn-primary" onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Add Department</button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => (
              <div key={dept._id} className="card p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                      <Building2 className="h-5 w-5 text-brand-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-ink-900">{dept.name}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-ink-500">
                        <Users className="h-3.5 w-3.5" />
                        {dept.employeeCount || 0} employees
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button className="icon-btn h-8 w-8" onClick={() => setEditing(dept)} title="Edit"><Edit2 className="h-4 w-4" /></button>
                    <button className="icon-btn h-8 w-8 hover:text-danger" onClick={() => setToDelete(dept)} title="Delete"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {dept.description && <p className="text-sm text-ink-600 line-clamp-2">{dept.description}</p>}
                <p className="text-xs text-ink-500">
                  Manager: {dept.manager?.user?.name || "Not assigned"} · {dept.isActive ? "Active" : "Inactive"}
                </p>
              </div>
            ))}
          </div>
        )
      )}

      <Modal isOpen={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }} title={editing ? "Edit Department" : "New Department"}>
        <DeptForm initial={editing} managers={managers} onSave={editing ? handleEdit : handleCreate} onClose={() => { setShowForm(false); setEditing(null); }} />
      </Modal>

      <ConfirmDialog
        isOpen={!!toDelete}
        title="Delete Department"
        message={`Delete "${toDelete?.name}"? This cannot be undone. Employees must be reassigned first.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
