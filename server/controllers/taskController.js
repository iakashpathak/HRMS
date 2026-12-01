import Project from "../models/Project.js";
import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import Task from "../models/Task.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { logActivity } from "../utils/activity.js";
import { escapeRegex } from "./projectController.js";
import { canAccessEmployee, getTeamUserIds } from "../utils/hrmAccess.js";

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  due: { dueDate: 1, createdAt: -1 }, // nulls sort first in Mongo ascending; handled in the UI
};

const POPULATE = { path: "project", select: "name status" };
const ASSIGNEE_POPULATE = { path: "assignedTo", select: "name email" };

async function getTaskScope(user) {
  if (user.role === "admin") return {};
  const teamUserIds = user.role === "manager" ? await getTeamUserIds(user) : [user._id];
  const assignedProjectIds = await Project.distinct("_id", { assignedEmployees: user._id });
  return {
    $or: [
      { owner: user._id },
      { assignedTo: { $in: teamUserIds } },
      { project: { $in: assignedProjectIds } },
    ],
  };
}

async function validateAssignee(user, assignedTo) {
  if (!assignedTo) return null;
  if (!["admin", "manager"].includes(user.role)) throw new ApiError(403, "Only admins and managers can assign tasks.");
  const employee = await Employee.findOne({ user: assignedTo, status: "Active" });
  if (!employee) throw new ApiError(400, "Tasks can only be assigned to active employees.");
  if (!(await canAccessEmployee(user, employee))) throw new ApiError(403, "You cannot assign tasks outside your team.");
  return employee;
}

async function validateDepartment(user, departmentId) {
  const department = await Department.findById(departmentId);
  if (!department) throw new ApiError(400, "Department not found");
  if (user.role === "manager") {
    const manager = await Employee.findOne({ user: user._id }).select("_id").lean();
    if (!manager || String(department.manager) !== String(manager._id)) {
      throw new ApiError(403, "You cannot assign tasks to a department you do not manage.");
    }
  }
  if (user.role === "user") throw new ApiError(403, "Only admins and managers can associate departments.");
}

// A task may only be attached to a project the same user owns.
async function assertOwnsProject(projectId, ownerId, isAdmin = false) {
  const projectFilter = isAdmin ? { _id: projectId } : { _id: projectId, owner: ownerId };
  if (!(await Project.exists(projectFilter))) throw new ApiError(400, "Project not found");
}

// GET /api/tasks?q=&status=&priority=&project=&sort=&page=&limit=
export const listTasks = asyncHandler(async (req, res) => {
  const { q, status, priority, project, sort, page, limit } = req.validatedQuery;
  const filter = await getTaskScope(req.user);
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (project) filter.project = project;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    const search = { $or: [{ title: rx }, { description: rx }] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, search];
      delete filter.$or;
    } else {
      filter.$or = search.$or;
    }
  }

  const totalPromise = Task.countDocuments(filter);
  let tasksPromise;
  if (sort === "priority") {
    // Sort High > Medium > Low using an aggregation weight, then re-hydrate with populate.
    const weight = { $switch: { branches: [{ case: { $eq: ["$priority", "High"] }, then: 0 }, { case: { $eq: ["$priority", "Medium"] }, then: 1 }], default: 2 } };
    tasksPromise = (async () => {
      const ids = await Task.aggregate([
        { $match: filter },
        { $addFields: { w: weight } },
        { $sort: { w: 1, createdAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      const order = ids.map((d) => String(d._id));
      const docs = await Task.find({ _id: { $in: order } }).populate(POPULATE).populate(ASSIGNEE_POPULATE).lean();
      const positions = new Map(order.map((id, index) => [id, index]));
      return docs.sort((a, b) => positions.get(String(a._id)) - positions.get(String(b._id)));
    })();
  } else {
    tasksPromise = Task.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit).populate(POPULATE).populate(ASSIGNEE_POPULATE).lean();
  }
  const [total, tasks] = await Promise.all([totalPromise, tasksPromise]);

  res.json({ success: true, data: { tasks, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } } });
});

// GET /api/tasks/:id
export const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskScope(req.user)) });
  if (!task) throw new ApiError(404, "Task not found");
  await task.populate(POPULATE);
  await task.populate(ASSIGNEE_POPULATE);
  res.json({ success: true, data: { task } });
});

// POST /api/tasks
export const createTask = asyncHandler(async (req, res) => {
  await assertOwnsProject(req.body.project, req.user._id, req.user.role === "admin");
  let department = req.body.department || null;
  if (req.user.role === "user" && (req.body.assignedTo || department)) {
    throw new ApiError(403, "Only admins and managers can assign tasks or associate departments.");
  }
  if (req.body.assignedTo) {
    const employee = await validateAssignee(req.user, req.body.assignedTo);
    if (department && String(employee.department) !== String(department)) throw new ApiError(400, "The selected employee does not belong to this department.");
    department = department || employee.department;
  }
  if (department) await validateDepartment(req.user, department);
  const task = await Task.create({ ...req.body, department, owner: req.user._id });
  await task.populate(POPULATE);
  await task.populate(ASSIGNEE_POPULATE);
  await logActivity(req.user._id, "created", "task", task.title);
  res.status(201).json({ success: true, data: { task } });
});

// PUT /api/tasks/:id
export const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskScope(req.user)) });
  if (!task) throw new ApiError(404, "Task not found");
  if (req.user.role !== "admin" && Object.keys(req.body).some((key) => key !== "status")) {
    throw new ApiError(403, "Only admins can edit task details or reassign tasks. You can only update task status.");
  }
  if (req.user.role === "user" && req.body.status !== undefined && String(task.assignedTo) !== String(req.user._id)) {
    throw new ApiError(403, "You can only update the status of tasks assigned to you.");
  }
  if (req.user.role === "user" && (req.body.assignedTo !== undefined || req.body.department !== undefined)) {
    throw new ApiError(403, "Only admins and managers can assign tasks or associate departments.");
  }
  if (req.body.assignedTo !== undefined) {
    const employee = await validateAssignee(req.user, req.body.assignedTo);
    if (req.body.department && employee && String(employee.department) !== String(req.body.department)) {
      throw new ApiError(400, "The selected employee does not belong to this department.");
    }
    if (!req.body.department && employee) req.body.department = employee.department;
  }
  if (req.body.department) await validateDepartment(req.user, req.body.department);
  if (req.body.project && String(req.body.project) !== String(task.project)) {
    await assertOwnsProject(req.body.project, req.user._id, req.user.role === "admin");
  }
  const wasCompleted = task.status === "Completed";
  task.set(req.body);
  await task.save();
  await task.populate(POPULATE);
  await task.populate(ASSIGNEE_POPULATE);
  const justCompleted = !wasCompleted && task.status === "Completed";
  await logActivity(req.user._id, justCompleted ? "completed" : "updated", "task", task.title);
  res.json({ success: true, data: { task } });
});

// DELETE /api/tasks/:id
export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, ...(await getTaskScope(req.user)) });
  if (!task) throw new ApiError(404, "Task not found");
  if (req.user.role === "user" && String(task.owner) !== String(req.user._id)) {
    throw new ApiError(403, "Employees cannot delete tasks assigned to them.");
  }
  await task.deleteOne();
  await logActivity(req.user._id, "deleted", "task", task.title);
  res.json({ success: true, data: { message: "Task deleted" } });
});
