import type { Types } from "mongoose";
import { Category } from "../modules/category/category.model.js";
import type { ICategory } from "../modules/category/category.interface.js";
import { createCategorySchema } from "../modules/category/category.validation.js";
import { SEED_CATEGORIES } from "./seed.data.js";
import { isDirectExecution, runSeedCli } from "./seed.utils.js";

export type SeededCategoryDoc = ICategory & { _id: Types.ObjectId };

export const seedCategories = async (): Promise<Map<string, SeededCategoryDoc>> => {
  const categoriesBySlug = new Map<string, SeededCategoryDoc>();

  for (const rawCategory of SEED_CATEGORIES) {
    const validated = createCategorySchema.parse(rawCategory);

    const doc = await Category.findOneAndUpdate(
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
    ).lean<SeededCategoryDoc>();

    if (!doc) {
      throw new Error(`Failed to upsert category "${validated.slug}".`);
    }

    categoriesBySlug.set(doc.slug, doc);
  }

  console.log(`[seed:category] Upserted ${categoriesBySlug.size} job categories.`);
  return categoriesBySlug;
};

if (isDirectExecution(import.meta.url)) {
  void runSeedCli("category", async () => {
    await seedCategories();
  });
}
