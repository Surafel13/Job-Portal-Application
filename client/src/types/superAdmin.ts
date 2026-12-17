import type { Category, User, UserRole } from "./models";

export type AuditResourceType =
  | "user"
  | "employer"
  | "job"
  | "category"
  | "report"
  | "settings";

export type EmployerVerification = "pending" | "verified" | "rejected" | "suspended";

export interface SeriesPoint {
  date: string;
  value: number;
}

export interface Trend {
  current: number;
  previous: number;
}

export interface OverviewInsight {
  id: string;
  level: "info" | "warning" | "critical";
  title: string;
  detail: string;
  to: string;
}

export interface AuditLogEntry {
  _id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  resourceType: AuditResourceType;
  resourceId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface OverviewData {
  generatedAt: string;
  days: number;
  totals: {
    users: number;
    workers: number;
    employerUsers: number;
    admins: number;
    superAdmins: number;
    employers: number;
    jobs: number;
    publishedJobs: number;
    applications: number;
    openReports: number;
  };
  trends: { users: Trend; jobs: Trend; applications: Trend };
  series: {
    users: SeriesPoint[];
    jobs: SeriesPoint[];
    applications: SeriesPoint[];
  };
  breakdowns: {
    usersByRole: Record<string, number>;
    usersByStatus: Record<string, number>;
    employersByVerification: Record<string, number>;
    jobsByStatus: Record<string, number>;
    applicationsByStatus: Record<string, number>;
    reportsByStatus: Record<string, number>;
    topCategories: { name: string; count: number }[];
  };
  insights: OverviewInsight[];
  recentActivity: AuditLogEntry[];
}

export interface UsersPayload {
  users: User[];
  counts: Partial<Record<UserRole, number>>;
}

export interface EmployerRow {
  _id: string;
  name: string;
  website?: string;
  industry?: string;
  headquarters?: string;
  size?: string;
  verificationStatus: EmployerVerification;
  createdAt?: string;
  jobCount: number;
  publishedJobs: number;
  recruiterUsers: { _id: string; fullName: string; email: string; status: string }[];
}

export interface EmployersPayload {
  employers: EmployerRow[];
  counts: Partial<Record<EmployerVerification, number>>;
}

export interface CategoryRow extends Category {
  createdAt?: string;
  jobCount: number;
  workerCount: number;
}

export interface CategoriesPayload {
  categories: CategoryRow[];
  counts: Record<string, number>;
}

export interface SystemSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  workerRegistrationOpen: boolean;
  employerRegistrationOpen: boolean;
  aiFeaturesEnabled: boolean;
}

export interface AdminSystemSettings extends SystemSettings {
  updatedAt: string | null;
  updatedByName: string | null;
}
