import { CalendarClock, Check, Plus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";
import useToast from "../hooks/useToast";
import { applyLeave, cancelLeave, getMyLeaveBalance, getMyLeaves, listLeaves, reviewLeave } from "../services/leaveService";
import { getErrorMessage, getFieldErrors } from "../utils/format";

const STATUS_COLORS = {
  Pending: "bg-pending-soft text-pending",
  Approved: "bg-done-soft text-done",
  Rejected: "bg-danger-soft text-danger",
};

const TYPE_COLORS = {
  Casual: "bg-blue-50 text-blue-700",
  Sick: "bg-orange-50 text-orange-700",
  Earned: "bg-purple-50 text-purple-700",
};

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function ApplyLeaveForm({ onSave, onClose }) {
  const [form, setForm] = useState({ leaveType: "Casual", startDate: "", endDate: "", reason: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); setServerError(""); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setServerError("");
    try { await onSave(form); }
    catch (err) { setErrors(getFieldErrors(err)); setServerError(getErrorMessage(err)); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {serverError && <ErrorMessage message={serverError} />}
      <FormField label="Leave Type *" error={errors.leaveType}>
        <select className="input" value={form.leaveType} onChange={(e) => set("leaveType", e.target.value)}>
          <option value="Casual">Casual Leave</option>
          <option value="Sick">Sick Leave</option>
          <option value="Earned">Earned Leave</option>
        </select>
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Start Date *" error={errors.startDate}>
          <input type="date" className={`input ${errors.startDate ? "input-error" : ""}`} value={form.startDate} onChange={(e) => set("startDate", e.target.value)} required />
        </FormField>
        <FormField label="End Date *" error={errors.endDate}>
          <input type="date" className={`input ${errors.endDate ? "input-error" : ""}`} value={form.endDate} onChange={(e) => set("endDate", e.target.value)} required min={form.startDate} />
        </FormField>
      </div>
      <FormField label="Reason *" error={errors.reason}>
        <textarea className={`input min-h-[100px] ${errors.reason ? "input-error" : ""}`} value={form.reason} onChange={(e) => set("reason", e.target.value)} required placeholder="Briefly explain the reason for your leave…" rows={3} />
      </FormField>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? "Submitting…" : "Submit Request"}</button>
      </div>
    </form>
  );
}

function ReviewModal({ leave, onReview, onClose }) {
  const [status, setStatus] = useState("Approved");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try { await onReview(leave._id, { status, reviewNote: note }); onClose(); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl bg-paper p-4 text-sm">
        <p className="font-semibold">{leave.employee?.user?.name}</p>
        <p className="text-ink-500">{leave.leaveType} · {formatDate(leave.startDate)} – {formatDate(leave.endDate)} ({leave.days} day{leave.days !== 1 ? "s" : ""})</p>
        <p className="mt-2 text-ink-700">{leave.reason}</p>
      </div>
      <FormField label="Decision">
        <div className="flex gap-3">
          {["Approved", "Rejected"].map((s) => (
            <label key={s} className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold transition-colors ${status === s ? (s === "Approved" ? "border-done bg-done-soft text-done" : "border-danger bg-danger-soft text-danger") : "border-line hover:border-brand-200"}`}>
              <input type="radio" value={s} checked={status === s} onChange={() => setStatus(s)} className="sr-only" />
              {s === "Approved" ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />} {s}
            </label>
          ))}
        </div>
      </FormField>
      <FormField label="Note (optional)">
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Optional note to the employee…" />
      </FormField>
      {error && <ErrorMessage message={error} />}
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? "Saving…" : "Submit Decision"}</button>
      </div>
    </form>
  );
}

function EmployeeLeaves() {
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [leaveRecords, leaveBalance] = await Promise.all([
        getMyLeaves(),
        getMyLeaveBalance(new Date().getUTCFullYear()),
      ]);
      setLeaves(leaveRecords);
      setBalance(leaveBalance);
    }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleApply = async (data) => {
    await applyLeave(data);
    toast.success("Leave request submitted!");
    setShowForm(false); load();
  };
  const handleCancel = async () => {
    setCancelling(true);
    try { await cancelLeave(toCancel._id); toast.success("Leave cancelled"); setToCancel(null); load(); }
    catch (err) { toast.error(getErrorMessage(err)); }
    finally { setCancelling(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Leaves</h1>
          <p className="mt-0.5 text-sm text-ink-500">Track and apply for leave</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Apply for Leave</button>
      </div>

      {balance && (
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-500">{balance.year} Leave Balance</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {Object.entries(balance.balances).map(([type, values]) => (
              <div key={type} className="card p-4">
                <p className="text-sm font-semibold text-ink-600">{type} leave</p>
                <p className="mt-1 text-2xl font-bold">{values.remaining} <span className="text-sm font-medium text-ink-500">days remaining</span></p>
                <p className="mt-1 text-xs text-ink-500">{values.used} of {values.entitlement} approved days used</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? <Spinner /> : leaves.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No leave requests" description="Apply for leave using the button above." action={<button className="btn btn-primary" onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Apply for Leave</button>} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Dates</th>
                  <th className="px-4 py-3 text-left hidden sm:table-cell">Days</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leaves.map((l) => (
                  <tr key={l._id} className="hover:bg-paper/50">
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TYPE_COLORS[l.leaveType]}`}>{l.leaveType}</span></td>
                    <td className="px-4 py-3 text-ink-700">{formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                    <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{l.days}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[l.status]}`}>{l.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      {l.status === "Pending" && (
                        <button className="btn btn-secondary px-2 py-1 text-xs" onClick={() => setToCancel(l)}>Cancel</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={showForm} onClose={() => setShowForm(false)} title="Apply for Leave">
        <ApplyLeaveForm onSave={handleApply} onClose={() => setShowForm(false)} />
      </Modal>
      <ConfirmDialog isOpen={!!toCancel} title="Cancel Leave" message="Are you sure you want to cancel this leave request?" confirmLabel="Cancel Leave" loading={cancelling} onConfirm={handleCancel} onClose={() => setToCancel(null)} />
    </div>
  );
}

function AdminLeaves() {
  const toast = useToast();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("Pending");
  const [reviewing, setReviewing] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = { page, limit: 20 };
      if (statusFilter) params.status = statusFilter;
      const data = await listLeaves(params);
      setLeaves(data.leaves);
      setPagination(data.pagination);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleReview = async (id, data) => {
    await reviewLeave(id, data);
    toast.success(`Leave ${data.status.toLowerCase()}`);
    setReviewing(null); load();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Leave Management</h1>

      <div className="card p-4 flex flex-wrap gap-3">
        {["", "Pending", "Approved", "Rejected"].map((s) => (
          <button key={s} className={`btn ${statusFilter === s ? "btn-primary" : "btn-secondary"} px-4 py-2 text-sm`} onClick={() => { setStatusFilter(s); setPage(1); }}>
            {s || "All"}
          </button>
        ))}
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? <Spinner /> : leaves.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No leave requests" description="No leave requests match your filters." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3 text-left">Employee</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left hidden sm:table-cell">Dates</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Days</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leaves.map((l) => (
                  <tr key={l._id} className="hover:bg-paper/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{l.employee?.user?.name || "—"}</p>
                      <p className="text-xs text-ink-500">{l.employee?.employeeId}</p>
                    </td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TYPE_COLORS[l.leaveType]}`}>{l.leaveType}</span></td>
                    <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{l.days}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[l.status]}`}>{l.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      {l.status === "Pending" && (
                        <button className="btn btn-primary px-3 py-1 text-xs" onClick={() => setReviewing(l)}>Review</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

      <Modal isOpen={!!reviewing} onClose={() => setReviewing(null)} title="Review Leave Request">
        {reviewing && <ReviewModal leave={reviewing} onReview={handleReview} onClose={() => setReviewing(null)} />}
      </Modal>
    </div>
  );
}

export default function Leaves() {
  const { user } = useAuth();
  if (user?.role === "admin") {
    return <AdminLeaves />;
  }
  if (user?.role === "manager") {
    return (
      <div className="space-y-8">
        <EmployeeLeaves />
        <div className="border-t border-line pt-6">
          <AdminLeaves />
        </div>
      </div>
    );
  }
  return <EmployeeLeaves />;
}
