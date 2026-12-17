import { Router } from "express";
import adminController from "./admin.controller.js";
import {
    validateParams,
} from "../../middlewares/validation.middleware.js";
import authMiddleware from "../../middlewares/auth.middleware.js";
import authorizeRoles from "../../middlewares/role.middleware.js";
import { audit } from "../../middlewares/audit.middleware.js";
import {
    userIdParamSchema,
    employerIdParamSchema,
    jobIdParamSchema,
} from "./admin.validation.js";

const router: Router = Router();

// Super admins inherit every admin capability.
router.use(
    authMiddleware,
    authorizeRoles("admin", "superAdmin")
);

router.get(
    "/dashboard",
    adminController.getDashboard
);

router.get(
    "/users/:userId",
    validateParams(userIdParamSchema),
    adminController.getUserById
);

router.patch(
    "/users/:userId/suspend",
    validateParams(userIdParamSchema),
    audit({ action: "user.suspend", resourceType: "user", resourceIdParam: "userId", summary: "Suspended a user account" }),
    adminController.suspendUser
);

router.patch(
    "/users/:userId/unsuspend",
    validateParams(userIdParamSchema),
    audit({ action: "user.unsuspend", resourceType: "user", resourceIdParam: "userId", summary: "Unsuspended a user account" }),
    adminController.unsuspendUser
);

router.patch(
    "/employers/:employerId/verify",
    validateParams(employerIdParamSchema),
    audit({ action: "employer.verify", resourceType: "employer", resourceIdParam: "employerId", summary: "Verified an employer" }),
    adminController.verifyEmployer
);

router.patch(
    "/employers/:employerId/reject",
    validateParams(employerIdParamSchema),
    audit({ action: "employer.reject", resourceType: "employer", resourceIdParam: "employerId", summary: "Rejected an employer" }),
    adminController.rejectEmployer
);

router.patch(
    "/employers/:employerId/suspend",
    validateParams(employerIdParamSchema),
    audit({ action: "employer.suspend", resourceType: "employer", resourceIdParam: "employerId", summary: "Suspended an employer" }),
    adminController.suspendEmployer
);

router.patch(
    "/employers/:employerId/unsuspend",
    validateParams(employerIdParamSchema),
    audit({ action: "employer.unsuspend", resourceType: "employer", resourceIdParam: "employerId", summary: "Unsuspended an employer" }),
    adminController.unsuspendEmployer
);

router.patch(
    "/jobs/:jobId/publish",
    validateParams(jobIdParamSchema),
    audit({ action: "job.publish", resourceType: "job", resourceIdParam: "jobId", summary: "Published a job listing" }),
    adminController.publishJob
);

router.patch(
    "/jobs/:jobId/reject",
    validateParams(jobIdParamSchema),
    audit({ action: "job.reject", resourceType: "job", resourceIdParam: "jobId", summary: "Rejected a job listing" }),
    adminController.rejectJob
);

router.patch(
    "/jobs/:jobId/close",
    validateParams(jobIdParamSchema),
    audit({ action: "job.close", resourceType: "job", resourceIdParam: "jobId", summary: "Closed a job listing" }),
    adminController.closeJob
);


export default router;
