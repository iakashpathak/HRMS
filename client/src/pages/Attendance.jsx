import { CalendarCheck, Clock, LogIn, LogOut, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";
import useToast from "../hooks/useToast";
import { listDepartments } from "../services/departmentService";
import {
  checkIn,
  checkOut,
  getMyHistory,
  getMyToday,
  getTodayOverview,
  listAttendance,
  adminMarkAttendance,
} from "../services/attendanceService";
import { listEmployees } from "../services/employeeService";
import { getErrorMessage } from "../utils/format";

const STATUS_COLORS = {
  Present: "bg-done-soft text-done",
  Absent: "bg-danger-soft text-danger",
  Late: "bg-pending-soft text-pending",
  "Half-Day": "bg-progress-soft text-progress",
  "On Leave": "bg-purple-50 text-purple-700",
};

function formatTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function formatDate(d) {
  return new Date(d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

// Employee self-service attendance view
function EmployeeAttendance() {
  const toast = useToast();
  const [today, setToday] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [t, h] = await Promise.all([getMyToday(), getMyHistory({ month })]);
      setToday(t);
      setHistory(h);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const handleCheckIn = async () => {
    setActionLoading(true);
    try { await checkIn(); toast.success("Checked in successfully!"); load(); }
    catch (err) { toast.error(getErrorMessage(err)); }
    finally { setActionLoading(false); }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try { await checkOut(); toast.success("Checked out successfully!"); load(); }
    catch (err) { toast.error(getErrorMessage(err)); }
    finally { setActionLoading(false); }
  };

  const canCheckIn = !today;
  const canCheckOut = today && !today.checkOut;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">My Attendance</h1>

      {/* Today card */}
      <div className="card p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Today — {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
        {today ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <LogIn className="h-4 w-4 text-done" />
              <span className="text-ink-500">Check In:</span>
              <span className="font-semibold">{formatTime(today.checkIn)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <LogOut className="h-4 w-4 text-danger" />
              <span className="text-ink-500">Check Out:</span>
              <span className="font-semibold">{formatTime(today.checkOut)}</span>
            </div>
            {today.workHours > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4 text-brand-600" />
                <span className="text-ink-500">Hours:</span>
                <span className="font-semibold">{today.workHours}h</span>
              </div>
            )}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[today.status] || ""}`}>{today.status}</span>
          </div>
        ) : (
          <p className="text-sm text-ink-500">You have not checked in yet today.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={!canCheckIn || actionLoading} onClick={handleCheckIn}>
            <LogIn className="h-4 w-4" /> {canCheckIn ? "Check In" : "Already Checked In"}
          </button>
          <button className="btn btn-secondary" disabled={!canCheckOut || actionLoading} onClick={handleCheckOut}>
            <LogOut className="h-4 w-4" /> {canCheckOut ? "Check Out" : "Check Out"}
          </button>
        </div>
      </div>

      {/* History */}
      <div className="card">
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-bold">Attendance History</h2>
          <input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>

        {loading ? <div className="p-6"><Spinner /></div> : error ? <div className="p-6"><ErrorMessage message={error} onRetry={load} /></div> : (
          history.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={CalendarCheck} title="No records" description="No attendance records found for this month." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-500">
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">Check In</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">Check Out</th>
                    <th className="px-4 py-3 text-left hidden md:table-cell">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.map((r) => (
                    <tr key={r._id} className="hover:bg-paper/50">
                      <td className="px-4 py-3 font-medium">{formatDate(r.date)}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[r.status] || ""}`}>{r.status}</span></td>
                      <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{formatTime(r.checkIn)}</td>
                      <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{formatTime(r.checkOut)}</td>
                      <td className="px-4 py-3 hidden md:table-cell text-ink-600">{r.workHours ? `${r.workHours}h` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function PersonalAttendancePanel() {
  const toast = useToast();
  const [today, setToday] = useState(null);
  const [history, setHistory] = useState([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [todayRecord, historyRecords] = await Promise.all([getMyToday(), getMyHistory({ month })]);
      setToday(todayRecord);
      setHistory(historyRecords);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const mark = async (action) => {
    setActionLoading(true);
    try {
      if (action === "checkin") await checkIn();
      else await checkOut();
      toast.success(action === "checkin" ? "Checked in successfully." : "Checked out successfully.");
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-bold">My attendance</h2>
          {loading ? <p className="mt-1 text-sm text-ink-500">Loading today’s record…</p> : error ? <ErrorMessage message={error} onRetry={load} /> : (
            <p className="mt-1 text-sm text-ink-500">
              {today ? `Checked in ${formatTime(today.checkIn)}${today.checkOut ? ` · checked out ${formatTime(today.checkOut)}` : ""}` : "No check-in recorded today."}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary" disabled={loading || actionLoading || !!today} onClick={() => mark("checkin")}>
            <LogIn className="h-4 w-4" /> Check in
          </button>
          <button type="button" className="btn btn-secondary" disabled={loading || actionLoading || !today || !!today.checkOut} onClick={() => mark("checkout")}>
            <LogOut className="h-4 w-4" /> Check out
          </button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <h3 className="text-sm font-semibold">Personal history</h3>
        <input type="month" className="input w-auto" value={month} onChange={(event) => setMonth(event.target.value)} />
      </div>
      {!loading && history.length > 0 && (
        <ul className="mt-2 divide-y divide-line text-sm">
          {history.slice(0, 5).map((record) => (
            <li key={record._id} className="flex justify-between gap-3 py-2">
              <span>{formatDate(record.date)}</span>
              <span className="text-ink-500">{record.status} · {record.workHours || 0}h</span>
            </li>
          ))}
        </ul>
      )}
      {!loading && !history.length && <p className="mt-2 text-sm text-ink-500">No attendance records for this month.</p>}
    </section>
  );
}

function ManualAttendanceForm({ employees, date, onSave, onClose }) {
  const [values, setValues] = useState({ employeeId: "", date, status: "Present", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(values);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormField label="Employee *">
        <select className="input" value={values.employeeId} onChange={(event) => setValues((current) => ({ ...current, employeeId: event.target.value }))} required>
          <option value="">Select an employee</option>
          {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.user?.name} · {employee.employeeId}</option>)}
        </select>
      </FormField>
      <FormField label="Attendance date *">
        <input type="date" className="input" value={values.date} onChange={(event) => setValues((current) => ({ ...current, date: event.target.value }))} required />
      </FormField>
      <FormField label="Status *">
        <select className="input" value={values.status} onChange={(event) => setValues((current) => ({ ...current, status: event.target.value }))}>
          {["Present", "Absent", "Late", "Half-Day", "On Leave"].map((status) => <option key={status}>{status}</option>)}
        </select>
      </FormField>
      <FormField label="Notes">
        <textarea className="input" maxLength={300} rows={2} value={values.notes} onChange={(event) => setValues((current) => ({ ...current, notes: event.target.value }))} />
      </FormField>
      {error && <ErrorMessage message={error} />}
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save attendance"}</button>
      </div>
    </form>
  );
}

// Admin / Manager attendance overview
function AdminAttendance({ isAdmin }) {
  const [records, setRecords] = useState([]);
  const [overview, setOverview] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deptFilter, setDeptFilter] = useState("");
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [employees, setEmployees] = useState([]);
  const [showManualForm, setShowManualForm] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = { date, page, limit: 50 };
      if (deptFilter) params.department = deptFilter;
      const [data, ov] = await Promise.all([listAttendance(params), getTodayOverview()]);
      setRecords(data.attendance);
      setPagination(data.pagination);
      setOverview(ov);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, [date, deptFilter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { listDepartments().then(setDepartments).catch((err) => setError(getErrorMessage(err))); }, []);
  useEffect(() => {
    if (!isAdmin) return;
    listEmployees({ limit: 100 })
      .then(({ employees: records }) => setEmployees(records))
      .catch((err) => setError(getErrorMessage(err)));
  }, [isAdmin]);

  const saveManualAttendance = async (data) => {
    await adminMarkAttendance(data);
    toast.success("Attendance record saved.");
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Attendance Overview</h1>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowManualForm(true)}>
            <UserPlus className="h-4 w-4" /> Mark attendance
          </button>
        )}
      </div>

      <PersonalAttendancePanel />

      {/* Overview Cards */}
      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Active Employees", value: overview.totalActive },
            { label: "Present Today", value: overview.presentToday, tone: "text-done bg-done-soft" },
            { label: "Absent Today", value: overview.absentToday, tone: "text-danger bg-danger-soft" },
            { label: "On Leave", value: overview.onLeaveToday, tone: "text-pending bg-pending-soft" },
          ].map(({ label, value, tone }) => (
            <div key={label} className="card p-4">
              <p className="text-2xl font-bold">{value}</p>
              <p className="mt-1 text-xs text-ink-500">{label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <input type="date" className="input w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
        <select className="input w-auto min-w-[160px]" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? <Spinner /> : (
        records.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No attendance records" description="No records found for the selected filters." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-500">
                    <th className="px-4 py-3 text-left">Employee</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">Check In</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">Check Out</th>
                    <th className="px-4 py-3 text-left hidden md:table-cell">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {records.map((r) => (
                    <tr key={r._id} className="hover:bg-paper/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold">{r.employee?.user?.name || "—"}</p>
                        <p className="text-xs text-ink-500">{r.employee?.employeeId}</p>
                      </td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[r.status] || ""}`}>{r.status}</span></td>
                      <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{formatTime(r.checkIn)}</td>
                      <td className="px-4 py-3 hidden sm:table-cell text-ink-600">{formatTime(r.checkOut)}</td>
                      <td className="px-4 py-3 hidden md:table-cell text-ink-600">{r.workHours ? `${r.workHours}h` : "—"}</td>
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
        )
      )}
      <Modal isOpen={showManualForm} onClose={() => setShowManualForm(false)} title="Mark employee attendance">
        <ManualAttendanceForm employees={employees} date={date} onSave={saveManualAttendance} onClose={() => setShowManualForm(false)} />
      </Modal>
    </div>
  );
}

export default function Attendance() {
  const { user } = useAuth();
  return (user?.role === "admin" || user?.role === "manager") ? <AdminAttendance isAdmin={user.role === "admin"} /> : <EmployeeAttendance />;
}
