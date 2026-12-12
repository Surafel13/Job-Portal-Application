import type { Types } from "mongoose";
import Moderation from "./moderation.model.js";
import JobModel from "../job/job.model.js";
import Employer from "../employer/employer.model.js";
import type { JobStatus } from "../job/job.interface.js";

type Id = Types.ObjectId | string;

const people = { path: "audit.adminId", select: "fullName role" };

export default {
  async start(jobId: Id, companyId: Id, title: string) {
    const company = await Employer.findById(companyId).lean();
    await Moderation.updateMany({ jobId, latest: true }, { latest: false });
    return Moderation.create({
      jobId,
      companyId,
      title,
      companyName: company?.name,
    });
  },
  finish: (id: Id, data: object) =>
    Moderation.updateOne({ _id: id, status: "analyzing" }, data),
  duplicates: (job: any) =>
    JobModel.countDocuments({
      _id: { $ne: job._id },
      $or: [
        { companyId: job.companyId, title: job.title },
        { description: job.description },
      ],
    }),
  job: (id: Id) => JobModel.findById(id).lean(),
  async list(filter: object, sort: string, skip: number, limit: number) {
    return Promise.all([
      Moderation.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Moderation.countDocuments(filter),
    ]);
  },
  stats: () =>
    Moderation.aggregate([
      { $match: { latest: true } },
      {
        $group: {
          _id: { status: "$status", risk: "$ai.riskLevel" },
          count: { $sum: 1 },
        },
      },
    ]),
  byId: (id: string) =>
    Moderation.findById(id)
      .populate("jobId")
      .populate("companyId")
      .populate(people)
      .lean(),
  history: (jobId: Id) =>
    Moderation.find({ jobId }).sort("-createdAt").populate(people).lean(),
  decide: (id: string, status: string, entry: object) =>
    Moderation.findOneAndUpdate(
      {
        _id: id,
        latest: true,
        status: { $in: ["pending_review", "analysis_failed"] },
      },
      { status, $push: { audit: entry } },
      { new: true },
    ),
  setJobStatus: (id: Id, from: JobStatus[], set: object) =>
    JobModel.updateOne({ _id: id, status: { $in: from } }, set),
  async forRecruiter(userId: string) {
    const ids = await Employer.find({ recruiters: userId }).distinct("_id");
    return Moderation.find({ companyId: { $in: ids }, latest: true })
      .select(
        "jobId title status ai.riskLevel audit.action audit.reason audit.at",
      )
      .sort("-createdAt")
      .limit(50)
      .lean();
  },
};
