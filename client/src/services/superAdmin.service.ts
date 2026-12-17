import api, { request } from "../lib/api";
import type { PaginationMeta } from "../types/api";
import type { Category } from "../types/models";
import type { User, UserStatus } from "../types/models";
import type {
  AdminSystemSettings,
  AuditLogEntry,
  CategoriesPayload,
  EmployerVerification,
  EmployersPayload,
  OverviewData,
  SystemSettings,
  UsersPayload,
} from "../types/superAdmin";

type Params = Record<string, string | number | undefined>;

const clean = (params: Params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

const withMeta = <T>(res: { data: T; meta?: Record<string, unknown> }) => ({
  data: res.data,
  meta: (res.meta ?? {}) as unknown as PaginationMeta,
});

/** Every key starts with "super-admin" so one invalidation refreshes all pages. */
export const superAdminKeys = {
  all: ["super-admin"] as const,
  overview: (days: number) => ["super-admin", "overview", days] as const,
  users: (params: Params) => ["super-admin", "users", params] as const,
  employers: (params: Params) => ["super-admin", "employers", params] as const,
  categories: (params: Params) => ["super-admin", "categories", params] as const,
  audit: (params: Params) => ["super-admin", "audit", params] as const,
  auditActions: ["super-admin", "audit-actions"] as const,
  settings: ["super-admin", "settings"] as const,
};

export const superAdminService = {
  overview: (days: number) =>
    request<OverviewData>("get", "/super-admin/overview", { params: { days } }),

  /* users */
  users: (params: Params) =>
    request<UsersPayload>("get", "/super-admin/users", { params: clean(params) }).then(withMeta),
  createAdmin: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: "admin" | "superAdmin";
    phone?: string;
  }) => request<User>("post", "/super-admin/admins", { data: payload }),
  setUserRole: (id: string, role: "admin" | "superAdmin") =>
    request<User>("patch", `/super-admin/users/${id}/role`, { data: { role } }),
  setUserStatus: (id: string, status: UserStatus) =>
    request<User>("patch", `/super-admin/users/${id}/status`, { data: { status } }),
  deleteUser: (id: string) => request<undefined>("delete", `/super-admin/users/${id}`),

  /* employers */
  employers: (params: Params) =>
    request<EmployersPayload>("get", "/super-admin/employers", { params: clean(params) }).then(withMeta),
  setEmployerStatus: (id: string, status: EmployerVerification, reason?: string) =>
    request<unknown>("patch", `/super-admin/employers/${id}/status`, {
      data: { status, ...(reason ? { reason } : {}) },
    }),
  deleteEmployer: (id: string) => request<undefined>("delete", `/super-admin/employers/${id}`),

  /* categories (writes use the shared /categories endpoints, now super-admin only) */
  categories: (params: Params) =>
    request<CategoriesPayload>("get", "/super-admin/categories", { params: clean(params) }).then(withMeta),
  createCategory: (payload: {
    name: string;
    slug: string;
    description?: string;
    isActive: boolean;
  }) => request<Category>("post", "/categories", { data: payload }),
  updateCategory: (
    id: string,
    payload: Partial<{ name: string; slug: string; description: string; isActive: boolean }>,
  ) => request<Category>("patch", `/categories/${id}`, { data: payload }),
  deleteCategory: (id: string) => request<undefined>("delete", `/categories/${id}`),

  /* audit logs */
  auditLogs: (params: Params) =>
    request<AuditLogEntry[]>("get", "/super-admin/audit-logs", { params: clean(params) }).then(withMeta),
  auditActions: () => request<string[]>("get", "/super-admin/audit-logs/actions"),
  exportAuditLogs: async (params: Params) => {
    const response = await api.get<Blob>("/super-admin/audit-logs/export", {
      params: clean(params),
      responseType: "blob",
    });
    return response.data;
  },

  /* settings */
  settings: () => request<AdminSystemSettings>("get", "/super-admin/settings"),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<AdminSystemSettings>("patch", "/super-admin/settings", { data: payload }),
};
