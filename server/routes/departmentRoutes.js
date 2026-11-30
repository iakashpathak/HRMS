import { Router } from "express";
import { createDepartment, deleteDepartment, getDepartment, listDepartments, updateDepartment } from "../controllers/departmentController.js";
import { authorize, protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { departmentCreateSchema, departmentUpdateSchema, idParamSchema } from "../validators/schemas.js";

const router = Router();
router.use(protect);

router.route("/").get(authorize("admin", "manager"), listDepartments).post(authorize("admin"), validate(departmentCreateSchema), createDepartment);
router
  .route("/:id")
  .all(validate(idParamSchema, "params"))
  .get(authorize("admin", "manager"), getDepartment)
  .put(authorize("admin"), validate(departmentUpdateSchema), updateDepartment)
  .delete(authorize("admin"), deleteDepartment);

export default router;
