import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID.");
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};
const sortOrder = z.enum(["asc", "desc"]).default("desc");

const userRole = z.enum(["worker", "employer", "admin", "superAdmin"]);
const userStatus = z.enum(["active", "suspended", "deactivated"]);
const verification = z.enum(["pending", "verified", "rejected", "suspended"]);
const resourceType = z.enum(["user", "employer", "job", "category", "report", "settings"]);

export const idParamSchema = z.object({ id: objectId }).strict();

export const overviewQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .int()
      .default(30)
      .refine((v) => [7, 30, 90].includes(v), "days must be 7, 30 or 90"),
  })
  .strict();

export const listUsersQuerySchema = z
  .object({
    role: userRole.optional(),
    status: userStatus.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z
      .enum(["fullName", "email", "status", "createdAt", "lastLogin"])
      .default("createdAt"),
    sortOrder,
    ...paging,
  })
  .strict();

export const createAdminSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.email("Invalid email address.").trim().toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128)
      .regex(/[A-Za-z]/, "Password must contain a letter.")
      .regex(/\d/, "Password must contain a number."),
    phone: z.string().trim().max(20).optional(),
    role: z.enum(["admin", "superAdmin"]),
  })
  .strict();

export const changeRoleSchema = z
  .object({ role: z.enum(["admin", "superAdmin"]) })
  .strict();

export const changeUserStatusSchema = z.object({ status: userStatus }).strict();

export const listEmployersQuerySchema = z
  .object({
    status: verification.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(["name", "createdAt", "verificationStatus"]).default("createdAt"),
    sortOrder,
    ...paging,
  })
  .strict();

export const employerStatusSchema = z
  .object({
    status: verification,
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const listCategoriesQuerySchema = z
  .object({
    isActive: z.enum(["true", "false"]).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(["name", "createdAt", "jobCount"]).default("name"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
    ...paging,
  })
  .strict();

const auditFilters = {
  search: z.string().trim().min(1).max(100).optional(),
  action: z.string().trim().min(1).max(100).optional(),
  resourceType: resourceType.optional(),
  actorId: objectId.optional(),
  from: isoDay.optional(),
  to: isoDay.optional(),
};

export const listAuditLogsQuerySchema = z
  .object({ ...auditFilters, ...paging })
  .strict();

export const exportAuditLogsQuerySchema = z.object(auditFilters).strict();

export const updateSettingsSchema = z
  .object({
    platformName: z.string().trim().min(2).max(60),
    supportEmail: z.union([z.email().trim().toLowerCase(), z.literal("")]),
    maintenanceMode: z.boolean(),
    maintenanceMessage: z.string().trim().min(5).max(300),
    workerRegistrationOpen: z.boolean(),
    employerRegistrationOpen: z.boolean(),
    aiFeaturesEnabled: z.boolean(),
  })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "At least one setting is required.");

export type OverviewQuery = z.infer<typeof overviewQuerySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type ListEmployersQuery = z.infer<typeof listEmployersQuerySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
export type ExportAuditLogsQuery = z.infer<typeof exportAuditLogsQuerySchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
