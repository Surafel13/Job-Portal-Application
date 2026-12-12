import { z } from "zod";

export const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(["analyzing", "pending_review", "analysis_failed", "approved", "rejected", "changes_requested"]).optional(),
  riskLevel: z.enum(["low", "medium", "high"]).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["-createdAt", "createdAt", "-ai.riskScore", "ai.riskScore"]).default("-createdAt"),
});
export const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
export const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected", "changes_requested"]),
  reason: z.string().trim().max(2000).default(""),
}).strict().refine((d) => d.decision === "approved" || d.reason.length >= 10, { message: "Give a reason of at least 10 characters.", path: ["reason"] });
export const aiSchema = z.object({
  riskScore: z.number().int().min(0).max(100),
  recommendedAction: z.enum(["approve", "request_changes", "reject"]),
  explanation: z.string().min(1).max(2000),
  issues: z.array(z.object({
    category: z.enum(["fraud", "misleading", "salary", "inappropriate", "discrimination", "missing_information", "duplicate"]),
    detail: z.string().max(500),
  })).max(20),
});
