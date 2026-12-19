import test from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { createCategorySchema } from "../modules/category/category.validation.js";
import { createEmployerSchema } from "../modules/employer/employer.validation.js";
import { createJobSchema } from "../modules/job/job.validation.js";
import { createSkillSchema } from "../modules/skill/skill.validation.js";
import { createWorkerSchema } from "../modules/worker/worker.validation.js";
import { comparePassword, hashPassword } from "../utils/password.js";
import { getSeedCredentials } from "./seed.config.js";
import {
  SEED_CATEGORIES,
  SEED_JOBS,
  SEED_SKILLS,
  buildSeedUsers,
} from "./seed.data.js";
import { seedUserSchema } from "./users.seed.js";

const validSeedEnv: NodeJS.ProcessEnv = {
  NODE_ENV: "development",
  SEED_USER_PASSWORD: "StrongUserPass!2026",
  SEED_ADMIN_EMAIL: "admin@jobverse.et",
  SEED_ADMIN_PASSWORD: "StrongAdminPass!2026",
  SEED_SUPER_ADMIN_EMAIL: "superadmin@jobverse.et",
  SEED_SUPER_ADMIN_PASSWORD: "StrongSuperAdminPass!2026",
};

test("seed datasets contain exact required counts and all 4 user roles", () => {
  const credentials = getSeedCredentials(validSeedEnv);
  const users = buildSeedUsers(credentials);

  assert.equal(SEED_CATEGORIES.length, 5);
  assert.equal(SEED_SKILLS.length, 10);
  assert.equal(users.length, 6);
  assert.equal(SEED_JOBS.length, 15);

  const roles = new Set(users.map((u) => u.role));
  assert.deepEqual(roles, new Set(["worker", "employer", "admin", "superAdmin"]));

  const emails = new Set(users.map((u) => u.email.toLowerCase()));
  assert.equal(emails.size, 6);
});

test("all seed data passes existing Zod validation schemas and maintains valid relationships", () => {
  const credentials = getSeedCredentials(validSeedEnv);
  const users = buildSeedUsers(credentials);

  const categoryIdsBySlug = new Map<string, string>();
  for (const category of SEED_CATEGORIES) {
    const parsed = createCategorySchema.parse(category);
    categoryIdsBySlug.set(parsed.slug, new Types.ObjectId().toString());
  }

  const skillBySlug = new Map<string, { id: string; name: string }>();
  for (const skill of SEED_SKILLS) {
    const parsed = createSkillSchema.parse(skill);
    skillBySlug.set(parsed.slug, {
      id: new Types.ObjectId().toString(),
      name: parsed.name,
    });
  }

  const companyIdsByName = new Map<string, string>();
  for (const user of users) {
    seedUserSchema.parse({
      fullName: user.fullName,
      email: user.email,
      password: user.password,
      phone: user.phone,
      bio: user.bio,
      location: user.location,
      role: user.role,
      status: user.status,
    });

    if (user.role === "worker") {
      assert.ok(user.workerProfile, "Worker user must have a workerProfile");
      createWorkerSchema.parse({
        professionalSummary: user.workerProfile.professionalSummary,
        skills: user.workerProfile.skillSlugs.map(({ slug, level }) => {
          const skill = skillBySlug.get(slug);
          assert.ok(skill, `Unknown skill slug: ${slug}`);
          return { skillId: skill.id, name: skill.name, level };
        }),
        categoryIds: user.workerProfile.categorySlugs.map((slug) => {
          const id = categoryIdsBySlug.get(slug);
          assert.ok(id, `Unknown category slug: ${slug}`);
          return id;
        }),
        education: user.workerProfile.education,
        experience: user.workerProfile.experience,
        location: user.workerProfile.location,
        preferredJobTypes: user.workerProfile.preferredJobTypes,
        preferredLocations: user.workerProfile.preferredLocations,
        preferredWorkTypes: user.workerProfile.preferredWorkTypes,
        minimumSalary: user.workerProfile.minimumSalary,
        maximumSalary: user.workerProfile.maximumSalary,
      });
    }

    if (user.role === "employer") {
      assert.ok(user.companyProfile, "Employer user must have a companyProfile");
      const parsedCompany = createEmployerSchema.parse(user.companyProfile);
      companyIdsByName.set(parsedCompany.name, new Types.ObjectId().toString());
    }
  }

  const now = new Date();
  for (const job of SEED_JOBS) {
    const companyId = companyIdsByName.get(job.companyName);
    const categoryId = categoryIdsBySlug.get(job.categorySlug);
    assert.ok(companyId, `Unknown companyName: ${job.companyName}`);
    assert.ok(categoryId, `Unknown categorySlug: ${job.categorySlug}`);

    const skillIds = job.skillSlugs.map((slug) => {
      const skill = skillBySlug.get(slug);
      assert.ok(skill, `Unknown skillSlug: ${slug}`);
      return skill.id;
    });

    createJobSchema.parse({
      companyId,
      title: job.title,
      description: job.description,
      requirements: job.requirements,
      responsibilities: job.responsibilities,
      location: job.location,
      employmentType: job.employmentType,
      salary: job.salary,
      experienceLevel: job.experienceLevel,
      educationLevel: job.educationLevel,
      skills: skillIds,
      categoryId,
      status: job.status,
      publishedAt: now,
      deadline: new Date(now.getTime() + job.deadlineDaysFromNow * 86_400_000),
      viewCount: 0,
    });
  }
});

test("getSeedCredentials rejects missing, weak, duplicate, and production placeholder values", () => {
  assert.throws(() => getSeedCredentials({}));

  assert.throws(() =>
    getSeedCredentials({
      ...validSeedEnv,
      SEED_USER_PASSWORD: "short",
    }),
  );

  assert.throws(() =>
    getSeedCredentials({
      ...validSeedEnv,
      SEED_SUPER_ADMIN_EMAIL: validSeedEnv.SEED_ADMIN_EMAIL,
    }),
  );

  assert.throws(() =>
    getSeedCredentials({
      ...validSeedEnv,
      NODE_ENV: "production",
      SEED_ADMIN_PASSWORD: "change-me-now",
    }),
  );
});

test("seed password hashing uses bcrypt and verifies plaintext", async () => {
  const credentials = getSeedCredentials(validSeedEnv);
  const hash = await hashPassword(credentials.userPassword);

  assert.notEqual(hash, credentials.userPassword);
  assert.match(hash, /^\$2[aby]\$\d{2}\$/);
  assert.equal(await comparePassword(credentials.userPassword, hash), true);
  assert.equal(await comparePassword("WrongPassword!1", hash), false);
});
