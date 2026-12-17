import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import authorizeRoles from "../../middlewares/role.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middlewares/validation.middleware.js";
import superAdminController from "./superAdmin.controller.js";
import {
  changeRoleSchema,
  changeUserStatusSchema,
  createAdminSchema,
  employerStatusSchema,
  exportAuditLogsQuerySchema,
  idParamSchema,
  listAuditLogsQuerySchema,
  listCategoriesQuerySchema,
  listEmployersQuerySchema,
  listUsersQuerySchema,
  overviewQuerySchema,
  updateSettingsSchema,
} from "./superAdmin.validation.js";

const router: ReturnType<typeof Router> = Router();

// Every route below is super-admin only.
router.use(authMiddleware, authorizeRoles("superAdmin"));

router.get("/overview", validateQuery(overviewQuerySchema), superAdminController.overview);

router.get("/users", validateQuery(listUsersQuerySchema), superAdminController.listUsers);
router.post("/admins", validateBody(createAdminSchema), superAdminController.createAdmin);
router.patch(
  "/users/:id/role",
  validateParams(idParamSchema),
  validateBody(changeRoleSchema),
  superAdminController.changeUserRole,
);
router.patch(
  "/users/:id/status",
  validateParams(idParamSchema),
  validateBody(changeUserStatusSchema),
  superAdminController.changeUserStatus,
);
router.delete("/users/:id", validateParams(idParamSchema), superAdminController.deleteUser);

router.get("/employers", validateQuery(listEmployersQuerySchema), superAdminController.listEmployers);
router.patch(
  "/employers/:id/status",
  validateParams(idParamSchema),
  validateBody(employerStatusSchema),
  superAdminController.setEmployerStatus,
);
router.delete("/employers/:id", validateParams(idParamSchema), superAdminController.deleteEmployer);

router.get("/categories", validateQuery(listCategoriesQuerySchema), superAdminController.listCategories);

router.get("/audit-logs", validateQuery(listAuditLogsQuerySchema), superAdminController.listAuditLogs);
router.get("/audit-logs/actions", superAdminController.auditActions);
router.get(
  "/audit-logs/export",
  validateQuery(exportAuditLogsQuerySchema),
  superAdminController.exportAuditLogs,
);

router.get("/settings", superAdminController.getSettings);
router.patch("/settings", validateBody(updateSettingsSchema), superAdminController.updateSettings);

export default router;
