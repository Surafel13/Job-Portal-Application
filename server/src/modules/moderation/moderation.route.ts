import { Router } from "express";
import auth from "../../middlewares/auth.middleware.js";
import authorizeRoles from "../../middlewares/role.middleware.js";
import { validateBody, validateParams, validateQuery } from "../../middlewares/validation.middleware.js";
import c from "./moderation.controller.js";
import { listSchema, idSchema, decisionSchema } from "./moderation.validation.js";

const router = Router();
router.use(auth);
router.get("/mine", authorizeRoles("employer"), c.mine);
router.use(authorizeRoles("admin", "superAdmin"));
router.get("/", validateQuery(listSchema), c.list);
router.get("/:id", validateParams(idSchema), c.detail);
router.patch("/:id/decision", validateParams(idSchema), validateBody(decisionSchema), c.decide);
router.post("/:id/reanalyze", validateParams(idSchema), c.reanalyze);
export default router;
