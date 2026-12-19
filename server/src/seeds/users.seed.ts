import type { Types } from "mongoose";
import { z } from "zod";
import { Category } from "../modules/category/category.model.js";
import { Company } from "../modules/employer/employer.model.js";
import type { IEmployer } from "../modules/employer/employer.interface.js";
import { createEmployerSchema } from "../modules/employer/employer.validation.js";
import { Skill } from "../modules/skill/skill.model.js";
import type { IUser } from "../modules/user/user.interface.js";
import { UserModel } from "../modules/user/user.model.js";
import { userRoleSchema, userStatusSchema } from "../modules/user/user.validation.js";
import { calculateWorkerProfileCompletion } from "../modules/worker/worker.completion.js";
import { Worker } from "../modules/worker/worker.model.js";
import { createWorkerSchema } from "../modules/worker/worker.validation.js";
import { hashPassword } from "../utils/password.js";
import type { SeededCategoryDoc } from "./category.seed.js";
import { getSeedCredentials, type SeedCredentials } from "./seed.config.js";
import { buildSeedUsers } from "./seed.data.js";
import type { SeededSkillDoc } from "./skills.seed.js";
import { isDirectExecution, runSeedCli } from "./seed.utils.js";

export type SeededUserDoc = IUser & { _id: Types.ObjectId };
export type SeededCompanyDoc = IEmployer & { _id: Types.ObjectId };

export const seedUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.email().trim().toLowerCase(),
    password: z.string().min(8).max(128),
    phone: z.string().trim().max(20).optional(),
    bio: z.string().trim().max(1000).optional(),
    location: z.string().trim().max(150).optional(),
    role: userRoleSchema,
    status: userStatusSchema,
  })
  .strict();

export interface SeedUsersResult {
  usersByEmail: Map<string, SeededUserDoc>;
  companiesByName: Map<string, SeededCompanyDoc>;
}

const loadCategoryMap = async (): Promise<Map<string, SeededCategoryDoc>> => {
  const docs = await Category.find({ isActive: true }).lean<SeededCategoryDoc[]>();
  return new Map(docs.map((doc) => [doc.slug, doc]));
};

const loadSkillMap = async (): Promise<Map<string, SeededSkillDoc>> => {
  const docs = await Skill.find({ isActive: true }).lean<SeededSkillDoc[]>();
  return new Map(docs.map((doc) => [doc.slug, doc]));
};

export const seedUsers = async (
  credentials: SeedCredentials = getSeedCredentials(),
  categoriesBySlug?: Map<string, SeededCategoryDoc>,
  skillsBySlug?: Map<string, SeededSkillDoc>,
): Promise<SeedUsersResult> => {
  const categoryMap = categoriesBySlug ?? (await loadCategoryMap());
  const skillMap = skillsBySlug ?? (await loadSkillMap());

  const seedUsersList = buildSeedUsers(credentials);
  const usersByEmail = new Map<string, SeededUserDoc>();
  const companiesByName = new Map<string, SeededCompanyDoc>();

  for (const rawUser of seedUsersList) {
    const validatedUser = seedUserSchema.parse({
      fullName: rawUser.fullName,
      email: rawUser.email,
      password: rawUser.password,
      phone: rawUser.phone,
      bio: rawUser.bio,
      location: rawUser.location,
      role: rawUser.role,
      status: rawUser.status,
    });

    const hashedPassword = await hashPassword(validatedUser.password);

    const userDoc = await UserModel.findOneAndUpdate(
      { email: validatedUser.email },
      {
        $set: {
          fullName: validatedUser.fullName,
          phone: validatedUser.phone,
          bio: validatedUser.bio,
          location: validatedUser.location,
          role: validatedUser.role,
          status: validatedUser.status,
        },
        $setOnInsert: {
          email: validatedUser.email,
          password: hashedPassword,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    ).lean<SeededUserDoc>();

    if (!userDoc) {
      throw new Error(`Failed to upsert user "${validatedUser.email}".`);
    }

    usersByEmail.set(userDoc.email, userDoc);

    if (userDoc.role === "worker" && rawUser.workerProfile) {
      const resolvedSkills = rawUser.workerProfile.skillSlugs.map(({ slug, level }) => {
        const skill = skillMap.get(slug);
        if (!skill) {
          throw new Error(
            `Missing skill "${slug}" for worker "${userDoc.email}". Run skills seed first.`,
          );
        }
        return {
          skillId: skill._id.toString(),
          name: skill.name,
          level,
        };
      });

      const resolvedCategoryIds = rawUser.workerProfile.categorySlugs.map((slug) => {
        const category = categoryMap.get(slug);
        if (!category) {
          throw new Error(
            `Missing category "${slug}" for worker "${userDoc.email}". Run category seed first.`,
          );
        }
        return category._id.toString();
      });

      const validatedWorker = createWorkerSchema.parse({
        professionalSummary: rawUser.workerProfile.professionalSummary,
        skills: resolvedSkills,
        categoryIds: resolvedCategoryIds,
        education: rawUser.workerProfile.education,
        experience: rawUser.workerProfile.experience,
        location: rawUser.workerProfile.location,
        preferredJobTypes: rawUser.workerProfile.preferredJobTypes,
        preferredLocations: rawUser.workerProfile.preferredLocations,
        preferredWorkTypes: rawUser.workerProfile.preferredWorkTypes,
        minimumSalary: rawUser.workerProfile.minimumSalary,
        maximumSalary: rawUser.workerProfile.maximumSalary,
      });

      const workerSkillDocs = (validatedWorker.skills ?? []).map((s) => ({
        skillId: skillMap.get(
          rawUser.workerProfile!.skillSlugs.find(
            (item) => skillMap.get(item.slug)?.name === s.name,
          )!.slug,
        )!._id,
        name: s.name,
        level: s.level,
      }));

      const workerCategoryObjectIds = rawUser.workerProfile.categorySlugs.map(
        (slug) => categoryMap.get(slug)!._id,
      );

      const profileCompletion = calculateWorkerProfileCompletion({
        professionalSummary: validatedWorker.professionalSummary,
        skills: workerSkillDocs,
        categoryIds: workerCategoryObjectIds,
        education: validatedWorker.education ?? [],
        experience: validatedWorker.experience ?? [],
        location: validatedWorker.location,
        preferredJobTypes: validatedWorker.preferredJobTypes ?? [],
        preferredLocations: validatedWorker.preferredLocations ?? [],
        preferredWorkTypes: validatedWorker.preferredWorkTypes ?? [],
        resumeIds: [],
      });

      await Worker.findOneAndUpdate(
        { userId: userDoc._id },
        {
          $set: {
            professionalSummary: validatedWorker.professionalSummary,
            skills: workerSkillDocs,
            categoryIds: workerCategoryObjectIds,
            education: validatedWorker.education ?? [],
            experience: validatedWorker.experience ?? [],
            location: validatedWorker.location,
            preferredJobTypes: validatedWorker.preferredJobTypes ?? [],
            preferredLocations: validatedWorker.preferredLocations ?? [],
            preferredWorkTypes: validatedWorker.preferredWorkTypes ?? [],
            minimumSalary: validatedWorker.minimumSalary,
            maximumSalary: validatedWorker.maximumSalary,
            profileCompletion,
          },
          $setOnInsert: {
            userId: userDoc._id,
            resumeIds: [],
          },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
        },
      );
    }

    if (userDoc.role === "employer" && rawUser.companyProfile) {
      const validatedCompany = createEmployerSchema.parse(rawUser.companyProfile);

      const companyDoc = await Company.findOneAndUpdate(
        { name: validatedCompany.name },
        {
          $set: {
            name: validatedCompany.name,
            website: validatedCompany.website,
            industry: validatedCompany.industry,
            size: validatedCompany.size,
            headquarters: validatedCompany.headquarters,
            description: validatedCompany.description,
            verificationStatus: "verified",
          },
          $addToSet: {
            recruiters: userDoc._id,
          },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
        },
      ).lean<SeededCompanyDoc>();

      if (!companyDoc) {
        throw new Error(`Failed to upsert company "${validatedCompany.name}".`);
      }

      companiesByName.set(companyDoc.name, companyDoc);
    }
  }

  console.log(
    `[seed:users] Upserted ${usersByEmail.size} users (worker, employer, admin, superAdmin) and ${companiesByName.size} companies.`,
  );

  return { usersByEmail, companiesByName };
};

if (isDirectExecution(import.meta.url)) {
  void runSeedCli("users", async () => {
    await seedUsers();
  });
}
