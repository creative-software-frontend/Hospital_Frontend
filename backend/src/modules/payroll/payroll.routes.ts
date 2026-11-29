import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import { requirePermission } from "../../middleware/permission.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as ctrl from "./payroll.controller";
import {
  generatePayrollSchema,
  listPayrollQuerySchema,
  payrollIdParamSchema,
  updatePayrollSchema,
} from "./payroll.validation";

const router = Router();
router.use(requireAuth);

router.post(
  "/generate",
  validate({ body: generatePayrollSchema }),
  requirePermission("employee", "create"),
  ctrl.generatePayroll,
);
router.get(
  "/",
  validate({ query: listPayrollQuerySchema }),
  requirePermission("employee", "read"),
  ctrl.listPayrollRecords,
);
router.get(
  "/:id",
  validate({ params: payrollIdParamSchema }),
  requirePermission("employee", "read"),
  ctrl.getPayrollRecord,
);
router.patch(
  "/:id",
  validate({ params: payrollIdParamSchema, body: updatePayrollSchema }),
  requirePermission("employee", "update"),
  ctrl.updatePayrollRecord,
);
router.delete(
  "/:id",
  validate({ params: payrollIdParamSchema }),
  requirePermission("employee", "update"),
  ctrl.deletePayrollRecord,
);

export default router;
