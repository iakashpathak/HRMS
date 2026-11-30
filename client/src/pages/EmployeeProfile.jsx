import { ArrowLeft, CalendarDays, MessageSquareText, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";
import useToast from "../hooks/useToast";
import { getEmployee, getMyProfile, updateEmployee } from "../services/employeeService";
import { addPerformanceFeedback, getEmployeePerformance } from "../services/hrmService";
import { getErrorMessage } from "../utils/format";

function Metric({ label, value, detail }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink-900">{value}</p>
      {detail && <p className="mt-1 text-xs text-ink-500">{detail}</p>}
    </div>
  );
}

export default function EmployeeProfile() {
  const { id = "me" } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const isSelfRoute = id === "me";
  const canReview = ["admin", "manager"].includes(user?.role);
  const [employee, setEmployee] = useState(null);
  const [details, setDetails] = useState({ phone: "", address: "", avatar: "" });
  const [performance, setPerformance] = useState(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [feedbackText, setFeedbackText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const profile = isSelfRoute ? await getMyProfile() : await getEmployee(id);
      setEmployee(profile);
      setDetails({ phone: profile.phone || "", address: profile.address || "", avatar: profile.avatar || "" });
      setPerformance(await getEmployeePerformance(profile._id, { month }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, isSelfRoute, month]);

  useEffect(() => { load(); }, [load]);

  const savePersonalDetails = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await updateEmployee(employee._id, details);
      setEmployee(updated);
      toast.success("Personal details updated.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const submitFeedback = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await addPerformanceFeedback(employee._id, { month, feedback: feedbackText });
      setFeedbackText("");
      toast.success("Performance feedback added.");
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Loading employee profile" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!employee || !performance) return null;

  const taskStats = performance.performance.tasks;
  const attendanceStats = performance.performance.attendance;
  const canAddFeedback = canReview && !(user?.role === "manager" && String(employee.user?._id) === String(user._id));

  return (
    <div className="space-y-5">
      {canReview && !isSelfRoute && (
        <Link to="/employees" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800">
          <ArrowLeft className="h-4 w-4" /> Back to employees
        </Link>
      )}
      <section className="card flex flex-wrap items-start gap-4 p-5 sm:p-7">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <UserRound className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{employee.user?.name}</h1>
          <p className="mt-1 text-sm text-ink-500">{employee.designation || "Employee"} · {employee.department?.name || "No department"}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-600">
            <span>{employee.employeeId}</span>
            <span>{employee.user?.email}</span>
            <span>{employee.phone || "Phone not set"}</span>
            <span>{employee.status}</span>
            <span>Joined {employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString() : "—"}</span>
          </div>
        </div>
      </section>

      {isSelfRoute && (
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Personal contact details</h2>
          <form onSubmit={savePersonalDetails} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Phone">
                <input className="input" value={details.phone} maxLength={20} onChange={(event) => setDetails((value) => ({ ...value, phone: event.target.value }))} />
              </FormField>
              <FormField label="Avatar URL">
                <input type="url" className="input" value={details.avatar} maxLength={500} onChange={(event) => setDetails((value) => ({ ...value, avatar: event.target.value }))} />
              </FormField>
              <FormField label="Address" className="sm:col-span-2">
                <textarea className="input min-h-20" value={details.address} maxLength={300} onChange={(event) => setDetails((value) => ({ ...value, address: event.target.value }))} />
              </FormField>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save contact details"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Monthly performance</h2>
            <p className="text-sm text-ink-500">Task completion and attendance summary</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <CalendarDays className="h-4 w-4" /> Month
            <input type="month" className="input w-auto" value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Assigned tasks" value={taskStats.total} detail={`${taskStats.completed} completed`} />
          <Metric label="Task completion" value={`${taskStats.completionRate}%`} detail={`${taskStats.pending} pending · ${taskStats.inProgress} in progress`} />
          <Metric label="Attendance records" value={attendanceStats.total} detail={`${attendanceStats.present} present · ${attendanceStats.late} late`} />
          <Metric label="Attendance rate" value={`${attendanceStats.attendanceRate}%`} detail={`${attendanceStats.absent} absent · ${attendanceStats.halfDay} half-day`} />
        </div>
      </section>

      {canAddFeedback && (
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><MessageSquareText className="h-4 w-4 text-brand-600" /> Add performance feedback</h2>
          <form onSubmit={submitFeedback} className="space-y-3">
            <FormField label="Feedback for this month">
              <textarea className="input min-h-24" value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} required minLength={2} maxLength={1500} />
            </FormField>
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Add feedback"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Performance feedback</h2>
        {performance.feedback.length ? (
          <ul className="space-y-3">
            {performance.feedback.map((item) => (
              <li key={item._id} className="rounded-xl bg-paper p-4">
                <p className="whitespace-pre-wrap text-sm text-ink-800">{item.feedback}</p>
                <p className="mt-2 text-xs text-ink-500">{item.month} · {item.author?.name || "Manager"} · {new Date(item.createdAt).toLocaleDateString()}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">No feedback has been recorded yet.</p>}
      </section>
    </div>
  );
}
