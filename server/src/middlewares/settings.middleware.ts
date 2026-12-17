import type { RequestHandler } from "express";
import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken } from "../utils/token.js";
import { getSettings } from "../modules/systemSetting/systemSetting.service.js";

const ALWAYS_ALLOWED = [
  /^\/api\/v1\/health\/?$/,
  /^\/api\/v1\/settings\/public\/?$/,
  /^\/api\/v1\/auth\/(login|refresh|logout|me)\/?$/,
];

/** While maintenance mode is on, only super admins may use the API. */
export const maintenanceMiddleware: RequestHandler = async (req, _res, next) => {
  try {
    const settings = await getSettings();
    if (!settings.maintenanceMode) return next();
    if (ALWAYS_ALLOWED.some((pattern) => pattern.test(req.path))) return next();

    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      try {
        const payload = verifyAccessToken(header.slice(7).trim());
        if (payload.role === "superAdmin") return next();
      } catch {
        /* fall through to the maintenance response */
      }
    }

    next(new ApiError(503, settings.maintenanceMessage));
  } catch (error) {
    next(error);
  }
};

export const requireAiEnabled: RequestHandler = async (_req, _res, next) => {
  try {
    const settings = await getSettings();
    if (!settings.aiFeaturesEnabled) {
      next(new ApiError(503, "AI features are temporarily disabled by an administrator."));
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
};
