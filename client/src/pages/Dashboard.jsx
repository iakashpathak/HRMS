import {
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock3,
  TrendingUp,
  Users,
  UserX,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ErrorMessage from "../components/ErrorMessage";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";
import { getHRMDashboard } from "../services/hrmService";
import { getDashboard } from "../services/dashboardService";
import { getErrorMessage, greeting } from "../utils/format";
import { Link } from "react-router-dom";

function StatCard({ icon: Icon, label, value, tone = "text-brand-600 bg-brand-50", to }) {
  const inner = (
    <div className="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5 hover:shadow-md transition-shadow">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-2xl font-bold leading-none sm:text-3xl">{value ?? "—"}</p>
        <p className="mt-1 text-xs leading-tight text-ink-500 sm:text-sm">{label}</p>
      </div>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

function AttendanceBar({ present, absent, onLeave, total }) {
  if (!total) return <p className="text-sm text-ink-500">No active employees yet.</p>;
  const pPct = Math.round((present / total) * 100);
  const lPct = Math.round((onLeave / total) * 100);
  const aPct = 100 - pPct - lPct;
  return (
    <div className="space-y-2">
      <div className="flex h-4 overflow-hidden rounded-full">
        <div className="bg-done transition-all" style={{ width: `${pPct}%` }} title={`Present: ${present}`} />
        <div className="bg-pending transition-all" style={{ width: `${lPct}%` }} title={`On Leave: ${onLeave}`} />
        <div className="bg-danger transition-all" style={{ width: `${aPct}%` }} title={`Absent: ${absent}`} />
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-ink-600">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-done inline-block" />{present} Present</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-pending inline-block" />{onLeave} On Leave</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-danger inline-block" />{absent} Absent</span>
      </div>
    </div>
  );
}

function TrendChart({ data }) {
  if (!data?.length) return null;
  const max = Math.max(...data.map((d) => d.present), 1);
  return (
    <div className="flex items-end gap-1.5 h-24">
      {data.map((d) => {
        const pct = Math.round((d.present / max) * 100);
        return (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.present} present`}>
            <div className="w-full rounded-t-sm bg-brand-500/80 transition-all" style={{ height: `${Math.max(4, pct)}%` }} />
            <span className="text-[9px] text-ink-400 rotate-45 origin-left">{d.date.slice(5)}</span>
          </div>
        );
      })}
    </div>
  );
}

// HRM Admin Dashboard
function HRMDashboard({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const firstName = user?.name?.split(" ")[0];

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await getHRMDashboard()); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{greeting()}, {firstName} 👋</h1>
        <p className="mt-1 text-ink-500">Here's your workforce overview for today.</p>
      </div>

      {loading && <Spinner label="Loading dashboard" />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}

      {!loading && data && (
        <>
          {/* Primary Stats */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard icon={Users} label="Total Employees" value={data.stats.totalEmployees} to="/employees" />
            <StatCard icon={Users} label="Active Employees" value={data.stats.activeEmployees} tone="text-done bg-done-soft" to="/employees" />
            <StatCard icon={Building2} label="Departments" value={data.stats.totalDepartments} tone="text-progress bg-progress-soft" to="/departments" />
            <StatCard icon={CalendarCheck} label="Present Today" value={data.stats.presentToday} tone="text-done bg-done-soft" to="/attendance" />
            <StatCard icon={UserX} label="Absent Today" value={data.stats.absentToday} tone="text-danger bg-danger-soft" to="/attendance" />
            <StatCard icon={CalendarClock} label="Pending Leaves" value={data.stats.pendingLeaves} tone="text-pending bg-pending-soft" to="/leaves" />
          </div>

          {/* Today Attendance Summary */}
          <div className="card p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold">Today's Attendance</h2>
            <AttendanceBar
              present={data.stats.presentToday}
              absent={data.stats.absentToday}
              onLeave={data.stats.onLeaveToday}
              total={data.stats.activeEmployees}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 7-day Trend */}
            <div className="card p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-bold">7-Day Attendance Trend</h2>
              <TrendChart data={data.attendanceTrend} />
            </div>

            {/* Department Distribution */}
            <div className="card p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-bold">Department Distribution</h2>
              {data.departmentDistribution.length === 0 ? (
                <p className="text-sm text-ink-500">No department data yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.departmentDistribution.map((d) => {
                    const pct = data.stats.activeEmployees ? Math.round((d.count / data.stats.activeEmployees) * 100) : 0;
                    return (
                      <li key={d.department}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-medium">{d.department}</span>
                          <span className="text-ink-500">{d.count} ({pct}%)</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-brand-50">
                          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Task Stats */}
          <div className="card p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold">Task Overview</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-paper p-3 text-center">
                <p className="text-2xl font-bold">{data.stats.totalTasks}</p>
                <p className="mt-0.5 text-xs text-ink-500">Total</p>
              </div>
              <div className="rounded-lg bg-done-soft p-3 text-center">
                <p className="text-2xl font-bold text-done">{data.stats.completedTasks}</p>
                <p className="mt-0.5 text-xs text-ink-500">Completed</p>
              </div>
              <div className="rounded-lg bg-progress-soft p-3 text-center">
                <p className="text-2xl font-bold text-progress">{data.stats.inProgressTasks}</p>
                <p className="mt-0.5 text-xs text-ink-500">In Progress</p>
              </div>
              <div className="rounded-lg bg-pending-soft p-3 text-center">
                <p className="text-2xl font-bold text-pending">{data.stats.pendingTasks}</p>
                <p className="mt-0.5 text-xs text-ink-500">Pending</p>
              </div>
            </div>
            {data.stats.totalTasks > 0 && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-ink-600">Completion Rate</span>
                  <span className="font-semibold text-done">{data.stats.taskCompletionRate}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                  <div className="h-full rounded-full bg-done transition-all" style={{ width: `${data.stats.taskCompletionRate}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { to: "/employees", label: "Manage Employees", icon: Users },
              { to: "/attendance", label: "View Attendance", icon: CalendarCheck },
              { to: "/leaves", label: "Leave Requests", icon: CalendarClock },
              { to: "/reports", label: "Reports", icon: BarChart3 },
            ].map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="card flex flex-col items-center gap-2 p-4 text-center hover:border-brand-200 hover:shadow-md transition-all"
              >
                <Icon className="h-6 w-6 text-brand-600" />
                <span className="text-sm font-semibold text-ink-700">{label}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Employee self-service dashboard (original TaskFlow dashboard adapted)
function EmployeeDashboard({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const firstName = user?.name?.split(" ")[0];

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const d = await getDashboard(); setData(d); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{greeting()}, {firstName} 👋</h1>
        <p className="mt-1 text-ink-500">Here's your personal workspace overview.</p>
      </div>

      {loading && <Spinner label="Loading your dashboard" />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}

      {!loading && data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard icon={CheckCircle2} label="Completed Tasks" value={data.stats.completedTasks} tone="text-done bg-done-soft" />
            <StatCard icon={Clock3} label="Pending Tasks" value={data.stats.pendingTasks} tone="text-pending bg-pending-soft" />
            <StatCard icon={TrendingUp} label="Completion Rate" value={`${data.stats.completionRate}%`} tone="text-progress bg-progress-soft" />
            <StatCard icon={CalendarClock} label="Overdue" value={data.stats.overdueTasks} tone="text-danger bg-danger-soft" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-4 text-lg font-bold">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                <Link to="/attendance" className="card flex flex-col items-center gap-2 p-4 hover:border-brand-200 hover:shadow transition-all">
                  <CalendarCheck className="h-6 w-6 text-done" />
                  <span className="text-sm font-semibold">Mark Attendance</span>
                </Link>
                <Link to="/leaves" className="card flex flex-col items-center gap-2 p-4 hover:border-brand-200 hover:shadow transition-all">
                  <CalendarClock className="h-6 w-6 text-pending" />
                  <span className="text-sm font-semibold">Apply for Leave</span>
                </Link>
              </div>
            </div>

            {data.upcomingTasks.length > 0 && (
              <div className="card p-5">
                <h2 className="mb-4 text-lg font-bold">Upcoming Tasks</h2>
                <ul className="divide-y divide-line">
                  {data.upcomingTasks.map((t) => (
                    <li key={t._id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-sm">{t.title}</p>
                        <p className="truncate text-xs text-ink-500">{t.project?.name}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const isAdminOrManager = user?.role === "admin" || user?.role === "manager";
  return isAdminOrManager ? <HRMDashboard user={user} /> : <EmployeeDashboard user={user} />;
}
