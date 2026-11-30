import { Router } from "express";
import { adminMarkAttendance, checkIn, checkOut, getMyHistory, getMyToday, getTodayOverview, listAttendance } from "../controllers/attendanceController.js";
import { authorize, protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { attendanceAdminSchema, attendanceCheckSchema, attendanceHistoryQuerySchema, attendanceQuerySchema } from "../validators/schemas.js";

const router = Router();
router.use(protect);

// Employee self-service
router.post("/checkin", validate(attendanceCheckSchema), checkIn);
router.post("/checkout", validate(attendanceCheckSchema), checkOut);
router.get("/today", getMyToday);
router.get("/my", validate(attendanceHistoryQuerySchema, "query"), getMyHistory);

// Admin / Manager routes
router.get("/", authorize("admin", "manager"), validate(attendanceQuerySchema, "query"), listAttendance);
router.get("/overview/today", authorize("admin", "manager"), getTodayOverview);
router.post("/admin", authorize("admin"), validate(attendanceAdminSchema), adminMarkAttendance);

export default router;
