import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import ApiError from "./ApiError.js";

export async function getEmployeeScope(user) {
  if (user.role === "admin") return {};

  const employee = await Employee.findOne({ user: user._id }).select("_id").lean();
  if (user.role === "manager") {
    if (!employee) return { user: user._id };
    const departments = await Department.find({ manager: employee?._id }).distinct("_id");
    const scopes = [{ user: user._id }];
    if (departments.length) scopes.push({ department: { $in: departments } });
    return { $or: scopes };
  }

  return employee ? { _id: employee._id } : { _id: { $exists: false } };
}

export async function canAccessEmployee(user, employee) {
  if (user.role === "admin") return true;

  const employeeUserId = employee.user?._id || employee.user;
  if (String(employeeUserId) === String(user._id)) return true;
  if (user.role !== "manager" || !employee.department) return false;

  const manager = user.employeeProfile || (await Employee.findOne({ user: user._id }).select("_id").lean())?._id;
  if (!manager) return false;
  const departmentId = employee.department._id || employee.department;
  return Boolean(await Department.exists({ manager, _id: departmentId }));
}

export async function requireEmployeeAccess(user, employee) {
  if (!(await canAccessEmployee(user, employee))) {
    throw new ApiError(403, "You do not have permission to access this employee.");
  }
}

export async function getTeamUserIds(user) {
  const scope = await getEmployeeScope(user);
  const employees = await Employee.find(scope).select("user").lean();
  return employees.map((employee) => employee.user);
}
