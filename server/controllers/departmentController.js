import mongoose from "mongoose";
import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

async function validateDepartmentManager(managerId) {
  if (!managerId) return;
  const employee = await Employee.findById(managerId).populate("user", "role").lean();
  if (!employee) throw new ApiError(400, "Department manager must be an existing employee.");
  if (employee.user?.role !== "manager") throw new ApiError(400, "Department manager must have the Manager role.");
  if (employee.status !== "Active") throw new ApiError(400, "Department manager must be active.");
}

// GET /api/departments
export const listDepartments = asyncHandler(async (req, res) => {
  const departmentFilter = {};
  if (req.user.role === "manager") {
    const manager = req.user.employeeProfile || (await Employee.findOne({ user: req.user._id }).select("_id").lean())?._id;
    if (!manager) {
      res.json({ success: true, data: { departments: [] } });
      return;
    }
    departmentFilter.manager = manager;
  }
  const departments = await Department.find(departmentFilter)
    .populate({ path: "manager", select: "employeeId designation", populate: { path: "user", select: "name" } })
    .lean();
  // Attach employee count per department
  const counts = await Employee.aggregate([
    { $match: { status: "Active" } },
    { $group: { _id: "$department", count: { $sum: 1 } } },
  ]);
  const countMap = {};
  counts.forEach((c) => { countMap[String(c._id)] = c.count; });

  const result = departments.map((d) => ({ ...d, employeeCount: countMap[String(d._id)] || 0 }));
  res.json({ success: true, data: { departments: result } });
});

// GET /api/departments/:id
export const getDepartment = asyncHandler(async (req, res) => {
  let filter = { _id: req.params.id };
  if (req.user.role === "manager") {
    const manager = req.user.employeeProfile || (await Employee.findOne({ user: req.user._id }).select("_id").lean())?._id;
    if (!manager) throw new ApiError(404, "Department not found");
    filter = { ...filter, manager };
  }
  const dept = await Department.findOne(filter)
    .populate({ path: "manager", select: "employeeId designation", populate: { path: "user", select: "name" } })
    .lean();
  if (!dept) throw new ApiError(404, "Department not found");
  res.json({ success: true, data: { department: dept } });
});

// POST /api/departments  (admin only)
export const createDepartment = asyncHandler(async (req, res) => {
  await validateDepartmentManager(req.body.manager);
  const dept = await Department.create(req.body);
  res.status(201).json({ success: true, data: { department: dept } });
});

// PUT /api/departments/:id  (admin only)
export const updateDepartment = asyncHandler(async (req, res) => {
  if (req.body.manager !== undefined) await validateDepartmentManager(req.body.manager);
  const dept = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!dept) throw new ApiError(404, "Department not found");
  res.json({ success: true, data: { department: dept } });
});

// DELETE /api/departments/:id  (admin only)
export const deleteDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.params.id);
  if (!dept) throw new ApiError(404, "Department not found");
  const count = await Employee.countDocuments({ department: dept._id });
  if (count > 0) throw new ApiError(400, `Cannot delete: ${count} employee(s) are assigned to this department.`);
  await dept.deleteOne();
  res.json({ success: true, data: { message: "Department deleted" } });
});
