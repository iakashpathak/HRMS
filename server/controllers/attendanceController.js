import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getEmployeeScope } from "../utils/hrmAccess.js";

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Helper — resolve Employee from req.user (auto-provision for admin if missing)
async function getEmployeeForUser(user) {
  let emp = await Employee.findOne({ user: user._id });
  if (!emp && user.role === "admin") {
    emp = await Employee.create({ user: user._id, designation: "Administrator", status: "Active" });
    await User.findByIdAndUpdate(user._id, { employeeProfile: emp._id });
  }
  if (!emp) throw new ApiError(404, "Employee profile not found. Contact an admin.");
  return emp;
}

// POST /api/attendance/checkin  (employee: check themselves in)
export const checkIn = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const today = startOfDay();

  const existing = await Attendance.findOne({ employee: emp._id, date: today });
  if (existing) throw new ApiError(400, "You have already checked in today");

  const record = await Attendance.create({
    employee: emp._id,
    date: today,
    checkIn: new Date(),
    status: "Present",
    notes: req.body.notes || "",
  });

  res.status(201).json({ success: true, data: { attendance: record } });
});

// POST /api/attendance/checkout  (employee: check themselves out)
export const checkOut = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const today = startOfDay();

  const record = await Attendance.findOne({ employee: emp._id, date: today });
  if (!record) throw new ApiError(400, "No check-in found for today. Please check in first.");
  if (record.checkOut) throw new ApiError(400, "You have already checked out today.");

  const checkOutAt = new Date();
  if (checkOutAt <= record.checkIn) throw new ApiError(400, "Check-out must be later than check-in.");
  record.checkOut = checkOutAt;
  if (req.body.notes) record.notes = req.body.notes;
  await record.save();

  res.json({ success: true, data: { attendance: record } });
});

// GET /api/attendance/today  (employee: their own today record)
export const getMyToday = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const today = startOfDay();
  const record = await Attendance.findOne({ employee: emp._id, date: today }).lean();
  res.json({ success: true, data: { attendance: record || null } });
});

// GET /api/attendance/my?month=YYYY-MM  (employee: personal history)
export const getMyHistory = asyncHandler(async (req, res) => {
  const emp = await getEmployeeForUser(req.user);
  const { month } = req.validatedQuery; // e.g. "2024-11"
  const filter = { employee: emp._id };
  if (month) {
    const [y, m] = month.split("-").map(Number);
    filter.date = { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) };
  }
  const records = await Attendance.find(filter).sort({ date: -1 }).lean();
  res.json({ success: true, data: { attendance: records } });
});

// GET /api/attendance?date=YYYY-MM-DD&department=&page=&limit=  (admin/manager)
export const listAttendance = asyncHandler(async (req, res) => {
  const { date, department, employeeId, page, limit } = req.validatedQuery;
  const p = page;
  const l = limit;

  // Build employee filter
  const empFilter = await getEmployeeScope(req.user);
  if (department) empFilter.department = new mongoose.Types.ObjectId(department);
  if (employeeId) empFilter._id = new mongoose.Types.ObjectId(employeeId);
  const empIds = (await Employee.find(empFilter, "_id").lean()).map((e) => e._id);

  const filter = { employee: { $in: empIds } };
  if (date) {
    const d = startOfDay(new Date(date));
    filter.date = d;
  }

  const [total, records] = await Promise.all([
    Attendance.countDocuments(filter),
    Attendance.find(filter)
      .skip((p - 1) * l)
      .limit(l)
      .sort({ date: -1, createdAt: -1 })
      .populate({ path: "employee", select: "employeeId designation", populate: { path: "user", select: "name email" } })
      .lean(),
  ]);

  res.json({ success: true, data: { attendance: records, pagination: { page: p, limit: l, total, pages: Math.max(1, Math.ceil(total / l)) } } });
});

// GET /api/attendance/overview/today  (admin: summary for today)
export const getTodayOverview = asyncHandler(async (req, res) => {
  const today = startOfDay();
  const employeeScope = await getEmployeeScope(req.user);
  const activeEmployeeIds = (await Employee.find({ ...employeeScope, status: "Active" }).select("_id").lean()).map((e) => e._id);
  const totalActive = activeEmployeeIds.length;
  const presentToday = await Attendance.countDocuments({ employee: { $in: activeEmployeeIds }, date: today, status: { $in: ["Present", "Late", "Half-Day"] } });
  const onLeaveToday = await Leave.countDocuments({
    employee: { $in: activeEmployeeIds },
    status: "Approved",
    startDate: { $lte: today },
    endDate: { $gte: today },
  });
  const absentToday = Math.max(0, totalActive - presentToday - onLeaveToday);

  res.json({
    success: true,
    data: { totalActive, presentToday, absentToday, onLeaveToday, lateToday: await Attendance.countDocuments({ employee: { $in: activeEmployeeIds }, date: today, status: "Late" }) },
  });
});

// Admin: mark attendance for an employee manually
// POST /api/attendance/admin  (admin only)
export const adminMarkAttendance = asyncHandler(async (req, res) => {
  const { employeeId, date, status, checkIn, checkOut, notes } = req.body;
  if (!employeeId || !date || !status) throw new ApiError(400, "employeeId, date and status are required");
  if (!(await Employee.exists({ _id: employeeId }))) throw new ApiError(404, "Employee not found");

  const day = startOfDay(new Date(date));
  const existing = await Attendance.findOne({ employee: employeeId, date: day }).lean();
  const checkInAt = checkIn === undefined ? existing?.checkIn || null : checkIn ? new Date(checkIn) : null;
  const checkOutAt = checkOut === undefined ? existing?.checkOut || null : checkOut ? new Date(checkOut) : null;
  if (checkOutAt && !checkInAt) throw new ApiError(400, "A check-in timestamp is required when setting check-out.");
  if (checkInAt && startOfDay(checkInAt).getTime() !== day.getTime()) throw new ApiError(400, "Check-in must be on the attendance date.");
  if (checkOutAt && (startOfDay(checkOutAt).getTime() !== day.getTime() || checkOutAt <= checkInAt)) {
    throw new ApiError(400, "Check-out must be later than check-in on the attendance date.");
  }

  const record = await Attendance.findOne({ employee: employeeId, date: day }) || new Attendance({ employee: employeeId, date: day });
  record.status = status;
  record.checkIn = checkInAt;
  record.checkOut = checkOutAt;
  if (notes !== undefined) record.notes = notes;
  await record.save();

  res.json({ success: true, data: { attendance: record } });
});
