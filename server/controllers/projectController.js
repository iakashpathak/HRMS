import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Employee from "../models/Employee.js";
import ApiError from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { logActivity } from "../utils/activity.js";
import { getTeamUserIds } from "../utils/hrmAccess.js";

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function validateAssignedEmployees(userIds = [], previouslyAssigned = []) {
  const uniqueIds = [...new Set(userIds.map(String))];
  if (uniqueIds.length === 0) return [];

  const employees = await Employee.find({ user: { $in: uniqueIds }, status: "Active" }).select("user").lean();
  const validIds = new Set([...employees.map((employee) => String(employee.user)), ...previouslyAssigned.map(String)]);
  if (uniqueIds.some((id) => !validIds.has(id))) {
    throw new ApiError(400, "Projects can only be assigned to active employees.");
  }
  return uniqueIds;
}

async function getTaskScopeForProjects(user) {
  if (user.role === "admin") return {};
  const teamUserIds = user.role === "manager" ? await getTeamUserIds(user) : [user._id];
  return { $or: [{ owner: user._id }, { assignedTo: { $in: teamUserIds } }] };
}

function getProjectTaskScope(taskScope, projects, user) {
  if (user.role === "admin" || projects.length === 0) return taskScope;
  return {
    $or: [...taskScope.$or, { project: { $in: projects.map((project) => project._id) } }],
  };
}

// Adds { total, pending, inProgress, completed } to each project in one aggregation (no N+1 queries).
async function withTaskCounts(projects, taskScope = {}) {
  if (projects.length === 0) return [];

  const rows = await Task.aggregate([
    {
      $match: {
        ...taskScope,
        project: { $in: projects.map((project) => project._id) },
      },
    },
    { $group: { _id: { project: "$project", status: "$status" }, count: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const r of rows) {
    const key = String(r._id.project);
    const c = map.get(key) || { total: 0, pending: 0, inProgress: 0, completed: 0 };
    c.total += r.count;
    if (r._id.status === "Pending") c.pending += r.count;
    if (r._id.status === "In Progress") c.inProgress += r.count;
    if (r._id.status === "Completed") c.completed += r.count;
    map.set(key, c);
  }
  return projects.map((p) => ({
    ...p,
    taskCounts: map.get(String(p._id)) || { total: 0, pending: 0, inProgress: 0, completed: 0 },
  }));
}

// GET /api/projects?q=&status=
export const listProjects = asyncHandler(async (req, res) => {
  const { q, status } = req.validatedQuery;
  const taskScope = await getTaskScopeForProjects(req.user);
  const filter = {};
  if (req.user.role !== "admin") {
    const assignedProjectIds = await Task.distinct("project", taskScope);
    filter.$or = [{ owner: req.user._id }, { assignedEmployees: req.user._id }, { _id: { $in: assignedProjectIds } }];
  }
  if (status) filter.status = status;
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
  const projects = await Project.find(filter).sort({ createdAt: -1 }).populate("assignedEmployees", "name").lean();
  res.json({ success: true, data: { projects: await withTaskCounts(projects, getProjectTaskScope(taskScope, projects, req.user)) } });
});

// GET /api/projects/:id
export const getProject = asyncHandler(async (req, res) => {
  const taskScope = await getTaskScopeForProjects(req.user);
  let project;
  if (req.user.role === "admin") {
    project = await Project.findById(req.params.id).lean();
  } else {
    const assignedProjectIds = await Task.distinct("project", taskScope);
    project = await Project.findOne({
      _id: req.params.id,
      $or: [{ owner: req.user._id }, { assignedEmployees: req.user._id }, { _id: { $in: assignedProjectIds } }],
    }).populate("assignedEmployees", "name").lean();
  }
  if (!project) throw new ApiError(404, "Project not found");
  if (req.user.role === "admin") {
    project = await Project.populate(project, { path: "assignedEmployees", select: "name" });
  }
  const [withCounts] = await withTaskCounts([project], getProjectTaskScope(taskScope, [project], req.user));
  res.json({ success: true, data: { project: withCounts } });
});

// POST /api/projects  (admin only)
export const createProject = asyncHandler(async (req, res) => {
  const assignedEmployees = await validateAssignedEmployees(req.body.assignedEmployees);
  const project = await Project.create({ ...req.body, assignedEmployees, owner: req.user._id }); // owner comes from the token, NEVER from the body
  await project.populate("assignedEmployees", "name");
  await logActivity(req.user._id, "created", "project", project.name);
  res.status(201).json({ success: true, data: { project } });
});

// PUT /api/projects/:id  (admin only)
export const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");
  if (req.body.assignedEmployees !== undefined) {
    req.body.assignedEmployees = await validateAssignedEmployees(req.body.assignedEmployees, project.assignedEmployees);
  }
  project.set(req.body);
  await project.save();
  await project.populate("assignedEmployees", "name");
  await logActivity(req.user._id, "updated", "project", project.name);
  res.json({ success: true, data: { project } });
});

// DELETE /api/projects/:id  (admin only; also removes the project's tasks)
export const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");
  const { deletedCount } = await Task.deleteMany({ project: project._id });
  await project.deleteOne();
  await logActivity(req.user._id, "deleted", "project", project.name);
  res.json({ success: true, data: { message: "Project deleted", deletedTasks: deletedCount } });
});
