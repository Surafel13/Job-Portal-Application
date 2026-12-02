import searchRepository from "./search.repository.js";
import type { SearchJobFilters } from "./search.interface.js";
import { cached, CacheNS, CacheTTL, hashKey } from "../../utils/cache.js";

interface SearchOptions {
  page: number;
  limit: number;
}

const normalize = (f: SearchJobFilters): SearchJobFilters => ({
  keyword: f.keyword?.trim().toLowerCase() || undefined,
  location: f.location?.trim().toLowerCase() || undefined,
  employmentType: f.employmentType,
  categoryId: f.categoryId?.toLowerCase(),
  skillIds: f.skillIds?.length ? [...new Set(f.skillIds)].sort() : undefined,
  experienceLevel: f.experienceLevel,
  workMode: f.workMode,
  sort: f.sort ?? "newest",
});

class SearchService {
  async searchJobs(filters: SearchJobFilters, options: SearchOptions) {
    const { page, limit } = options;
    const normalized = normalize(filters);

    const { value, status } = await cached(
      {
        namespace: CacheNS.jobs,
        key: `search:${hashKey({ ...normalized, page, limit })}`,
        ttl: CacheTTL.search,
      },
      async () => {
        const skip = (page - 1) * limit;
        const { jobs, total } = await searchRepository.searchJobs(
          normalized,
          skip,
          limit,
        );
        const totalPages = Math.ceil(total / limit);

        return {
          jobs,
          meta: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
          },
        };
      },
    );

    return { ...value, cache: status };
  }
}

export default new SearchService();
