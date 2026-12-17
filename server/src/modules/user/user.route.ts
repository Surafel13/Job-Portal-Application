import { Router } from "express";
import type { RequestHandler } from "express";

import {
    deleteUser,
    getUserByEmail,
    getUserById,
    getUsersByRole,
    updateUser,
    updateUserStatus,
} from "./user.controller.js";

import {
    updateUserSchema,
    updateUserStatusSchema,
    userIdParamSchema,
    userQuerySchema,
} from "./user.validation.js";

import {
    validateBody,
    validateParams,
    validateQuery,
} from "../../middlewares/validation.middleware.js";

import authMiddleware from "../../middlewares/auth.middleware.js";
import authorizeRoles from "../../middlewares/role.middleware.js";
import { ApiError } from "../../utils/ApiError.js";
import asyncHandler from "../../utils/asyncHandler.js";

const router = Router();

const staff = authorizeRoles("admin", "superAdmin");
const superAdminOnly = authorizeRoles("superAdmin");

/** A user may edit their own record; otherwise only a super admin may. */
const selfOrSuperAdmin: RequestHandler = (req, _res, next) => {
    if (
        req.user &&
        (req.user.role === "superAdmin" || req.user.userId === req.params.id)
    ) {
        next();
        return;
    }
    next(new ApiError(403, "You do not have permission to modify this user."));
};

router.use(authMiddleware);

router.get(
    "/email",
    staff,
    asyncHandler(getUserByEmail)
);

router.get(
    "/role",
    staff,
    validateQuery(userQuerySchema),
    asyncHandler(getUsersByRole)
);

// Any signed-in user: employers open applicant profiles through this.
router.get(
    "/:id",
    validateParams(userIdParamSchema),
    asyncHandler(getUserById)
);

router.patch(
    "/:id",
    validateParams(userIdParamSchema),
    selfOrSuperAdmin,
    validateBody(updateUserSchema),
    asyncHandler(updateUser)
);

router.patch(
    "/status/:id",
    superAdminOnly,
    validateParams(userIdParamSchema),
    validateBody(updateUserStatusSchema),
    asyncHandler(updateUserStatus)
);

router.delete(
    "/:id",
    superAdminOnly,
    validateParams(userIdParamSchema),
    asyncHandler(deleteUser)
);

export default router;
