import { Router } from "express";
import authMiddleware from "../../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../../middlewares/role.middleware.js";
import {
  supportChatBurstRateLimitMiddleware,
  supportChatHourlyRateLimitMiddleware,
} from "../../../middlewares/rateLimit.middleware.js";
import {
  validateBody,
  validateParams,
} from "../../../middlewares/validation.middleware.js";
import supportChatController from "./supportChat.controller.js";
import {
  supportChatMessageSchema,
  supportConversationIdParamSchema,
} from "./supportChat.validation.js";

const router: ReturnType<typeof Router> = Router();

router.use(authMiddleware, authorizeRoles("worker", "employer"));

const chatLimits = [
  supportChatBurstRateLimitMiddleware,
  supportChatHourlyRateLimitMiddleware,
];

router.get("/suggestions", supportChatController.suggestions);
router.get("/conversations", supportChatController.list);

router.get(
  "/conversations/:id",
  validateParams(supportConversationIdParamSchema),
  supportChatController.get,
);
router.patch(
  "/conversations/:id/clear",
  validateParams(supportConversationIdParamSchema),
  supportChatController.clear,
);
router.delete(
  "/conversations/:id",
  validateParams(supportConversationIdParamSchema),
  supportChatController.remove,
);

router.post(
  "/chat",
  ...chatLimits,
  validateBody(supportChatMessageSchema),
  supportChatController.send,
);
router.post(
  "/chat/stream",
  ...chatLimits,
  validateBody(supportChatMessageSchema),
  supportChatController.stream,
);

export default router;
