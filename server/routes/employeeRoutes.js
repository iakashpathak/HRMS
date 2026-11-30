import { Router } from "express";
import { createEmployee, deleteEmployee, getEmployee, getMyProfile, listEmployees, updateEmployee } from "../controllers/employeeController.js";
import { authorize, protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { employeeCreateSchema, employeeQuerySchema, employeeUpdateSchema, idParamSchema } from "../validators/schemas.js";

const router = Router();
router.use(protect);

// /api/employees/me — must come before /:id
router.get("/me", getMyProfile);

router.route("/").get(validate(employeeQuerySchema, "query"), listEmployees).post(authorize("admin"), validate(employeeCreateSchema), createEmployee);
router
  .route("/:id")
  .all(validate(idParamSchema, "params"))
  .get(getEmployee)
  .put(validate(employeeUpdateSchema), updateEmployee)
  .delete(authorize("admin"), deleteEmployee);

export default router;
