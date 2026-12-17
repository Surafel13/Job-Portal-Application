import type { Request, RequestHandler } from "express";
import { recordAudit } from "../modules/auditLog/auditLog.service.js";
import type { AuditResourceType } from "../modules/auditLog/auditLog.interface.js";

interface AuditOptions {
  action: string;
  resourceType: AuditResourceType;
  summary: string;
  /** Name of the route param holding the affected resource id. */
  resourceIdParam?: string;
  metadata?: (req: Request) => Record<string, unknown> | undefined;
}

/**
 * Records an audit entry once the response finishes successfully (status < 400).
 * Mount it after authMiddleware so the actor is known.
 */
export const audit =
  (options: AuditOptions): RequestHandler =>
  (req, res, next) => {
    res.on("finish", () => {
      if (res.statusCode >= 400 || !req.user) return;

      const raw = options.resourceIdParam
        ? req.params[options.resourceIdParam]
        : undefined;

      void recordAudit({
        actor: req.user,
        action: options.action,
        resourceType: options.resourceType,
        resourceId: typeof raw === "string" ? raw : undefined,
        summary: options.summary,
        metadata: options.metadata?.(req),
        ip: req.ip,
      });
    });
    next();
  };

export default audit;
