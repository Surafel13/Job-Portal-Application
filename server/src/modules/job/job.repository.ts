import type { Types } from "mongoose";
import JobModel from "./job.model.js";
import type { IJob, JobStatus } from "./job.interface.js";
import { invalidateJobCache } from "../../utils/cache.js";

export class JobRepository {
  async create(data: IJob): Promise<IJob> {
    const job = await JobModel.create(data);
    await invalidateJobCache();
    return job.toObject();
  }

  async findById(jobId: string): Promise<IJob | null> {
    return JobModel.findById(jobId).lean<IJob>().exec();
  }

  async findByCompany(companyId: Types.ObjectId): Promise<IJob[]> {
    return JobModel.find({ companyId })
      .sort({ createdAt: -1 })
      .lean<IJob[]>()
      .exec();
  }

  async findByCategory(categoryId: Types.ObjectId): Promise<IJob[]> {
    return JobModel.find({ categoryId })
      .sort({ createdAt: -1 })
      .lean<IJob[]>()
      .exec();
  }

  async findByStatus(status: JobStatus): Promise<IJob[]> {
    return JobModel.find({ status })
      .sort({ createdAt: -1 })
      .lean<IJob[]>()
      .exec();
  }

  async updateById(jobId: string, data: Partial<IJob>): Promise<IJob | null> {
    const job = await JobModel.findByIdAndUpdate(
      jobId,
      { $set: data },
      { new: true, runValidators: true },
    )
      .lean<IJob>()
      .exec();
    await invalidateJobCache();
    return job;
  }

  async deleteById(jobId: string): Promise<boolean> {
    const result = await JobModel.deleteOne({ _id: jobId }).exec();
    await invalidateJobCache();
    return result.deletedCount === 1;
  }

  async existsById(jobId: string): Promise<boolean> {
    const job = await JobModel.exists({ _id: jobId });
    return job !== null;
  }

  // Deliberately NOT invalidating: every page view would flush the cache.
  async incrementViewCount(jobId: string): Promise<IJob | null> {
    return JobModel.findByIdAndUpdate(
      jobId,
      { $inc: { viewCount: 1 } },
      { new: true },
    )
      .lean<IJob>()
      .exec();
  }
}

export const jobRepository = new JobRepository();

export default jobRepository;
