import { Types } from "mongoose";
import type { Model, PipelineStage } from "mongoose";
import { ApiError } from "../../utils/ApiError.js";
import { escapeRegex } from "../../utils/regex.js";
import { getPagination } from "../../utils/pagination.js";
import { hashPassword } from "../../utils/password.js";
import { invalidateJobCache } from "../../utils/cache.js";
import UserModel from "../user/user.model.js";
import UserRepository from "../user/user.repository.js";
import type { IUser, UserRole, UserStatus } from "../user/user.interface.js";
import EmployerModel from "../employer/employer.model.js";
import type { EmployerVerificationStatus } from "../employer/employer.interface.js";
import JobModel from "../job/job.model.js";
import ApplicationModel from "../application/application.model.js";
import ReportModel from "../report/report.model.js";
import WorkerModel from "../worker/worker.model.js";
import { SavedJob } from "../savedJob/savedJob.model.js";
import NotificationModel from "../notification/notification.model.js";
import SupportConversationModel from "../ai/supportChat/supportChat.model.js";
import { Category } from "../category/category.model.js";
import adminRepository from "../admin/admin.repository.js";
import AuditLogModel from "../auditLog/auditLog.model.js";
import { findAuditLogs, recordAudit } from "../auditLog/auditLog.service.js";
import {
  getSettings,
  getSettingsForAdmin,
  updateSettings,
} from "../systemSetting/systemSetting.service.js";
import type { PublicSettings } from "../systemSetting/systemSetting.interface.js";
import type {
  CreateAdminInput,
  ExportAuditLogsQuery,
  ListAuditLogsQuery,
  ListCategoriesQuery,
  ListEmployersQuery,
  ListUsersQuery,
  UpdateSettingsInput,
} from "./superAdmin.validation.js";

export interface Actor {
  userId: string;
  role: UserRole;
}

type CountRow = { _id: string; count: number };
type SeriesPoint = { date: string; value: number };
type Insight = {
  id: string;
  level: "info" | "warning" | "critical";
  title: string;
  detail: string;
  to: string;
};

const DAY = 86_400_000;

const startOfUtcDay = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const toMap = (rows: CountRow[]): Record<string, number> =>
  Object.fromEntries(rows.map((row) => [String(row._id), row.count]));

const total = (map: Record<string, number>) =>
  Object.values(map).reduce((sum, n) => sum + n, 0);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const groupCount = (
  model: Model<any>,
  field: string,
  match: Record<string, unknown> = {},
) =>
  model
    .aggregate<CountRow>([
      { $match: match },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    ])
    .exec();

const dailySeries = async (
  model: Model<any>,
  since: Date,
  days: number,
): Promise<SeriesPoint[]> => {
  const rows = await model
    .aggregate<CountRow>([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ])
    .exec();
  const byDay = new Map(rows.map((row) => [row._id, row.count]));

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(since.getTime() + index * DAY).toISOString().slice(0, 10);
    return { date, value: byDay.get(date) ?? 0 };
  });
};

const sortStage = (sortBy: string, order: "asc" | "desc"): Record<string, 1 | -1> => {
  const dir: 1 | -1 = order === "asc" ? 1 : -1;
  return { [sortBy]: dir, _id: -1 };
};

const csvCell = (value: unknown): string => {
  let text = value === null || value === undefined ? "" : String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export class SuperAdminService {
  private readonly userRepository = new UserRepository();

  /* ------------------------------- overview ------------------------------- */

  async getOverview(days: number) {
    const today = startOfUtcDay(new Date());
    const since = new Date(today.getTime() - (days - 1) * DAY);
    const previousSince = new Date(since.getTime() - days * DAY);

    const trend = async (model: Model<any>) => ({
      current: await model.countDocuments({ createdAt: { $gte: since } }).exec(),
      previous: await model
        .countDocuments({ createdAt: { $gte: previousSince, $lt: since } })
        .exec(),
    });

    const [
      usersByRole,
      usersByStatus,
      employersByVerification,
      jobsByStatus,
      applicationsByStatus,
      reportsByStatus,
      categoriesByActive,
      userSeries,
      jobSeries,
      applicationSeries,
      userTrend,
      jobTrend,
      applicationTrend,
      topCategories,
      recentActivity,
      settings,
    ] = await Promise.all([
      groupCount(UserModel, "role"),
      groupCount(UserModel, "status"),
      groupCount(EmployerModel, "verificationStatus"),
      groupCount(JobModel, "status"),
      groupCount(ApplicationModel, "status"),
      groupCount(ReportModel, "status"),
      groupCount(Category, "isActive"),
      dailySeries(UserModel, since, days),
      dailySeries(JobModel, since, days),
      dailySeries(ApplicationModel, since, days),
      trend(UserModel),
      trend(JobModel),
      trend(ApplicationModel),
      JobModel.aggregate<{ name: string; count: number }>([
        { $match: { status: "published" } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
        {
          $lookup: {
            from: Category.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "category",
          },
        },
        {
          $project: {
            _id: 0,
            count: 1,
            name: { $ifNull: [{ $arrayElemAt: ["$category.name", 0] }, "Unknown"] },
          },
        },
      ]).exec(),
      AuditLogModel.find().sort({ createdAt: -1 }).limit(8).lean().exec(),
      getSettings(true),
    ]);

    const roles = toMap(usersByRole);
    const userStatuses = toMap(usersByStatus);
    const employers = toMap(employersByVerification);
    const jobs = toMap(jobsByStatus);
    const applications = toMap(applicationsByStatus);
    const reports = toMap(reportsByStatus);
    const categories = toMap(categoriesByActive);

    const openReports = (reports.pending ?? 0) + (reports.reviewing ?? 0);
    const insights: Insight[] = [];

    if (settings.maintenanceMode) {
      insights.push({
        id: "maintenance",
        level: "critical",
        title: "Maintenance mode is on",
        detail: "Only super admins can use the platform right now.",
        to: "/super-admin/settings",
      });
    }
    if ((employers.pending ?? 0) > 0) {
      insights.push({
        id: "employers-pending",
        level: "warning",
        title: `${plural(employers.pending, "employer")} awaiting verification`,
        detail: "Unverified employers cannot post or publish jobs.",
        to: "/super-admin/employers?status=pending",
      });
    }
    if (openReports > 0) {
      insights.push({
        id: "reports-open",
        level: "warning",
        title: `${plural(openReports, "report")} need review`,
        detail: "Open reports are waiting for a moderator decision.",
        to: "/super-admin/reports",
      });
    }
    if ((jobs.pending ?? 0) > 0) {
      insights.push({
        id: "jobs-pending",
        level: "info",
        title: `${plural(jobs.pending, "job")} pending review`,
        detail: "Review these listings in Job Moderation.",
        to: "/super-admin/jobs",
      });
    }
    if ((userStatuses.suspended ?? 0) > 0) {
      insights.push({
        id: "users-suspended",
        level: "info",
        title: `${plural(userStatuses.suspended, "account")} suspended`,
        detail: "Check whether any suspensions should be lifted.",
        to: "/super-admin/users?status=suspended",
      });
    }
    if ((categories.false ?? 0) > 0) {
      insights.push({
        id: "categories-inactive",
        level: "info",
        title: `${plural(categories.false, "category")} inactive`,
        detail: "Inactive categories are hidden from job and profile forms.",
        to: "/super-admin/categories?isActive=false",
      });
    }
    if (insights.length === 0) {
      insights.push({
        id: "all-clear",
        level: "info",
        title: "Nothing needs attention",
        detail: "No pending verifications, open reports or flagged accounts.",
        to: "/super-admin/audit-logs",
      });
    }

    return {
      generatedAt: new Date().toISOString(),
      days,
      totals: {
        users: total(roles),
        workers: roles.worker ?? 0,
        employerUsers: roles.employer ?? 0,
        admins: roles.admin ?? 0,
        superAdmins: roles.superAdmin ?? 0,
        employers: total(employers),
        jobs: total(jobs),
        publishedJobs: jobs.published ?? 0,
        applications: total(applications),
        openReports,
      },
      trends: { users: userTrend, jobs: jobTrend, applications: applicationTrend },
      series: { users: userSeries, jobs: jobSeries, applications: applicationSeries },
      breakdowns: {
        usersByRole: roles,
        usersByStatus: userStatuses,
        employersByVerification: employers,
        jobsByStatus: jobs,
        applicationsByStatus: applications,
        reportsByStatus: reports,
        topCategories,
      },
      insights,
      recentActivity,
    };
  }

  /* --------------------------------- users -------------------------------- */

  async listUsers(query: ListUsersQuery) {
    const { role, status, search, sortBy, sortOrder, page, limit } = query;

    const filter: Record<string, unknown> = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ fullName: rx }, { email: rx }];
    }

    const [count, users, roleRows] = await Promise.all([
      UserModel.countDocuments(filter).exec(),
      UserModel.find(filter)
        .sort(sortStage(sortBy, sortOrder))
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      groupCount(UserModel, "role"),
    ]);

    return {
      users,
      counts: toMap(roleRows),
      meta: getPagination({ page, limit }, count),
    };
  }

  private async getTargetUser(
    actor: Actor,
    id: string,
    options: { allowSuperAdmin?: boolean } = {},
  ): Promise<IUser> {
    if (id === actor.userId) {
      throw new ApiError(403, "You cannot modify your own account from this page.");
    }

    const user = await UserModel.findById(id).lean<IUser>().exec();
    if (!user) throw new ApiError(404, "User not found.");

    if (!options.allowSuperAdmin && user.role === "superAdmin") {
      throw new ApiError(
        403,
        "Super admin accounts are protected. Change the role to admin first.",
      );
    }
    return user;
  }

  async createAdmin(actor: Actor, input: CreateAdminInput, ip?: string) {
    if (await this.userRepository.existsByEmail(input.email)) {
      throw new ApiError(409, "User with this email already exists.");
    }

    const created = await this.userRepository.create({
      fullName: input.fullName,
      email: input.email,
      password: await hashPassword(input.password),
      role: input.role,
      status: "active",
      ...(input.phone ? { phone: input.phone } : {}),
    });

    await recordAudit({
      actor,
      action: "user.create",
      resourceType: "user",
      resourceId: String(created._id),
      summary: `Created ${input.role} account for ${created.fullName} (${created.email})`,
      metadata: { role: input.role, email: created.email },
      ip,
    });

    const { password: _password, ...safe } = created;
    return safe;
  }

  async changeUserRole(actor: Actor, id: string, role: "admin" | "superAdmin", ip?: string) {
    const target = await this.getTargetUser(actor, id, { allowSuperAdmin: true });

    if (target.role !== "admin" && target.role !== "superAdmin") {
      throw new ApiError(
        400,
        "Only admin accounts can change role. Create a dedicated admin account instead.",
      );
    }
    if (target.role === role) {
      throw new ApiError(400, `User is already ${role === "admin" ? "an admin" : "a super admin"}.`);
    }
    if (target.role === "superAdmin") {
      const superAdmins = await UserModel.countDocuments({ role: "superAdmin" }).exec();
      if (superAdmins <= 1) {
        throw new ApiError(409, "The last super admin cannot be demoted.");
      }
    }

    const updated = await UserModel.findByIdAndUpdate(
      id,
      { $set: { role } },
      { new: true, runValidators: true },
    )
      .lean()
      .exec();

    await recordAudit({
      actor,
      action: "user.role_change",
      resourceType: "user",
      resourceId: id,
      summary: `Changed ${target.fullName} from ${target.role} to ${role}`,
      metadata: { from: target.role, to: role },
      ip,
    });
    return updated;
  }

  async changeUserStatus(actor: Actor, id: string, status: UserStatus, ip?: string) {
    const target = await this.getTargetUser(actor, id);
    if (target.status === status) {
      throw new ApiError(400, `User is already ${status}.`);
    }

    const updated = await UserModel.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true },
    )
      .lean()
      .exec();

    await recordAudit({
      actor,
      action: "user.status_change",
      resourceType: "user",
      resourceId: id,
      summary: `Set ${target.fullName} (${target.email}) to ${status}`,
      metadata: { from: target.status, to: status },
      ip,
    });
    return updated;
  }

  async deleteUser(actor: Actor, id: string, ip?: string) {
    const target = await this.getTargetUser(actor, id);
    const oid = new Types.ObjectId(id);

    await Promise.all([
      WorkerModel.deleteOne({ userId: oid }).exec(),
      SavedJob.deleteMany({ userId: oid }).exec(),
      NotificationModel.deleteMany({ userId: oid }).exec(),
      SupportConversationModel.deleteMany({ userId: oid }).exec(),
      EmployerModel.updateMany({ recruiters: oid }, { $pull: { recruiters: oid } }).exec(),
    ]);
    await UserModel.deleteOne({ _id: oid }).exec();

    await recordAudit({
      actor,
      action: "user.delete",
      resourceType: "user",
      resourceId: id,
      summary: `Deleted ${target.role} account ${target.fullName} (${target.email})`,
      metadata: { role: target.role, email: target.email },
      ip,
    });
  }

  /* ------------------------------- employers ------------------------------ */

  async listEmployers(query: ListEmployersQuery) {
    const { status, search, sortBy, sortOrder, page, limit } = query;

    const match: Record<string, unknown> = {};
    if (status) match.verificationStatus = status;
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      match.$or = [{ name: rx }, { industry: rx }, { headquarters: rx }];
    }

    const pipeline: PipelineStage[] = [
      { $match: match },
      { $sort: sortStage(sortBy, sortOrder) },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $lookup: {
                from: JobModel.collection.name,
                let: { employerId: "$_id" },
                pipeline: [
                  { $match: { $expr: { $eq: ["$companyId", "$$employerId"] } } },
                  { $group: { _id: "$status", count: { $sum: 1 } } },
                ],
                as: "jobStats",
              },
            },
            {
              $lookup: {
                from: UserModel.collection.name,
                localField: "recruiters",
                foreignField: "_id",
                pipeline: [{ $project: { fullName: 1, email: 1, status: 1 } }],
                as: "recruiterUsers",
              },
            },
            {
              $addFields: {
                jobCount: { $sum: "$jobStats.count" },
                publishedJobs: {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$jobStats",
                          cond: { $eq: ["$$this._id", "published"] },
                        },
                      },
                      in: "$$this.count",
                    },
                  },
                },
              },
            },
            { $project: { jobStats: 0, recruiters: 0 } },
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const [[result], statusRows] = await Promise.all([
      EmployerModel.aggregate<{
        items: Record<string, unknown>[];
        total: { count: number }[];
      }>(pipeline).exec(),
      groupCount(EmployerModel, "verificationStatus"),
    ]);

    return {
      employers: result?.items ?? [],
      counts: toMap(statusRows),
      meta: getPagination({ page, limit }, result?.total?.[0]?.count ?? 0),
    };
  }

  async setEmployerStatus(
    actor: Actor,
    id: string,
    status: EmployerVerificationStatus,
    reason?: string,
    ip?: string,
  ) {
    const oid = new Types.ObjectId(id);
    const employer = await adminRepository.findEmployerById(oid);
    if (!employer) throw new ApiError(404, "Employer not found.");
    if (employer.verificationStatus === status) {
      throw new ApiError(400, `Employer is already ${status}.`);
    }

    const updated = await adminRepository.updateEmployerVerification(oid, status);
    if (!updated) throw new ApiError(404, "Employer not found.");

    await recordAudit({
      actor,
      action: "employer.status_change",
      resourceType: "employer",
      resourceId: id,
      summary: `Set employer "${employer.name}" to ${status}`,
      metadata: { from: employer.verificationStatus, to: status, ...(reason ? { reason } : {}) },
      ip,
    });
    return updated;
  }

  async deleteEmployer(actor: Actor, id: string, ip?: string) {
    const oid = new Types.ObjectId(id);
    const employer = await adminRepository.findEmployerById(oid);
    if (!employer) throw new ApiError(404, "Employer not found.");

    // Close open listings so nothing stays published under a deleted employer.
    const closed = await JobModel.updateMany(
      { companyId: oid, status: { $nin: ["closed", "expired", "rejected"] } },
      { $set: { status: "closed" } },
    ).exec();
    await EmployerModel.deleteOne({ _id: oid }).exec();
    await invalidateJobCache();

    await recordAudit({
      actor,
      action: "employer.delete",
      resourceType: "employer",
      resourceId: id,
      summary: `Deleted employer "${employer.name}" and closed ${plural(closed.modifiedCount, "job")}`,
      metadata: { name: employer.name, jobsClosed: closed.modifiedCount },
      ip,
    });
  }

  /* ------------------------------- categories ----------------------------- */

  async listCategories(query: ListCategoriesQuery) {
    const { isActive, search, sortBy, sortOrder, page, limit } = query;

    const match: Record<string, unknown> = {};
    if (isActive) match.isActive = isActive === "true";
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      match.$or = [{ name: rx }, { slug: rx }];
    }

    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $lookup: {
          from: JobModel.collection.name,
          let: { categoryId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$categoryId", "$$categoryId"] } } },
            { $count: "n" },
          ],
          as: "jobStats",
        },
      },
      {
        $lookup: {
          from: WorkerModel.collection.name,
          let: { categoryId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $in: ["$$categoryId", { $ifNull: ["$categoryIds", []] }] },
              },
            },
            { $count: "n" },
          ],
          as: "workerStats",
        },
      },
      {
        $addFields: {
          jobCount: { $ifNull: [{ $arrayElemAt: ["$jobStats.n", 0] }, 0] },
          workerCount: { $ifNull: [{ $arrayElemAt: ["$workerStats.n", 0] }, 0] },
        },
      },
      { $project: { jobStats: 0, workerStats: 0 } },
      { $sort: sortStage(sortBy, sortOrder) },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ];

    const [[result], activeRows] = await Promise.all([
      Category.aggregate<{
        items: Record<string, unknown>[];
        total: { count: number }[];
      }>(pipeline).exec(),
      groupCount(Category, "isActive"),
    ]);

    return {
      categories: result?.items ?? [],
      counts: toMap(activeRows),
      meta: getPagination({ page, limit }, result?.total?.[0]?.count ?? 0),
    };
  }

  /* ------------------------------- audit logs ----------------------------- */

  async listAuditLogs(query: ListAuditLogsQuery) {
    const { page, limit, ...filters } = query;
    const { items, total: count } = await findAuditLogs(filters, {
      skip: (page - 1) * limit,
      limit,
    });
    return { logs: items, meta: getPagination({ page, limit }, count) };
  }

  async exportAuditLogsCsv(query: ExportAuditLogsQuery): Promise<string> {
    const { items } = await findAuditLogs(query, { skip: 0, limit: 5000 });
    const header = ["Time (UTC)", "Actor", "Role", "Action", "Resource", "Resource ID", "Summary", "IP"];
    const rows = items.map((log) =>
      [
        log.createdAt?.toISOString(),
        log.actorName,
        log.actorRole,
        log.action,
        log.resourceType,
        log.resourceId?.toString(),
        log.summary,
        log.ip,
      ]
        .map(csvCell)
        .join(","),
    );
    return [header.join(","), ...rows].join("\r\n");
  }

  /* -------------------------------- settings ------------------------------ */

  getSettings() {
    return getSettingsForAdmin();
  }

  async updateSettings(actor: Actor, patch: UpdateSettingsInput, ip?: string) {
    const before = await getSettings(true);
    const changes: Record<string, { from: unknown; to: unknown }> = {};

    for (const [key, value] of Object.entries(patch)) {
      const current = before[key as keyof PublicSettings];
      if (current !== value) changes[key] = { from: current, to: value };
    }

    if (Object.keys(changes).length > 0) {
      await updateSettings(patch, actor.userId);
      await recordAudit({
        actor,
        action: "settings.update",
        resourceType: "settings",
        summary: `Updated system settings: ${Object.keys(changes).join(", ")}`,
        metadata: { changes },
        ip,
      });
    }
    return getSettingsForAdmin();
  }
}

export const superAdminService = new SuperAdminService();
export default superAdminService;
