import { z } from "zod";

export const searchJobsSchema = z.object({
  keyword: z.string().trim().max(200).optional(),
  location: z.string().trim().max(150).optional(),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "internship", "freelance"])
    .optional(),
  experienceLevel: z
    .enum(["entry", "junior", "mid", "senior", "lead"])
    .optional(),
  workMode: z.enum(["remote", "onsite"]).optional(),
  sort: z.enum(["newest", "oldest", "salary_desc", "popular"]).optional(),
  categoryId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional(),
  skillIds: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
