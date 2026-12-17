import { Router } from "express";
import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/sendResponse.js";
import { getSettings } from "./systemSetting.service.js";

const router: ReturnType<typeof Router> = Router();

// Public on purpose: the client needs maintenance state and registration flags
// before anyone is signed in. Contains no secrets.
router.get(
  "/public",
  asyncHandler(async (_req, res): Promise<void> => {
    sendResponse(res, 200, "Settings retrieved successfully.", await getSettings());
  }),
);

export default router;
