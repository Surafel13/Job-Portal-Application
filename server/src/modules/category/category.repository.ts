import type { Types } from "mongoose";
import { Category } from "./category.model.js";
import type { ICategory } from "./category.interface.js";
import { invalidate, CacheNS } from "../../utils/cache.js";

export class CategoryRepository {
  async create(data: ICategory): Promise<ICategory> {
    const category = await Category.create(data);
    await invalidate(CacheNS.categories);
    return category;
  }

  async findById(id: string | Types.ObjectId): Promise<ICategory | null> {
    return await Category.findById(id).lean<ICategory>();
  }

  async findByName(name: string): Promise<ICategory | null> {
    return await Category.findOne({ name }).lean<ICategory>();
  }

  async findBySlug(slug: string): Promise<ICategory | null> {
    return await Category.findOne({ slug }).lean<ICategory>();
  }

  async findAll(
    skip: number,
    limit: number,
    filter: Partial<Pick<ICategory, "isActive">> = {},
  ): Promise<ICategory[]> {
    return await Category.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<ICategory[]>();
  }

  async count(filter: Partial<Pick<ICategory, "isActive">> = {}): Promise<number> {
    return await Category.countDocuments(filter);
  }

  async existsById(categoryId: Types.ObjectId): Promise<boolean> {
    const category = await Category.exists({
      _id: categoryId,
    });

    return category !== null;
  }

  async updateById(
    id: string,
    data: Partial<ICategory>,
  ): Promise<ICategory | null> {
    const category = await Category.findByIdAndUpdate(
      id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      },
    ).lean<ICategory>();
    await invalidate(CacheNS.categories, CacheNS.jobs);
    return category;
  }

  async deleteById(id: string): Promise<ICategory | null> {
    const category = await Category.findByIdAndDelete(id).lean<ICategory>();
    await invalidate(CacheNS.categories, CacheNS.jobs);
    return category;
  }
}
