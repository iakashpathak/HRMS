import { useState } from "react";
import { PROJECT_STATUSES } from "../utils/constants";
import { getErrorMessage, getFieldErrors } from "../utils/format";
import ErrorMessage from "./ErrorMessage";
import FormField from "./FormField";

export default function ProjectForm({ initial, employees = [], employeesLoading = false, employeeError = "", onSubmit, onCancel }) {
  const [values, setValues] = useState({
    name: initial?.name || "",
    description: initial?.description || "",
    status: initial?.status || "Active",
    assignedEmployees: (initial?.assignedEmployees || []).map((employee) => (typeof employee === "string" ? employee : employee._id)),
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const toggleEmployee = (userId) => {
    setValues((current) => ({
      ...current,
      assignedEmployees: current.assignedEmployees.includes(userId)
        ? current.assignedEmployees.filter((id) => id !== userId)
        : [...current.assignedEmployees, userId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = "Project name is required";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setServerError("");
    try {
      await onSubmit({ ...values, name: values.name.trim(), description: values.description.trim() });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <ErrorMessage message={serverError} />
      <FormField label="Project name" value={values.name} onChange={set("name")} error={errors.name} maxLength={100} placeholder="e.g. Semester project" />
      <FormField label="Description" as="textarea" rows={3} value={values.description} onChange={set("description")} error={errors.description} maxLength={500} placeholder="What is this project about?" />
      <FormField label="Status">
        {(p) => (
          <select {...p} value={values.status} onChange={set("status")}>
            {PROJECT_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </FormField>
      <fieldset className="space-y-2">
        <legend className="label">Project members</legend>
        {employeeError && <ErrorMessage message={employeeError} />}
        {employeesLoading ? (
          <p className="text-sm text-ink-500">Loading active employees…</p>
        ) : employees.length === 0 ? (
          <p className="text-sm text-ink-500">Create active employee profiles before assigning project members.</p>
        ) : (
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
            {employees.map((employee) => {
              const userId = employee.user?._id;
              if (!userId) return null;
              const isAssigned = values.assignedEmployees.includes(userId);
              const isInactive = employee.status !== "Active";
              return (
                <label key={employee._id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-paper">
                  <input
                    type="checkbox"
                    checked={isAssigned}
                    disabled={isInactive && !isAssigned}
                    onChange={() => toggleEmployee(userId)}
                    className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{employee.user.name}</span>
                  <span className={`shrink-0 text-xs ${isInactive ? "text-danger" : "text-ink-500"}`}>
                    {isInactive ? "Inactive" : employee.employeeId}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : initial ? "Save changes" : "Create project"}
        </button>
      </div>
    </form>
  );
}
