import { z } from "zod";
import { PROJECT_STATUSES } from "../models/Project.js";
import { TASK_PRIORITIES, TASK_STATUSES } from "../models/Task.js";

export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

const email = z.string({ required_error: "Email is required" }).trim().toLowerCase().email("Please provide a valid email");

const password = z
  .string({ required_error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");

const name = z.string({ required_error: "Name is required" }).trim().min(2, "Name must be at least 2 characters").max(50);

// "" or null clears the date; undefined means "not provided".
const dateField = z
  .string()
  .nullable()
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Invalid date" });
      return z.NEVER;
    }
    return d;
  });

const atLeastOne = (obj) => Object.keys(obj).length > 0;
const atLeastOneMsg = { message: "Provide at least one field to update" };

export const registerSchema = z.object({ name, email, password, role: z.enum(["user", "admin"]).default("user") });
export const loginSchema = z.object({ email, password: z.string({ required_error: "Password is required" }).min(1, "Password is required") });

export const profileSchema = z.object({ name, email }).partial().refine(atLeastOne, atLeastOneMsg);
export const passwordChangeSchema = z
  .object({ currentPassword: z.string().min(1, "Current password is required"), newPassword: password })
  .refine((d) => d.currentPassword !== d.newPassword, { message: "New password must be different", path: ["newPassword"] });

const projectBase = z.object({
  name: z.string({ required_error: "Project name is required" }).trim().min(1, "Project name is required").max(100),
  description: z.string().trim().max(500).default(""),
  status: z.enum(PROJECT_STATUSES).default("Active"),
  assignedEmployees: z.array(objectId).default([]),
});
export const projectCreateSchema = projectBase;
export const projectUpdateSchema = projectBase.partial().refine(atLeastOne, atLeastOneMsg);

const taskBase = z.object({
  title: z.string({ required_error: "Task title is required" }).trim().min(1, "Task title is required").max(120),
  description: z.string().trim().max(1000).default(""),
  project: objectId,
  assignedTo: objectId.nullable().optional(),
  department: objectId.nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).default("Medium"),
  status: z.enum(TASK_STATUSES).default("Pending"),
  dueDate: dateField,
});
export const taskCreateSchema = taskBase;
export const taskUpdateSchema = taskBase.partial().refine(atLeastOne, atLeastOneMsg);

export const taskQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  project: objectId.optional(),
  sort: z.enum(["newest", "oldest", "due", "priority"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const projectQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

export const idParamSchema = z.object({ id: objectId });
export const employeeIdParamSchema = z.object({ employeeId: objectId });

const employeeFields = {
  phone: z.string().trim().max(20).optional(),
  designation: z.string().trim().max(100).optional(),
  department: objectId.nullable().optional(),
  joiningDate: dateField,
  status: z.enum(["Active", "Inactive"]).optional(),
  address: z.string().trim().max(300).optional(),
  avatar: z.string().trim().max(500).optional(),
};

export const employeeCreateSchema = z.object({
  name,
  email,
  password: password.optional(),
  role: z.enum(["user", "manager", "admin"]).default("user"),
  ...employeeFields,
});
export const employeeUpdateSchema = z
  .object({
    name: name.optional(),
    email: email.optional(),
    role: z.enum(["user", "manager", "admin"]).optional(),
    ...employeeFields,
  })
  .refine(atLeastOne, atLeastOneMsg);
export const employeeQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["Active", "Inactive"]).optional(),
  department: objectId.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  manager: objectId.nullable().optional(),
  isActive: z.boolean().optional(),
});
export const departmentUpdateSchema = departmentCreateSchema.partial().refine(atLeastOne, atLeastOneMsg);

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));
export const leaveCreateSchema = z
  .object({
    leaveType: z.enum(["Casual", "Sick", "Earned"]),
    startDate: dateOnly,
    endDate: dateOnly,
    reason: z.string().trim().min(1).max(500),
  })
  .refine((value) => value.endDate >= value.startDate, { message: "End date must be on or after start date", path: ["endDate"] });
export const leaveReviewSchema = z.object({
  status: z.enum(["Approved", "Rejected"]),
  reviewNote: z.string().trim().max(300).optional(),
});
export const leaveQuerySchema = z.object({
  status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
  leaveType: z.enum(["Casual", "Sick", "Earned"]).optional(),
  employeeId: objectId.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const attendanceCheckSchema = z.object({ notes: z.string().trim().max(300).optional() });
export const attendanceQuerySchema = z.object({
  date: dateOnly.optional(),
  department: objectId.optional(),
  employeeId: objectId.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export const attendanceAdminSchema = z.object({
  employeeId: objectId,
  date: dateOnly,
  status: z.enum(["Present", "Absent", "Late", "Half-Day", "On Leave"]),
  checkIn: z.string().datetime().nullable().optional(),
  checkOut: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(300).optional(),
});
export const attendanceHistoryQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a YYYY-MM month").optional(),
});
export const leaveBalanceQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2200).optional(),
});
export const employeeReportQuerySchema = z.object({
  department: objectId.optional(),
  status: z.enum(["Active", "Inactive"]).optional(),
});
export const attendanceReportQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a YYYY-MM month").optional(),
  department: objectId.optional(),
});
export const leaveReportQuerySchema = z.object({
  status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
  leaveType: z.enum(["Casual", "Sick", "Earned"]).optional(),
});
export const taskReportQuerySchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
});
export const performanceQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a YYYY-MM month").optional(),
});
export const performanceFeedbackSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a YYYY-MM month"),
  feedback: z.string().trim().min(2).max(1500),
});
