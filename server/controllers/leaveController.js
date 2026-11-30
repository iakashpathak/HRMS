import mongoose from "mongoose";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { canAccessEmployee, getEmployeeScope, requireEmployeeAccess } from "../utils/hrmAccess.js";

export const LEAVE_ENTITLEMENTS = { Casual: 10, Sick: 10, Earned: 10 };
const DAY_MS = 86400000;

function daysWithinYear(start, end, year) {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
  const clippedStart = new Date(Math.max(start.getTime(), yearStart.getTime()));
  const clippedEnd = new Date(Math.min(end.getTime(), yearEnd.getTime() - DAY_MS));
  return clippedEnd < clippedStart ? 0 : Math.floor((clippedEnd - clippedStart) / DAY_MS) + 1;
}

async function getLeaveUsage(employeeId, year, statuses = ["Approved"]) {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
  const records = await Leave.find({
    employee: employeeId,
    status: { $in: statuses },
    startDate: { $lt: yearEnd },
    endDate: { $gte: yearStart },
  }).select("leaveType startDate endDate").lean();
  const usage = {};
  for (const leave of records) {
    usage[leave.leaveType] = (usage[leave.leaveType] || 0) + daysWithinYear(leave.startDate, leave.endDate, year);
  }
  return usage;
}

async function getEmployeeForUser(user) {
  let emp = await Employee.findOne({ user: user._id });
  if (!emp && user.role === "admin") {
    emp = await Employee.create({ user: user._id, designation: "Administrator", status: "Active" });
    await User.findByIdAndUpdate(user._id, { employeeProfile: emp._id });
  }
  if (!emp) throw new ApiError(404, "Employee profile not found. Contact an admin.");
  return emp;
}

// POST /api/leaves  (employee submits a leave request)
export const applyLeave = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const { leaveType, startDate, endDate, reason } = req.body;

  if (!leaveType || !startDate || !endDate || !reason) throw new ApiError(400, "leaveType, startDate, endDate and reason are required");

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end < start) throw new ApiError(400, "End date must be on or after start date");

  // Check for overlapping pending/approved leaves
  const overlap = await Leave.findOne({
    employee: emp._id,
    status: { $in: ["Pending", "Approved"] },
    $or: [{ startDate: { $lte: end }, endDate: { $gte: start } }],
  });
  if (overlap) throw new ApiError(400, "You already have a leave request overlapping with these dates");

  const requestedYears = [];
  for (let year = start.getUTCFullYear(); year <= end.getUTCFullYear(); year++) requestedYears.push(year);
  for (const year of requestedYears) {
    const usage = await getLeaveUsage(emp._id, year, ["Pending", "Approved"]);
    const requestedDays = daysWithinYear(start, end, year);
    if ((usage[leaveType] || 0) + requestedDays > LEAVE_ENTITLEMENTS[leaveType]) {
      throw new ApiError(400, `The ${leaveType.toLowerCase()} leave balance is not sufficient for ${year}.`);
    }
  }

  const leave = await Leave.create({ employee: emp._id, leaveType, startDate: start, endDate: end, reason });
  res.status(201).json({ success: true, data: { leave } });
});

// GET /api/leaves/my  (employee: own leave history)
export const getMyLeaves = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const leaves = await Leave.find({ employee: emp._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: { leaves } });
});

// GET /api/leaves  (admin/manager: all leaves with filters)
export const listLeaves = asyncHandler(async (req, res) => {
  const { status, leaveType, employeeId, page, limit } = req.validatedQuery;
  const p = page;
  const l = limit;

  const employeeScope = await getEmployeeScope(req.user);
  const employees = await Employee.find(employeeScope).select("_id user").lean();
  const visibleEmployees = ["admin", "manager"].includes(req.user.role)
    ? employees.filter((employee) => String(employee.user) !== String(req.user._id))
    : employees;
  const filter = { employee: { $in: visibleEmployees.map((employee) => employee._id) } };
  if (status) filter.status = status;
  if (leaveType) filter.leaveType = leaveType;
  if (employeeId) {
    filter.employee = { $in: employees.filter((employee) => String(employee._id) === employeeId).map((employee) => employee._id) };
  }

  const [total, leaves] = await Promise.all([
    Leave.countDocuments(filter),
    Leave.find(filter)
      .skip((p - 1) * l)
      .limit(l)
      .sort({ createdAt: -1 })
      .populate({ path: "employee", select: "employeeId designation", populate: { path: "user", select: "name email" } })
      .populate("reviewedBy", "name")
      .lean(),
  ]);

  res.json({ success: true, data: { leaves, pagination: { page: p, limit: l, total, pages: Math.max(1, Math.ceil(total / l)) } } });
});

// GET /api/leaves/:id
export const getLeave = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new ApiError(404, "Leave request not found");
  const employee = await Employee.findById(leave.employee).populate("user", "name email").lean();
  if (!employee || !(await canAccessEmployee(req.user, employee))) throw new ApiError(404, "Leave request not found");
  const populated = await Leave.findById(leave._id)
    .populate({ path: "employee", select: "employeeId designation", populate: { path: "user", select: "name email" } })
    .populate("reviewedBy", "name")
    .lean();
  res.json({ success: true, data: { leave: populated } });
});

// PATCH /api/leaves/:id/review  (admin/manager: approve or reject)
export const reviewLeave = asyncHandler(async (req, res) => {
  const { status, reviewNote } = req.body;
  if (!["Approved", "Rejected"].includes(status)) throw new ApiError(400, "status must be Approved or Rejected");

  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new ApiError(404, "Leave request not found");
  const employee = await Employee.findById(leave.employee).lean();
  if (!employee) throw new ApiError(404, "Leave request not found");
  if (["admin", "manager"].includes(req.user.role) && String(employee.user) === String(req.user._id)) {
    throw new ApiError(403, "You cannot review your own leave request.");
  }
  await requireEmployeeAccess(req.user, employee);
  if (leave.status !== "Pending") throw new ApiError(400, "Only pending leave requests can be reviewed");

  leave.status = status;
  leave.reviewedBy = req.user._id;
  leave.reviewNote = reviewNote || "";
  leave.reviewedAt = new Date();
  await leave.save();

  const populated = await Leave.findById(leave._id)
    .populate({ path: "employee", select: "employeeId designation", populate: { path: "user", select: "name email" } })
    .lean();
  res.json({ success: true, data: { leave: populated } });
});

// GET /api/leaves/balance/my — personal annual balance, based on approved leave.
export const getMyLeaveBalance = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const year = req.validatedQuery.year || new Date().getUTCFullYear();
  if (!Number.isInteger(year) || year < 2000 || year > 2200) throw new ApiError(400, "year must be a valid four-digit year");

  const usedByType = await getLeaveUsage(emp._id, year);
  const balances = Object.fromEntries(
    Object.entries(LEAVE_ENTITLEMENTS).map(([type, entitlement]) => [
      type,
      { entitlement, used: usedByType[type] || 0, remaining: Math.max(0, entitlement - (usedByType[type] || 0)) },
    ])
  );
  res.json({ success: true, data: { year, balances } });
});

// DELETE /api/leaves/:id  (employee: cancel own pending leave)
export const cancelLeave = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new ApiError(404, "Leave request not found");
  if (String(leave.employee) !== String(emp._id)) throw new ApiError(403, "You cannot cancel someone else's leave");
  if (leave.status !== "Pending") throw new ApiError(400, "Only pending leaves can be cancelled");
  await leave.deleteOne();
  res.json({ success: true, data: { message: "Leave request cancelled" } });
});
