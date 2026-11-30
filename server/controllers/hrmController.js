import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import PerformanceFeedback from "../models/PerformanceFeedback.js";
import Task from "../models/Task.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { canAccessEmployee, getEmployeeScope, getTeamUserIds } from "../utils/hrmAccess.js";

function startOfDay(d = new Date()) {
  const r = new Date(d); r.setUTCHours(0, 0, 0, 0); return r;
}

// GET /api/hrm/dashboard  (admin/manager)
export const getHRMDashboard = asyncHandler(async (req, res) => {
  const today = startOfDay();
  const isAdmin = req.user.role === "admin";
  const employeeScope = await getEmployeeScope(req.user);
  const employees = await Employee.find(employeeScope).select("_id user status").lean();
  const employeeIds = employees.map((employee) => employee._id);
  const activeEmployeeIds = employees.filter((employee) => employee.status === "Active").map((employee) => employee._id);
  const teamUserIds = employees.map((employee) => employee.user);
  const taskScope = isAdmin ? {} : { $or: [{ owner: req.user._id }, { assignedTo: { $in: teamUserIds } }] };

  const [
    totalEmployees,
    activeEmployees,
    totalDepartments,
    presentToday,
    onLeaveToday,
    pendingLeaves,
    taskStats,
    departmentDist,
    attendanceTrend,
  ] = await Promise.all([
    Employee.countDocuments(employeeScope),
    Employee.countDocuments({ ...employeeScope, status: "Active" }),
    isAdmin
      ? Department.countDocuments({ isActive: true })
      : (() => {
          const manager = employees.find((employee) => String(employee.user) === String(req.user._id));
          return manager ? Department.countDocuments({ isActive: true, manager: manager._id }) : 0;
        })(),
    Attendance.countDocuments({ employee: { $in: activeEmployeeIds }, date: today, status: { $in: ["Present", "Late", "Half-Day"] } }),
    Leave.countDocuments({ employee: { $in: activeEmployeeIds }, status: "Approved", startDate: { $lte: today }, endDate: { $gte: today } }),
    Leave.countDocuments({ employee: { $in: employeeIds }, status: "Pending" }),
    Task.aggregate([
      { $match: taskScope },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Employee.aggregate([
      { $match: { _id: { $in: employeeIds }, status: "Active", department: { $ne: null } } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
      { $lookup: { from: "departments", localField: "_id", foreignField: "_id", as: "dept" } },
      { $unwind: "$dept" },
      { $project: { _id: 0, department: "$dept.name", count: 1 } },
      { $sort: { count: -1 } },
    ]),
    (async () => {
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const d = startOfDay();
        d.setUTCDate(d.getUTCDate() - i);
        days.push(d);
      }
      const counts = await Attendance.aggregate([
        { $match: { employee: { $in: activeEmployeeIds }, date: { $in: days }, status: { $in: ["Present", "Late", "Half-Day"] } } },
        { $group: { _id: "$date", count: { $sum: 1 } } },
      ]);
      const map = {};
      counts.forEach((c) => { map[c._id.toISOString()] = c.count; });
      return days.map((d) => ({ date: d.toISOString().slice(0, 10), present: map[d.toISOString()] || 0 }));
    })(),
  ]);

  const count = (s) => taskStats.find((r) => r._id === s)?.count || 0;
  const totalTasks = count("Pending") + count("In Progress") + count("Completed");
  const absentToday = Math.max(0, activeEmployees - presentToday - onLeaveToday);

  res.json({
    success: true,
    data: {
      stats: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees: totalEmployees - activeEmployees,
        totalDepartments,
        presentToday,
        absentToday,
        onLeaveToday,
        pendingLeaves,
        totalTasks,
        completedTasks: count("Completed"),
        pendingTasks: count("Pending"),
        inProgressTasks: count("In Progress"),
        taskCompletionRate: totalTasks ? Math.round((count("Completed") / totalTasks) * 100) : 0,
      },
      departmentDistribution: departmentDist,
      attendanceTrend,
    },
  });
});

// GET /api/hrm/reports/employees  (admin: employee report with CSV export data)
export const employeeReport = asyncHandler(async (req, res) => {
  const { department, status } = req.validatedQuery;
  const filter = await getEmployeeScope(req.user);
  if (department) filter.department = new mongoose.Types.ObjectId(department);
  if (status) filter.status = status;

  const employees = await Employee.find(filter)
    .populate("user", "name email role createdAt")
    .populate("department", "name")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: { employees } });
});

// GET /api/hrm/reports/attendance?month=YYYY-MM&department=  (admin)
export const attendanceReport = asyncHandler(async (req, res) => {
  const { month, department } = req.validatedQuery;
  const empFilter = await getEmployeeScope(req.user);
  if (department) empFilter.department = new mongoose.Types.ObjectId(department);
  const empIds = (await Employee.find(empFilter, "_id").lean()).map((e) => e._id);

  const filter = { employee: { $in: empIds } };
  if (month) {
    const [y, m] = month.split("-").map(Number);
    filter.date = { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) };
  }

  const records = await Attendance.find(filter)
    .populate({ path: "employee", select: "employeeId designation", populate: { path: "user", select: "name" } })
    .sort({ date: -1 })
    .lean();

  res.json({ success: true, data: { attendance: records } });
});

// GET /api/hrm/performance/:employeeId  (admin/manager or self)
export const getEmployeePerformance = asyncHandler(async (req, res) => {
  const { employeeId } = req.params;
  const { month } = req.validatedQuery;
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "month must use YYYY-MM format");
  const emp = await Employee.findById(employeeId).populate("user", "name email").lean();
  if (!emp) throw new ApiError(404, "Employee not found");
  if (!(await canAccessEmployee(req.user, emp))) throw new ApiError(404, "Employee not found");

  const taskMatch = { assignedTo: emp.user._id };
  const attendanceMatch = { employee: emp._id };
  if (month) {
    const [year, monthNumber] = month.split("-").map(Number);
    const from = new Date(Date.UTC(year, monthNumber - 1, 1));
    const to = new Date(Date.UTC(year, monthNumber, 1));
    taskMatch.createdAt = { $gte: from, $lt: to };
    attendanceMatch.date = { $gte: from, $lt: to };
  }

  const [taskStats, attendanceStats] = await Promise.all([
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: attendanceMatch },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);
  const feedback = await PerformanceFeedback.find({ employee: emp._id, ...(month ? { month } : {}) })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate("author", "name")
    .lean();

  const tCount = (s) => taskStats.find((r) => r._id === s)?.count || 0;
  const aCount = (s) => attendanceStats.find((r) => r._id === s)?.count || 0;
  const totalTasks = tCount("Pending") + tCount("In Progress") + tCount("Completed");
  const totalAttendance = aCount("Present") + aCount("Late") + aCount("Half-Day") + aCount("Absent");

  res.json({
    success: true,
    data: {
      employee: emp,
      month: month || null,
      feedback,
      performance: {
        tasks: { total: totalTasks, completed: tCount("Completed"), inProgress: tCount("In Progress"), pending: tCount("Pending"), completionRate: totalTasks ? Math.round((tCount("Completed") / totalTasks) * 100) : 0 },
        attendance: { present: aCount("Present"), late: aCount("Late"), halfDay: aCount("Half-Day"), absent: aCount("Absent"), total: totalAttendance, attendanceRate: totalAttendance ? Math.round(((aCount("Present") + aCount("Late")) / totalAttendance) * 100) : 0 },
      },
    },
  });
});

export const addPerformanceFeedback = asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.params.employeeId).lean();
  if (!emp) throw new ApiError(404, "Employee not found");
  if (req.user.role === "manager" && String(emp.user) === String(req.user._id)) {
    throw new ApiError(403, "Managers cannot add feedback to their own profile.");
  }
  if (!(await canAccessEmployee(req.user, emp))) throw new ApiError(404, "Employee not found");

  const feedback = await PerformanceFeedback.create({
    employee: emp._id,
    author: req.user._id,
    month: req.body.month,
    feedback: req.body.feedback,
  });
  await feedback.populate("author", "name");
  res.status(201).json({ success: true, data: { feedback } });
});

export const leaveReport = asyncHandler(async (req, res) => {
  const { status, leaveType } = req.validatedQuery;
  const employeeScope = await getEmployeeScope(req.user);
  const employees = await Employee.find(employeeScope).select("_id").lean();
  const filter = { employee: { $in: employees.map((employee) => employee._id) } };
  if (status) filter.status = status;
  if (leaveType) filter.leaveType = leaveType;
  const leaves = await Leave.find(filter)
    .populate({ path: "employee", select: "employeeId designation department", populate: { path: "user", select: "name email" } })
    .sort({ startDate: -1 })
    .lean();
  res.json({ success: true, data: { leaves } });
});

export const taskReport = asyncHandler(async (req, res) => {
  const { status } = req.validatedQuery;
  const isAdmin = req.user.role === "admin";
  const teamUserIds = isAdmin ? [] : await getTeamUserIds(req.user);
  const filter = isAdmin ? {} : { $or: [{ owner: req.user._id }, { assignedTo: { $in: teamUserIds } }] };
  if (status) filter.status = status;
  const tasks = await Task.find(filter)
    .populate("project", "name")
    .populate("assignedTo", "name email")
    .populate("department", "name")
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();
  res.json({ success: true, data: { tasks } });
});


