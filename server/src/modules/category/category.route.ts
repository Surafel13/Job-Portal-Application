import { Router } from "express";
import { categoryController } from "./category.controller.js";
import {
    categoryIdParamSchema,
    createCategorySchema,
    updateCategorySchema,
} from "./category.validation.js";
import {
    validateBody,
    validateParams,
} from "../../middlewares/validation.middleware.js";
import authMiddleware from "../../middlewares/auth.middleware.js";
import authorizeRoles from "../../middlewares/role.middleware.js";
import { audit } from "../../middlewares/audit.middleware.js";

const router = Router();

// Reads stay public (job and profile forms need them); writes are super-admin only.
router.post(
    "/",
    authMiddleware,
    authorizeRoles("superAdmin"),
    validateBody(createCategorySchema),
    audit({
        action: "category.create",
        resourceType: "category",
        summary: "Created a category",
        metadata: (req) => ({ name: req.body?.name, slug: req.body?.slug }),
    }),
    categoryController.create
);

router.get(
    "/",
    categoryController.getAll
);

router.get(
    "/name",
    categoryController.getByName
);

router.get(
    "/slug/:slug",
    categoryController.getBySlug
);

router.get(
    "/:id",
    validateParams(categoryIdParamSchema),
    categoryController.getById
);

router.patch(
    "/:id",
    authMiddleware,
    authorizeRoles("superAdmin"),
    validateParams(categoryIdParamSchema),
    validateBody(updateCategorySchema),
    audit({
        action: "category.update",
        resourceType: "category",
        resourceIdParam: "id",
        summary: "Updated a category",
        metadata: (req) => ({ changes: req.body }),
    }),
    categoryController.update
);

router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles("superAdmin"),
    validateParams(categoryIdParamSchema),
    audit({ action: "category.delete", resourceType: "category", resourceIdParam: "id", summary: "Deleted a category" }),
    categoryController.delete
);

export default router;
