import { Types } from "mongoose";
import Job from "../job/job.model.js";
import type { SearchJobFilters, SearchSort } from "./search.interface.js";

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

const SORTS: Record<SearchSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  salary_desc: { "salary.maximum": -1, createdAt: -1, _id: -1 },
  popular: { viewCount: -1, createdAt: -1, _id: -1 },
};

export const buildJobQuery = (
  filters: SearchJobFilters,
): Record<string, any> => {
  const query: Record<string, any> = { status: "published" };
  const and: Record<string, any>[] = [];

  if (filters.keyword) {
    const rx = new RegExp(escapeRegex(filters.keyword), "i");
    and.push({ $or: [{ title: rx }, { description: rx }] });
  }
  if (filters.location) {
    and.push({ location: new RegExp(escapeRegex(filters.location), "i") });
  }
  if (filters.workMode === "remote") and.push({ location: /remote/i });
  if (filters.workMode === "onsite") {
    and.push({ location: { $not: /remote/i } });
  }

  if (filters.employmentType) query.employmentType = filters.employmentType;
  if (filters.experienceLevel) query.experienceLevel = filters.experienceLevel;
  if (filters.categoryId && OBJECT_ID.test(filters.categoryId)) {
    query.categoryId = new Types.ObjectId(filters.categoryId);
  }

  const skillIds = (filters.skillIds ?? [])
    .filter((id) => OBJECT_ID.test(id))
    .map((id) => new Types.ObjectId(id));
  if (skillIds.length) query.skills = { $in: skillIds };

  if (and.length) query.$and = and;
  return query;
};

class SearchRepository {
  async searchJobs(filters: SearchJobFilters, skip: number, limit: number) {
    const query = buildJobQuery(filters);
    const sort = SORTS[filters.sort ?? "newest"] ?? SORTS.newest;

    const [jobs, total] = await Promise.all([
      Job.find(query)
        .populate("companyId")
        .populate("categoryId")
        .populate("skills")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Job.countDocuments(query),
    ]);

    return { jobs, total };
  }
}

export default new SearchRepository();
