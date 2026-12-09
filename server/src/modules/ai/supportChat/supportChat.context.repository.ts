import { Types } from "mongoose";
import UserModel from "../../user/user.model.js";
import WorkerModel from "../../worker/worker.model.js";
import ApplicantModel from "../../applicant/applicant.model.js";
import ApplicationModel from "../../application/application.model.js";
import EmployerModel from "../../employer/employer.model.js";
import JobModel from "../../job/job.model.js";
import { SavedJob } from "../../savedJob/savedJob.model.js";
import {
  calculateWorkerProfileCompletion,
  MIN_PROFILE_COMPLETION_TO_APPLY,
} from "../../worker/worker.completion.js";
import type { IWorker } from "../../worker/worker.interface.js";
import type {
  EmployerSupportContext,
  WorkerSupportContext,
} from "./supportChat.interface.js";

type StatusRow = { _id: string; count: number };
type RecentApplicationRow = {
  status: string;
  createdAt?: Date;
  appliedAt?: Date;
  jobId: { title?: string } | null;
};

const toCounts = (rows: StatusRow[]): Record<string, number> =>
  Object.fromEntries(rows.map((row) => [row._id, row.count]));

const sum = (counts: Record<string, number>) =>
  Object.values(counts).reduce((total, n) => total + n, 0);

/** Mirrors the checks in worker.completion.ts so the bot can name what is missing. */
const missingSections = (worker: IWorker | null): string[] => {
  if (!worker) return ["Create your worker profile"];
  const checks: Array<[string, boolean]> = [
    ["Professional summary", Boolean(worker.professionalSummary?.trim())],
    ["Skills", (worker.skills?.length ?? 0) > 0],
    ["Job category", (worker.categoryIds?.length ?? 0) > 0],
    ["Education", (worker.education?.length ?? 0) > 0],
    ["Work experience", (worker.experience?.length ?? 0) > 0],
    ["Location", Boolean(worker.location?.trim())],
    ["Preferred job types", (worker.preferredJobTypes?.length ?? 0) > 0],
    ["Preferred locations", (worker.preferredLocations?.length ?? 0) > 0],
    ["Preferred work environments", (worker.preferredWorkTypes?.length ?? 0) > 0],
    ["Resume upload", (worker.resumeIds?.length ?? 0) > 0],
  ];
  return checks.filter(([, ok]) => !ok).map(([label]) => label);
};

/**
 * Read-only queries that summarise the signed-in user's own data for the
 * assistant. Never returns contact details, passwords or tokens.
 */
export class SupportContextRepository {
  async getWorkerContext(userId: string): Promise<WorkerSupportContext> {
    const oid = new Types.ObjectId(userId);

    const [user, worker, applicant, savedJobsCount] = await Promise.all([
      UserModel.findById(oid).select("fullName").lean<{ fullName: string }>().exec(),
      WorkerModel.findOne({ userId: oid }).lean<IWorker>().exec(),
      ApplicantModel.findOne({ userId: oid })
        .select("_id")
        .lean<{ _id: Types.ObjectId }>()
        .exec(),
      SavedJob.countDocuments({ userId: oid }).exec(),
    ]);

    let statusRows: StatusRow[] = [];
    let recent: RecentApplicationRow[] = [];

    if (applicant) {
      [statusRows, recent] = await Promise.all([
        ApplicationModel.aggregate<StatusRow>([
          { $match: { applicantId: applicant._id } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]).exec(),
        ApplicationModel.find({ applicantId: applicant._id })
          .sort({ createdAt: -1 })
          .limit(5)
          .populate("jobId", "title")
          .lean()
          .exec() as unknown as Promise<RecentApplicationRow[]>,
      ]);
    }

    const applicationsByStatus = toCounts(statusRows);
    const profileCompletion = worker
      ? calculateWorkerProfileCompletion(worker)
      : 0;

    return {
      role: "worker",
      fullName: user?.fullName ?? "there",
      profileCompletion,
      minimumCompletionToApply: MIN_PROFILE_COMPLETION_TO_APPLY,
      canApplyToJobs: profileCompletion >= MIN_PROFILE_COMPLETION_TO_APPLY,
      missingProfileSections: missingSections(worker),
      skills: (worker?.skills ?? []).map((s) => s.name).slice(0, 20),
      location: worker?.location,
      preferredJobTypes: worker?.preferredJobTypes ?? [],
      preferredWorkTypes: worker?.preferredWorkTypes ?? [],
      preferredLocations: worker?.preferredLocations ?? [],
      resumeCount: worker?.resumeIds?.length ?? 0,
      savedJobsCount,
      totalApplications: sum(applicationsByStatus),
      applicationsByStatus,
      recentApplications: recent.map((app) => ({
        jobTitle: app.jobId?.title ?? "Unknown job",
        status: app.status,
        appliedOn: (app.appliedAt ?? app.createdAt ?? new Date())
          .toISOString()
          .slice(0, 10),
      })),
    };
  }

  async getEmployerContext(userId: string): Promise<EmployerSupportContext> {
    const oid = new Types.ObjectId(userId);

    const [user, employer] = await Promise.all([
      UserModel.findById(oid).select("fullName").lean<{ fullName: string }>().exec(),
      EmployerModel.findOne({ recruiters: oid })
        .select("name verificationStatus")
        .lean<{
          _id: Types.ObjectId;
          name: string;
          verificationStatus: string;
        }>()
        .exec(),
    ]);

    const base = {
      role: "employer" as const,
      fullName: user?.fullName ?? "there",
      companyName: employer?.name ?? null,
      verificationStatus: employer?.verificationStatus ?? null,
    };

    if (!employer) {
      return {
        ...base,
        totalJobs: 0,
        totalViews: 0,
        jobsByStatus: {},
        totalApplications: 0,
        applicationsByStatus: {},
        topJobsByApplications: [],
        recentJobs: [],
      };
    }

    const jobs = await JobModel.find({ companyId: employer._id })
      .sort({ createdAt: -1 })
      .limit(200)
      .select("title status viewCount deadline")
      .lean<
        Array<{
          _id: Types.ObjectId;
          title: string;
          status: string;
          viewCount?: number;
          deadline?: Date;
        }>
      >()
      .exec();

    const jobsByStatus: Record<string, number> = {};
    let totalViews = 0;
    for (const job of jobs) {
      jobsByStatus[job.status] = (jobsByStatus[job.status] ?? 0) + 1;
      totalViews += job.viewCount ?? 0;
    }

    const jobIds = jobs.map((job) => job._id);
    let statusRows: StatusRow[] = [];
    let perJob: Array<{ _id: Types.ObjectId; count: number }> = [];

    if (jobIds.length > 0) {
      [statusRows, perJob] = await Promise.all([
        ApplicationModel.aggregate<StatusRow>([
          { $match: { jobId: { $in: jobIds } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]).exec(),
        ApplicationModel.aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: { jobId: { $in: jobIds } } },
          { $group: { _id: "$jobId", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ]).exec(),
      ]);
    }

    const jobById = new Map(jobs.map((job) => [job._id.toString(), job]));
    const applicationsByStatus = toCounts(statusRows);

    return {
      ...base,
      totalJobs: jobs.length,
      totalViews,
      jobsByStatus,
      totalApplications: sum(applicationsByStatus),
      applicationsByStatus,
      topJobsByApplications: perJob.flatMap((row) => {
        const job = jobById.get(row._id.toString());
        return job
          ? [{ title: job.title, status: job.status, applications: row.count }]
          : [];
      }),
      recentJobs: jobs.slice(0, 5).map((job) => ({
        title: job.title,
        status: job.status,
        ...(job.deadline
          ? { deadline: job.deadline.toISOString().slice(0, 10) }
          : {}),
      })),
    };
  }
}

export default SupportContextRepository;
