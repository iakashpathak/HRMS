import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { canAccessEmployee, getEmployeeScope } from "../utils/hrmAccess.js";

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function assertEmployeeCanBeDeactivated(employee, actingUserId) {
  if (String(employee.user) === String(actingUserId)) {
    throw new ApiError(400, "You cannot deactivate your own account.");
  }
  if (await Department.exists({ manager: employee._id })) {
    throw new ApiError(400, "Reassign this employee's managed department before deactivation.");
  }
  const account = await User.findById(employee.user);
  if (!account) throw new ApiError(404, "Employee login account not found");
  if (account.role === "admin") {
    const activeAdmins = await User.countDocuments({ role: "admin", isActive: { $ne: false } });
    if (activeAdmins <= 1) throw new ApiError(400, "The last active admin account cannot be deactivated.");
  }
  return account;
}

// GET /api/employees?q=&status=&department=&page=&limit=
export const listEmployees = asyncHandler(async (req, res) => {
  const { q, status, department, page, limit } = req.validatedQuery;
  const p = page;
  const l = limit;

  const filter = await getEmployeeScope(req.user);
  if (filter.$or) {
    filter.$or = [...filter.$or];
  }
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }, "_id").lean();
    const searchConditions = [
      { employeeId: rx },
      { designation: rx },
      { user: { $in: users.map((u) => u._id) } },
    ];
    if (filter.$or) {
      const scope = filter.$or;
      delete filter.$or;
      filter.$and = [{ $or: scope }, { $or: searchConditions }];
    } else {
      filter.$or = searchConditions;
    }
  }

  if (status) filter.status = status;
  if (department) filter.department = new mongoose.Types.ObjectId(department);

  const [total, employees] = await Promise.all([
    Employee.countDocuments(filter),
    Employee.find(filter)
      .skip((p - 1) * l)
      .limit(l)
      .populate("user", "name email role")
      .populate("department", "name")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  res.json({
    success: true,
    data: { employees, pagination: { page: p, limit: l, total, pages: Math.max(1, Math.ceil(total / l)) } },
  });
});

// GET /api/employees/:id
export const getEmployee = asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.params.id)
    .populate("user", "name email role")
    .populate("department", "name description")
    .lean();
  if (!emp) throw new ApiError(404, "Employee not found");
  if (!(await canAccessEmployee(req.user, emp))) throw new ApiError(404, "Employee not found");
  res.json({ success: true, data: { employee: emp } });
});

// GET /api/employees/me  — current user's employee profile
export const getMyProfile = asyncHandler(async (req, res) => {
  let emp = await Employee.findOne({ user: req.user._id })
    .populate("user", "name email role")
    .populate("department", "name")
    .lean();
  if (!emp && req.user.role === "admin") {
    const created = await Employee.create({ user: req.user._id, designation: "Administrator", status: "Active" });
    await User.findByIdAndUpdate(req.user._id, { employeeProfile: created._id });
    emp = await Employee.findById(created._id)
      .populate("user", "name email role")
      .populate("department", "name")
      .lean();
  }
  if (!emp) throw new ApiError(404, "Employee profile not found. Contact an admin.");
  res.json({ success: true, data: { employee: emp } });
});

// POST /api/employees  (admin only) — creates employee record + creates the linked User account if email provided
export const createEmployee = asyncHandler(async (req, res) => {
  const { name, email, password, role = "user", phone, designation, department, joiningDate, address } = req.body;

  if (!name || !email) throw new ApiError(400, "Name and email are required");
  if (department && !(await Department.exists({ _id: department }))) throw new ApiError(400, "Department not found");

  // Check if User already exists
  let user = await User.findOne({ email: email.toLowerCase().trim() });
  let createdUser = false;
  let temporaryPassword;
  if (!user) {
    temporaryPassword = password || `${randomBytes(18).toString("base64url")}A1`;
    user = await User.create({ name, email, password: temporaryPassword, role });
    createdUser = true;
  } else {
    // User exists — check no employee profile yet
    const existing = await Employee.findOne({ user: user._id });
    if (existing) throw new ApiError(409, "An employee profile already exists for this email");
    // Link existing accounts without changing their login role or credentials.
    if (name && user.name !== name) user.name = name;
    if (user.isModified()) await user.save();
  }

  const emp = await Employee.create({ user: user._id, phone, designation, department: department || null, joiningDate: joiningDate || null, address });

  // Link back on User
  user.employeeProfile = emp._id;
  await user.save();

  const populated = await Employee.findById(emp._id)
    .populate("user", "name email role")
    .populate("department", "name")
    .lean();

  res.status(201).json({
    success: true,
    data: { employee: populated, createdUser, ...(createdUser ? { temporaryPassword } : {}) },
  });
});

// PUT /api/employees/:id  (admin or self for allowed fields)
export const updateEmployee = asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) throw new ApiError(404, "Employee not found");

  const isSelf = String(emp.user) === String(req.user._id);
  const isAdmin = req.user.role === "admin";

  if (!isAdmin && !isSelf) throw new ApiError(403, "You do not have permission to update this profile");
  if (isSelf && Object.keys(req.body).some((key) => !["phone", "address", "avatar"].includes(key))) {
    throw new ApiError(403, "You may only update your phone, address, and avatar.");
  }

  // Employees can only update limited fields
  const allowedForSelf = ["phone", "address", "avatar"];
  const allowedForAdmin = ["phone", "designation", "department", "joiningDate", "status", "address", "avatar"];
  const allowed = isAdmin ? allowedForAdmin : allowedForSelf;

  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (updates.department && !(await Department.exists({ _id: updates.department }))) throw new ApiError(400, "Department not found");
  if (isAdmin && updates.status === "Inactive" && emp.status !== "Inactive") {
    await assertEmployeeCanBeDeactivated(emp, req.user._id);
  }

  // Admin can also update name/email/role on the linked User
  if (isAdmin) {
    const userUpdates = {};
    if (req.body.name) userUpdates.name = req.body.name;
    if (req.body.email) userUpdates.email = req.body.email.toLowerCase().trim();
    if (req.body.role) userUpdates.role = req.body.role;
    if (updates.status) userUpdates.isActive = updates.status === "Active";
    if (userUpdates.role && userUpdates.role !== "manager" && await Department.exists({ manager: emp._id })) {
      throw new ApiError(400, "Reassign this employee's managed department before changing their role.");
    }
    if (Object.keys(userUpdates).length) {
      await User.findByIdAndUpdate(emp.user, userUpdates, { runValidators: true });
    }
  }

  emp.set(updates);
  await emp.save();

  const populated = await Employee.findById(emp._id)
    .populate("user", "name email role")
    .populate("department", "name")
    .lean();
  res.json({ success: true, data: { employee: populated } });
});

// DELETE /api/employees/:id  (admin only) — deactivate and retain historical records
export const deleteEmployee = asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) throw new ApiError(404, "Employee not found");
  const account = await assertEmployeeCanBeDeactivated(emp, req.user._id);
  emp.status = "Inactive";
  await emp.save();
  account.isActive = false;
  await account.save();
  res.json({ success: true, data: { message: "Employee account deactivated; historical records were retained." } });
});
