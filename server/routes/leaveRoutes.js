import { Router } from "express";
import { applyLeave, cancelLeave, getLeave, getMyLeaveBalance, getMyLeaves, listLeaves, reviewLeave } from "../controllers/leaveController.js";
import { authorize, protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema, leaveBalanceQuerySchema, leaveCreateSchema, leaveQuerySchema, leaveReviewSchema } from "../validators/schemas.js";

const router = Router();
router.use(protect);

router.post("/", validate(leaveCreateSchema), applyLeave);
router.get("/balance/my", validate(leaveBalanceQuerySchema, "query"), getMyLeaveBalance);
router.get("/my", getMyLeaves);
router.get("/", authorize("admin", "manager"), validate(leaveQuerySchema, "query"), listLeaves);
router.get("/:id", validate(idParamSchema, "params"), getLeave);
router.patch("/:id/review", authorize("admin", "manager"), validate(idParamSchema, "params"), validate(leaveReviewSchema), reviewLeave);
router.delete("/:id", validate(idParamSchema, "params"), cancelLeave);

export default router;
