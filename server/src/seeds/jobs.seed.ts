import type { Types } from "mongoose";
import { Category } from "../modules/category/category.model.js";
import { Company } from "../modules/employer/employer.model.js";
import type { IJob } from "../modules/job/job.interface.js";
import { JobModel } from "../modules/job/job.model.js";
import { createJobSchema } from "../modules/job/job.validation.js";
import { Skill } from "../modules/skill/skill.model.js";
import type { SeededCategoryDoc } from "./category.seed.js";
import { SEED_JOBS } from "./seed.data.js";
import type { SeededSkillDoc } from "./skills.seed.js";
import type { SeededCompanyDoc } from "./users.seed.js";
import { isDirectExecution, runSeedCli } from "./seed.utils.js";

export type SeededJobDoc = IJob & { _id: Types.ObjectId };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const loadCompaniesByName = async (): Promise<Map<string, SeededCompanyDoc>> => {
  const docs = await Company.find().lean<SeededCompanyDoc[]>();
  return new Map(docs.map((doc) => [doc.name, doc]));
};

const loadCategoriesBySlug = async (): Promise<Map<string, SeededCategoryDoc>> => {
  const docs = await Category.find().lean<SeededCategoryDoc[]>();
  return new Map(docs.map((doc) => [doc.slug, doc]));
};

const loadSkillsBySlug = async (): Promise<Map<string, SeededSkillDoc>> => {
  const docs = await Skill.find().lean<SeededSkillDoc[]>();
  return new Map(docs.map((doc) => [doc.slug, doc]));
};

export const seedJobs = async (
  companiesByName?: Map<string, SeededCompanyDoc>,
  categoriesBySlug?: Map<string, SeededCategoryDoc>,
  skillsBySlug?: Map<string, SeededSkillDoc>,
): Promise<SeededJobDoc[]> => {
  const companyMap = companiesByName ?? (await loadCompaniesByName());
  const categoryMap = categoriesBySlug ?? (await loadCategoriesBySlug());
  const skillMap = skillsBySlug ?? (await loadSkillsBySlug());

  const now = new Date();
  const seededJobs: SeededJobDoc[] = [];

  for (const rawJob of SEED_JOBS) {
    const company = companyMap.get(rawJob.companyName);
    if (!company) {
      throw new Error(
        `Missing employer company "${rawJob.companyName}" for job "${rawJob.title}". Run users seed first.`,
      );
    }

    const category = categoryMap.get(rawJob.categorySlug);
    if (!category) {
      throw new Error(
        `Missing category "${rawJob.categorySlug}" for job "${rawJob.title}". Run category seed first.`,
      );
    }

    const skillObjectIds = rawJob.skillSlugs.map((slug) => {
      const skill = skillMap.get(slug);
      if (!skill) {
        throw new Error(
          `Missing skill "${slug}" for job "${rawJob.title}". Run skills seed first.`,
        );
      }
      return skill._id;
    });

    const deadline = new Date(now.getTime() + rawJob.deadlineDaysFromNow * MS_PER_DAY);

    const validated = createJobSchema.parse({
      companyId: company._id.toString(),
      title: rawJob.title,
      description: rawJob.description,
      requirements: rawJob.requirements,
      responsibilities: rawJob.responsibilities,
      location: rawJob.location,
      employmentType: rawJob.employmentType,
      salary: rawJob.salary,
      experienceLevel: rawJob.experienceLevel,
      educationLevel: rawJob.educationLevel,
      skills: skillObjectIds.map((id) => id.toString()),
      categoryId: category._id.toString(),
      status: rawJob.status,
      publishedAt: now,
      deadline,
      viewCount: 0,
    });

    const doc = await JobModel.findOneAndUpdate(
      { companyId: company._id, title: validated.title },
      {
        $set: {
          description: validated.description,
          requirements: validated.requirements,
          responsibilities: validated.responsibilities,
          location: validated.location,
          employmentType: validated.employmentType,
          salary: validated.salary,
          experienceLevel: validated.experienceLevel,
          educationLevel: validated.educationLevel,
          skills: skillObjectIds,
          categoryId: category._id,
          status: validated.status,
          deadline: validated.deadline,
        },
        $setOnInsert: {
          companyId: company._id,
          title: validated.title,
          publishedAt: validated.publishedAt ?? now,
          viewCount: 0,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    ).lean<SeededJobDoc>();

    if (!doc) {
      throw new Error(`Failed to upsert job "${validated.title}".`);
    }

    seededJobs.push(doc);
  }

  console.log(`[seed:jobs] Upserted ${seededJobs.length} jobs.`);
  return seededJobs;
};

if (isDirectExecution(import.meta.url)) {
  void runSeedCli("jobs", async () => {
    await seedJobs();
  });
}
