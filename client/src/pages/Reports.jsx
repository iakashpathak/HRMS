import { BarChart3, Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ErrorMessage from "../components/ErrorMessage";
import Spinner from "../components/Spinner";
import { getAttendanceReport, getEmployeeReport, getLeaveReport, getTaskReport } from "../services/hrmService";
import { downloadCsv } from "../utils/csv";
import { getErrorMessage } from "../utils/format";

function ReportCard({ title, count, children, onExport }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="font-bold">{title}</h2>
          <p className="text-sm text-ink-500">{count} records</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onExport} disabled={!count}>
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>
      {children}
    </section>
  );
}

function Table({ columns, rows, emptyText }) {
  return rows.length ? (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-paper text-left text-xs font-semibold uppercase tracking-wide text-ink-500">
            {columns.map((column) => <th key={column.label} className="px-4 py-3">{column.label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.slice(0, 10).map((row, index) => (
            <tr key={row._id || `${row.name}-${index}`} className="hover:bg-paper/50">
              {columns.map((column) => <td key={column.label} className="px-4 py-3 text-ink-700">{column.value(row) || "—"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 10 && <p className="border-t border-line px-4 py-3 text-xs text-ink-500">Showing 10 of {rows.length}; export the CSV for the complete report.</p>}
    </div>
  ) : <p className="p-5 text-sm text-ink-500">{emptyText}</p>;
}

function dateValue(value) {
  return value ? new Date(value).toLocaleDateString() : "";
}

export default function Reports() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [reports, setReports] = useState({ employees: [], attendance: [], leaves: [], tasks: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [employees, attendance, leaves, tasks] = await Promise.all([
        getEmployeeReport(),
        getAttendanceReport({ month }),
        getLeaveReport(),
        getTaskReport(),
      ]);
      setReports({
        employees: employees.employees,
        attendance: attendance.attendance,
        leaves: leaves.leaves,
        tasks: tasks.tasks,
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const departments = Object.values(reports.employees.reduce((groups, employee) => {
    const name = employee.department?.name || "Unassigned";
    groups[name] = groups[name] || { name, employees: 0, active: 0 };
    groups[name].employees += 1;
    if (employee.status === "Active") groups[name].active += 1;
    return groups;
  }, {}));

  const employeeColumns = [
    { label: "Employee ID", value: (row) => row.employeeId },
    { label: "Name", value: (row) => row.user?.name },
    { label: "Email", value: (row) => row.user?.email },
    { label: "Phone", value: (row) => row.phone },
    { label: "Designation", value: (row) => row.designation },
    { label: "Department", value: (row) => row.department?.name },
    { label: "Status", value: (row) => row.status },
    { label: "Joining date", value: (row) => dateValue(row.joiningDate) },
  ];
  const attendanceColumns = [
    { label: "Date", value: (row) => dateValue(row.date) },
    { label: "Employee ID", value: (row) => row.employee?.employeeId },
    { label: "Employee", value: (row) => row.employee?.user?.name },
    { label: "Status", value: (row) => row.status },
    { label: "Check in", value: (row) => row.checkIn ? new Date(row.checkIn).toLocaleTimeString() : "" },
    { label: "Check out", value: (row) => row.checkOut ? new Date(row.checkOut).toLocaleTimeString() : "" },
    { label: "Hours", value: (row) => row.workHours },
  ];
  const leaveColumns = [
    { label: "Employee ID", value: (row) => row.employee?.employeeId },
    { label: "Employee", value: (row) => row.employee?.user?.name },
    { label: "Type", value: (row) => row.leaveType },
    { label: "Start", value: (row) => dateValue(row.startDate) },
    { label: "End", value: (row) => dateValue(row.endDate) },
    { label: "Days", value: (row) => row.days },
    { label: "Status", value: (row) => row.status },
    { label: "Reason", value: (row) => row.reason },
  ];
  const taskColumns = [
    { label: "Task", value: (row) => row.title },
    { label: "Project", value: (row) => row.project?.name },
    { label: "Assignee", value: (row) => row.assignedTo?.name },
    { label: "Department", value: (row) => row.department?.name },
    { label: "Priority", value: (row) => row.priority },
    { label: "Status", value: (row) => row.status },
    { label: "Due date", value: (row) => dateValue(row.dueDate) },
  ];
  const departmentColumns = [
    { label: "Department", value: (row) => row.name },
    { label: "Employees", value: (row) => row.employees },
    { label: "Active", value: (row) => row.active },
  ];

  if (loading) return <Spinner label="Loading reports" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><BarChart3 className="h-6 w-6 text-brand-600" /> Reports & Analytics</h1>
          <p className="mt-1 text-sm text-ink-500">Export workforce, attendance, leave, department, and task reports.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-600">
          Attendance month
          <input type="month" className="input w-auto" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}
      <ReportCard title="Employee report" count={reports.employees.length} onExport={() => downloadCsv("employees.csv", employeeColumns, reports.employees)}>
        <Table columns={employeeColumns.slice(0, 5)} rows={reports.employees} emptyText="No employee records found." />
      </ReportCard>
      <ReportCard title={`Attendance report · ${month}`} count={reports.attendance.length} onExport={() => downloadCsv(`attendance-${month}.csv`, attendanceColumns, reports.attendance)}>
        <Table columns={attendanceColumns.slice(0, 5)} rows={reports.attendance} emptyText="No attendance records for this month." />
      </ReportCard>
      <ReportCard title="Leave report" count={reports.leaves.length} onExport={() => downloadCsv("leaves.csv", leaveColumns, reports.leaves)}>
        <Table columns={leaveColumns.slice(0, 6)} rows={reports.leaves} emptyText="No leave records found." />
      </ReportCard>
      <ReportCard title="Department statistics" count={departments.length} onExport={() => downloadCsv("departments.csv", departmentColumns, departments)}>
        <Table columns={departmentColumns} rows={departments} emptyText="No departments found." />
      </ReportCard>
      <ReportCard title="Task completion report" count={reports.tasks.length} onExport={() => downloadCsv("tasks.csv", taskColumns, reports.tasks)}>
        <Table columns={taskColumns.slice(0, 6)} rows={reports.tasks} emptyText="No task records found." />
      </ReportCard>
    </div>
  );
}
