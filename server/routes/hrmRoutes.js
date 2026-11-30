import { Router } from "express";
import { addPerformanceFeedback, attendanceReport, employeeReport, getEmployeePerformance, getHRMDashboard, leaveReport, taskReport } from "../controllers/hrmController.js";
import { authorize, protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  attendanceReportQuerySchema,
  employeeIdParamSchema,
  employeeReportQuerySchema,
  leaveReportQuerySchema,
  performanceFeedbackSchema,
  performanceQuerySchema,
  taskReportQuerySchema,
} from "../validators/schemas.js";

const router = Router();
router.use(protect);

router.get("/dashboard", authorize("admin", "manager"), getHRMDashboard);
router.get("/reports/employees", authorize("admin", "manager"), validate(employeeReportQuerySchema, "query"), employeeReport);
router.get("/reports/attendance", authorize("admin", "manager"), validate(attendanceReportQuerySchema, "query"), attendanceReport);
router.get("/reports/leaves", authorize("admin", "manager"), validate(leaveReportQuerySchema, "query"), leaveReport);
router.get("/reports/tasks", authorize("admin", "manager"), validate(taskReportQuerySchema, "query"), taskReport);
router.get("/performance/:employeeId", validate(employeeIdParamSchema, "params"), validate(performanceQuerySchema, "query"), getEmployeePerformance);
router.post("/performance/:employeeId/feedback", authorize("admin", "manager"), validate(employeeIdParamSchema, "params"), validate(performanceFeedbackSchema), addPerformanceFeedback);

export default router;
