import type { Types } from "mongoose";
import { Skill } from "../modules/skill/skill.model.js";
import type { ISkill } from "../modules/skill/skill.interface.js";
import { createSkillSchema } from "../modules/skill/skill.validation.js";
import { SEED_SKILLS } from "./seed.data.js";
import { isDirectExecution, runSeedCli } from "./seed.utils.js";

export type SeededSkillDoc = ISkill & { _id: Types.ObjectId };

export const seedSkills = async (): Promise<Map<string, SeededSkillDoc>> => {
  const skillsBySlug = new Map<string, SeededSkillDoc>();

  for (const rawSkill of SEED_SKILLS) {
    const validated = createSkillSchema.parse(rawSkill);

    const doc = await Skill.findOneAndUpdate(
      { slug: validated.slug },
      {
        $set: {
          name: validated.name,
          slug: validated.slug,
          description: validated.description,
          isActive: validated.isActive ?? true,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    ).lean<SeededSkillDoc>();

    if (!doc) {
      throw new Error(`Failed to upsert skill "${validated.slug}".`);
    }

    skillsBySlug.set(doc.slug, doc);
  }

  console.log(`[seed:skills] Upserted ${skillsBySlug.size} skills.`);
  return skillsBySlug;
};

if (isDirectExecution(import.meta.url)) {
  void runSeedCli("skills", async () => {
    await seedSkills();
  });
}
